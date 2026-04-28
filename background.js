let enabledUrlsCache = [];
let unusedIndexesCache = [];

async function updateEnabledUrlsCache() {
  try {
    const result = await chrome.storage.sync.get(['packages', 'blacklist']);
    const packages = result.packages || {};
    const blacklist = result.blacklist || [];
    
    enabledUrlsCache = [];
    
    for (const pkgName in packages) {
      const pkg = packages[pkgName];
      if (pkg.enabled && pkg.urls) {
        for (const url of pkg.urls) {
          if (!blacklist.includes(url)) {
            enabledUrlsCache.push(url);
          }
        }
      }
    }
    
    console.log('Enabled URLs:', enabledUrlsCache);
    
    if (enabledUrlsCache.length === 0) {
      unusedIndexesCache = [];
      console.log('Cache cleared');
      return;
    }
    
    unusedIndexesCache = [];
    for (let i = 0; i < enabledUrlsCache.length; i++) {
      unusedIndexesCache.push(i);
    }
    
    shuffleUnusedIndexes();
  } catch (e) {
    console.error('Error updating cache:', e);
  }
}

function shuffleUnusedIndexes() {
  for (let i = unusedIndexesCache.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = unusedIndexesCache[i];
    unusedIndexesCache[i] = unusedIndexesCache[j];
    unusedIndexesCache[j] = temp;
  }
}

async function getNextRandomUrl() {
  console.log('Current enabled URLs:', enabledUrlsCache);
  console.log('Current unused indexes:', unusedIndexesCache);

  if (enabledUrlsCache.length === 0) return null;
  
  if (unusedIndexesCache.length === 0) {
    unusedIndexesCache = [];
    for (let i = 0; i < enabledUrlsCache.length; i++) {
      unusedIndexesCache.push(i);
    }
    shuffleUnusedIndexes();
    return getNextRandomUrl();
  }
  
  const selectedIndex = unusedIndexesCache.pop();
  return enabledUrlsCache[selectedIndex];
}

async function getUrlInfo(url) {
  try {
    const result = await chrome.storage.sync.get(['packages', 'blacklist', 'visitCounts']);
    const packages = result.packages || {};
    const blacklist = result.blacklist || [];
    const visitCounts = result.visitCounts || {};
    
    let category = '未分类';
    for (const pkgName in packages) {
      const pkg = packages[pkgName];
      if (pkg.urls && pkg.urls.includes(url)) {
        category = pkgName;
        break;
      }
    }
    
    const isBlacklisted = blacklist.includes(url);
    const visitCount = visitCounts[url] || 0;
    
    return {
      url: url,
      category: category,
      isBlacklisted: isBlacklisted,
      visitCount: visitCount
    };
  } catch (e) {
    console.error('Error getting URL info:', e);
    return {
      url: url,
      category: '未分类',
      isBlacklisted: false,
      visitCount: 0
    };
  }
}

async function recordUrlVisit(url) {
  try {
    const result = await chrome.storage.sync.get(['visitCounts']);
    const visitCounts = result.visitCounts || {};
    visitCounts[url] = (visitCounts[url] || 0) + 1;
    await chrome.storage.sync.set({ visitCounts: visitCounts });
  } catch (e) {
    console.error('Error recording visit:', e);
  }
}

chrome.storage.onChanged.addListener(function(changes, namespace) {
  if (namespace === 'sync') {
    if (changes.packages || changes.blacklist) {
      updateEnabledUrlsCache();
    }
  }
});

chrome.tabs.onCreated.addListener(async function(tab) {
  if (tab.pendingUrl !== 'chrome://newtab/' && tab.pendingUrl !== 'about:blank') {
    return;
  }

  const url = await getNextRandomUrl();
  if (url) {
    console.log('Navigating to URL:', url);
    await recordUrlVisit(url);
    chrome.tabs.update(tab.id, { url: url });
  }
});

chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
  console.log('Message received:', message.type);
  
  async function handleMessage() {
    try {
      switch (message.type) {
        case 'updateCache':
          await updateEnabledUrlsCache();
          sendResponse({ success: true });
          break;
          
        case 'getRandomUrl':
          const url = await getNextRandomUrl();
          if (url) {
            const urlInfo = await getUrlInfo(url);
            await recordUrlVisit(url);
            sendResponse({
              success: true,
              url: urlInfo.url,
              visitCount: urlInfo.visitCount,
              category: urlInfo.category,
              isBlacklisted: urlInfo.isBlacklisted
            });
          } else {
            sendResponse({ success: false, message: '没有可用的网址' });
          }
          break;
          
        case 'getUrlInfo':
          if (message.url) {
            const info = await getUrlInfo(message.url);
            sendResponse({ success: true, ...info });
          } else {
            sendResponse({ success: false, message: '缺少URL参数' });
          }
          break;
          
        case 'addToBlacklist':
          if (message.url) {
            const result = await chrome.storage.sync.get(['blacklist']);
            const blacklist = result.blacklist || [];
            
            if (blacklist.indexOf(message.url) === -1) {
              blacklist.push(message.url);
              await chrome.storage.sync.set({ blacklist: blacklist });
              await updateEnabledUrlsCache();
              sendResponse({ success: true });
            } else {
              sendResponse({ success: false, message: 'URL已在黑名单中' });
            }
          }
          break;
          
        case 'removeFromBlacklist':
          if (message.url) {
            const result = await chrome.storage.sync.get(['blacklist']);
            const blacklist = result.blacklist || [];
            const newBlacklist = blacklist.filter(function(u) { return u !== message.url; });
            await chrome.storage.sync.set({ blacklist: newBlacklist });
            await updateEnabledUrlsCache();
            sendResponse({ success: true });
          }
          break;
          
        case 'createTab':
          if (message.url) {
            const tab = await chrome.tabs.create({ url: message.url });
            sendResponse({ success: true, tabId: tab.id });
          } else {
            sendResponse({ success: false, message: '缺少URL参数' });
          }
          break;
          
        case 'openOptionsPage':
          await chrome.runtime.openOptionsPage();
          sendResponse({ success: true });
          break;
          
        case 'getActiveTabUrl':
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tabs && tabs[0] && tabs[0].url) {
            sendResponse({ success: true, url: tabs[0].url });
          } else {
            sendResponse({ success: false, message: '无法获取当前标签页URL' });
          }
          break;
          
        case 'addUrlToPackage':
          if (message.url && message.packageName) {
            const result = await chrome.storage.sync.get(['packages']);
            const packages = result.packages || {};
            
            if (!packages[message.packageName]) {
              packages[message.packageName] = { urls: [], enabled: true };
            }
            
            if (!packages[message.packageName].urls) {
              packages[message.packageName].urls = [];
            }
            
            if (packages[message.packageName].urls.indexOf(message.url) === -1) {
              packages[message.packageName].urls.push(message.url);
              await chrome.storage.sync.set({ packages: packages });
              await updateEnabledUrlsCache();
              sendResponse({ success: true });
            } else {
              sendResponse({ success: false, message: 'URL已存在' });
            }
          } else {
            sendResponse({ success: false, message: '缺少必要参数' });
          }
          break;
          
        default:
          sendResponse({ success: false, message: '未知的消息类型' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, message: error.message });
    }
  }
  
  handleMessage();
  return true;
});

chrome.commands.onCommand.addListener(async function(command) {
  console.log('Command received:', command);
  
  if (command === 'toggle-panel') {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs && tabs[0] && tabs[0].id) {
        await chrome.tabs.sendMessage(tabs[0].id, { type: 'togglePanel' });
      }
    } catch (error) {
      console.error('Failed to send toggle command:', error);
    }
  }
});

console.log('Background script initializing...');
updateEnabledUrlsCache();
