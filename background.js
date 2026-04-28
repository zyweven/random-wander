// 使用 chrome.storage.session 来存储缓存，这样在 service worker 重启时数据不会丢失
async function updateEnabledUrlsCache() {
  const { packages = {}, blacklist = [] } = await chrome.storage.sync.get(['packages', 'blacklist']);
  const enabledUrls = Object.values(packages)
    .filter(pkg => pkg.enabled)
    .flatMap(pkg => {
      return pkg.urls.filter(url => !blacklist.includes(url));
    });

  console.log('Enabled URLs:', enabledUrls);

  if (enabledUrls.length === 0) {
    await chrome.storage.session.clear();
    console.log('Cache cleared');
    return;
  }

  await chrome.storage.session.set({
    enabledUrls,
    unusedIndexes: Array.from({ length: enabledUrls.length }, (_, i) => i)
  });
  
  await shuffleUnusedIndexes();
}

// 打乱索引顺序
async function shuffleUnusedIndexes() {
  const { unusedIndexes = [] } = await chrome.storage.session.get(['unusedIndexes']);
  
  for (let i = unusedIndexes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unusedIndexes[i], unusedIndexes[j]] = [unusedIndexes[j], unusedIndexes[i]];
  }
  
  await chrome.storage.session.set({ unusedIndexes });
}

// 获取下一个随机URL
async function getNextRandomUrl() {
  const { enabledUrls = [], unusedIndexes = [] } = await chrome.storage.session.get(['enabledUrls', 'unusedIndexes']);
  
  console.log('Current enabled URLs:', enabledUrls);
  console.log('Current unused indexes:', unusedIndexes);

  if (enabledUrls.length === 0) return null;
  
  if (unusedIndexes.length === 0) {
    await chrome.storage.session.set({
      unusedIndexes: Array.from({ length: enabledUrls.length }, (_, i) => i)
    });
    await shuffleUnusedIndexes();
    return getNextRandomUrl();
  }
  
  const remainingIndexes = unusedIndexes.slice(0, -1);
  const selectedIndex = unusedIndexes[unusedIndexes.length - 1];
  
  await chrome.storage.session.set({ unusedIndexes: remainingIndexes });
  return enabledUrls[selectedIndex];
}

// 获取URL的详细信息
async function getUrlInfo(url) {
  const { packages = {}, blacklist = [], visitCounts = {} } = await chrome.storage.sync.get(['packages', 'blacklist', 'visitCounts']);
  
  let category = '未分类';
  for (const [pkgName, pkg] of Object.entries(packages)) {
    if (pkg.urls.includes(url)) {
      category = pkgName;
      break;
    }
  }
  
  const isBlacklisted = blacklist.includes(url);
  const visitCount = visitCounts[url] || 0;
  
  return {
    url,
    category,
    isBlacklisted,
    visitCount
  };
}

// 记录URL访问次数
async function recordUrlVisit(url) {
  const { visitCounts = {} } = await chrome.storage.sync.get(['visitCounts']);
  visitCounts[url] = (visitCounts[url] || 0) + 1;
  await chrome.storage.sync.set({ visitCounts });
}

// 监听存储变化
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'sync') {
    if (changes.packages || changes.blacklist) {
      updateEnabledUrlsCache();
    }
  }
});

// 处理新标签页
chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.pendingUrl !== 'chrome://newtab/' && tab.pendingUrl !== 'about:blank') {
    return;
  }

  const url = await getNextRandomUrl();
  if (url) {
    console.log('Navigating to URL:', url);
    await recordUrlVisit(url);
    chrome.tabs.update(tab.id, { url });
  }
});

// 添加消息监听
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handleMessage = async () => {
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
            const { blacklist = [] } = await chrome.storage.sync.get(['blacklist']);
            if (!blacklist.includes(message.url)) {
              blacklist.push(message.url);
              await chrome.storage.sync.set({ blacklist });
              sendResponse({ success: true });
            } else {
              sendResponse({ success: false, message: 'URL已在黑名单中' });
            }
          }
          break;
          
        case 'removeFromBlacklist':
          if (message.url) {
            const { blacklist = [] } = await chrome.storage.sync.get(['blacklist']);
            const newBlacklist = blacklist.filter(u => u !== message.url);
            await chrome.storage.sync.set({ blacklist: newBlacklist });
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
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && tab.url) {
            sendResponse({ success: true, url: tab.url });
          } else {
            sendResponse({ success: false, message: '无法获取当前标签页URL' });
          }
          break;
          
        case 'addUrlToPackage':
          if (message.url && message.packageName) {
            const { packages = {} } = await chrome.storage.sync.get(['packages']);
            if (!packages[message.packageName]) {
              packages[message.packageName] = { urls: [], enabled: true };
            }
            if (!packages[message.packageName].urls.includes(message.url)) {
              packages[message.packageName].urls.push(message.url);
              await chrome.storage.sync.set({ packages });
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
  };
  
  handleMessage();
  return true;
});

// 监听快捷键命令
chrome.commands.onCommand.addListener(async (command) => {
  console.log('Command received:', command);
  
  if (command === 'toggle-panel') {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id) {
        await chrome.tabs.sendMessage(tab.id, { type: 'togglePanel' });
      }
    } catch (error) {
      console.error('Failed to send toggle command:', error);
    }
  }
});

// 初始化缓存
updateEnabledUrlsCache(); 
