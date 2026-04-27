const CONFIG_KEYS = {
  SETTINGS: 'rw_settings',
  CUSTOM_LISTS: 'rw_custom_lists',
  BLACKLIST: 'rw_blacklist',
  CACHE: 'rw_cache'
};

const DEFAULT_SETTINGS = {
  enabled: true,
  mode: 'mixed',
  selectedFolders: [],
  selectedLists: []
};

let cachedUrls = [];
let unusedIndexes = [];
let settings = { ...DEFAULT_SETTINGS };
let blacklist = [];
let isInitialized = false;

async function initialize() {
  if (isInitialized) return;
  
  try {
    const [storedSettings, storedBlacklist] = await Promise.all([
      chrome.storage.local.get([CONFIG_KEYS.SETTINGS]),
      chrome.storage.local.get([CONFIG_KEYS.BLACKLIST])
    ]);
    
    settings = { ...DEFAULT_SETTINGS, ...storedSettings[CONFIG_KEYS.SETTINGS] };
    blacklist = storedBlacklist[CONFIG_KEYS.BLACKLIST] || [];
    
    await updateUrlCache();
    isInitialized = true;
    console.log('Random Wander initialized');
  } catch (error) {
    console.error('Initialization error:', error);
  }
}

function isUrlBlacklisted(url) {
  if (!blacklist || blacklist.length === 0) return false;
  
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.replace(/^www\./, '');
    
    return blacklist.some(pattern => {
      if (!pattern) return false;
      
      const cleanPattern = pattern.replace(/^www\./, '');
      
      if (pattern.includes('*')) {
        const regexPattern = cleanPattern
          .replace(/\./g, '\\.')
          .replace(/\*/g, '.*');
        const regex = new RegExp(`^${regexPattern}$`, 'i');
        return regex.test(hostname);
      }
      
      return hostname === cleanPattern || hostname.endsWith('.' + cleanPattern);
    });
  } catch {
    return false;
  }
}

function isValidUrl(url) {
  try {
    if (!url) return false;
    if (url.startsWith('chrome://') || 
        url.startsWith('edge://') || 
        url.startsWith('about:') ||
        url.startsWith('javascript:')) {
      return false;
    }
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

async function getBookmarkUrls(folderIds = []) {
  const urls = new Set();
  
  async function extractFromTree(items) {
    for (const item of items) {
      if (item.url && isValidUrl(item.url) && !isUrlBlacklisted(item.url)) {
        urls.add(item.url);
      }
      if (item.children) {
        await extractFromTree(item.children);
      }
    }
  }
  
  try {
    if (folderIds.length === 0) {
      const tree = await chrome.bookmarks.getTree();
      await extractFromTree(tree);
    } else {
      for (const folderId of folderIds) {
        try {
          const folder = await chrome.bookmarks.getSubTree(folderId);
          await extractFromTree(folder);
        } catch (e) {
          console.warn(`Failed to get folder ${folderId}:`, e);
        }
      }
    }
  } catch (error) {
    console.error('Error getting bookmarks:', error);
  }
  
  return Array.from(urls);
}

async function getCustomListUrls(listIds = []) {
  try {
    const { [CONFIG_KEYS.CUSTOM_LISTS]: lists = {} } = await chrome.storage.local.get([CONFIG_KEYS.CUSTOM_LISTS]);
    const urls = new Set();
    
    const targetLists = listIds.length > 0 
      ? listIds 
      : Object.keys(lists).filter(id => lists[id]?.enabled);
    
    for (const listId of targetLists) {
      const list = lists[listId];
      if (list && list.urls) {
        for (const url of list.urls) {
          if (isValidUrl(url) && !isUrlBlacklisted(url)) {
            urls.add(url);
          }
        }
      }
    }
    
    return Array.from(urls);
  } catch (error) {
    console.error('Error getting custom lists:', error);
    return [];
  }
}

async function updateUrlCache() {
  console.log('Updating URL cache...');
  
  let newUrls = [];
  
  switch (settings.mode) {
    case 'bookmarks':
      newUrls = await getBookmarkUrls(settings.selectedFolders);
      break;
      
    case 'custom':
      newUrls = await getCustomListUrls(settings.selectedLists);
      break;
      
    case 'mixed':
    default:
      const [bookmarkUrls, customUrls] = await Promise.all([
        getBookmarkUrls(settings.selectedFolders),
        getCustomListUrls(settings.selectedLists)
      ]);
      newUrls = [...new Set([...bookmarkUrls, ...customUrls])];
      break;
  }
  
  cachedUrls = newUrls;
  unusedIndexes = Array.from({ length: cachedUrls.length }, (_, i) => i);
  shuffleUnusedIndexes();
  
  console.log(`Cache updated: ${cachedUrls.length} URLs available`);
}

function shuffleUnusedIndexes() {
  for (let i = unusedIndexes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unusedIndexes[i], unusedIndexes[j]] = [unusedIndexes[j], unusedIndexes[i]];
  }
}

async function getNextRandomUrl() {
  if (!isInitialized) {
    await initialize();
  }
  
  if (!settings.enabled) {
    return null;
  }
  
  if (cachedUrls.length === 0) {
    await updateUrlCache();
    if (cachedUrls.length === 0) {
      return null;
    }
  }
  
  if (unusedIndexes.length === 0) {
    unusedIndexes = Array.from({ length: cachedUrls.length }, (_, i) => i);
    shuffleUnusedIndexes();
  }
  
  const selectedIndex = unusedIndexes.pop();
  return cachedUrls[selectedIndex];
}

async function openRandomUrl(activeTab = false) {
  const url = await getNextRandomUrl();
  if (!url) {
    console.warn('No URLs available for random open');
    return false;
  }
  
  try {
    if (activeTab) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        await chrome.tabs.update(tab.id, { url });
        return true;
      }
    }
    
    await chrome.tabs.create({ url });
    return true;
  } catch (error) {
    console.error('Error opening URL:', error);
    return false;
  }
}

chrome.tabs.onCreated.addListener(async (tab) => {
  if (!settings.enabled) return;
  
  const isNewTab = tab.pendingUrl === 'chrome://newtab/' || 
                   tab.pendingUrl === 'about:blank' ||
                   tab.url === 'chrome://newtab/';
  
  if (!isNewTab) return;
  
  const url = await getNextRandomUrl();
  if (url) {
    console.log('Navigating to:', url);
    chrome.tabs.update(tab.id, { url });
  }
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  let needsUpdate = false;
  
  if (changes[CONFIG_KEYS.SETTINGS]) {
    settings = { ...DEFAULT_SETTINGS, ...changes[CONFIG_KEYS.SETTINGS].newValue };
    needsUpdate = true;
  }
  
  if (changes[CONFIG_KEYS.CUSTOM_LISTS]) {
    needsUpdate = true;
  }
  
  if (changes[CONFIG_KEYS.BLACKLIST]) {
    blacklist = changes[CONFIG_KEYS.BLACKLIST].newValue || [];
    needsUpdate = true;
  }
  
  if (needsUpdate) {
    updateUrlCache();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handleMessage = async () => {
    switch (message.type) {
      case 'getSettings':
        sendResponse({ success: true, data: settings });
        break;
        
      case 'updateSettings':
        settings = { ...settings, ...message.data };
        await chrome.storage.local.set({ [CONFIG_KEYS.SETTINGS]: settings });
        await updateUrlCache();
        sendResponse({ success: true });
        break;
        
      case 'toggleEnabled':
        settings.enabled = !settings.enabled;
        await chrome.storage.local.set({ [CONFIG_KEYS.SETTINGS]: settings });
        sendResponse({ success: true, enabled: settings.enabled });
        break;
        
      case 'openRandom':
        const success = await openRandomUrl(message.activeTab);
        sendResponse({ success });
        break;
        
      case 'refreshCache':
        await updateUrlCache();
        sendResponse({ success: true, count: cachedUrls.length });
        break;
        
      case 'getCacheInfo':
        sendResponse({ 
          success: true, 
          data: { 
            total: cachedUrls.length,
            remaining: unusedIndexes.length,
            mode: settings.mode,
            enabled: settings.enabled
          } 
        });
        break;
        
      case 'getBookmarkFolders':
        try {
          const tree = await chrome.bookmarks.getTree();
          const folders = [];
          
          function extractFolders(items, parentName = '', level = 0) {
            for (const item of items) {
              if (item.children) {
                let hasUrls = false;
                function checkUrls(children) {
                  for (const child of children) {
                    if (child.url) {
                      hasUrls = true;
                      return;
                    }
                    if (child.children) {
                      checkUrls(child.children);
                    }
                  }
                }
                checkUrls(item.children);
                
                folders.push({
                  id: item.id,
                  title: item.title,
                  level,
                  hasUrls
                });
                
                extractFolders(item.children, item.title, level + 1);
              }
            }
          }
          
          extractFolders(tree);
          sendResponse({ success: true, data: folders });
        } catch (error) {
          sendResponse({ success: false, error: error.message });
        }
        break;
        
      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
  };
  
  handleMessage();
  return true;
});

chrome.bookmarks.onChanged.addListener(() => {
  if (settings.mode === 'bookmarks' || settings.mode === 'mixed') {
    updateUrlCache();
  }
});

chrome.bookmarks.onRemoved.addListener(() => {
  if (settings.mode === 'bookmarks' || settings.mode === 'mixed') {
    updateUrlCache();
  }
});

chrome.bookmarks.onCreated.addListener(() => {
  if (settings.mode === 'bookmarks' || settings.mode === 'mixed') {
    updateUrlCache();
  }
});

initialize();
