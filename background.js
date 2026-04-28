importScripts('./lib/coreModule.js');

const {
  updateEnabledUrlsCache,
  getNextRandomUrl,
  recordWander,
  recordTabLeave,
  loadCurrentSession,
  checkSessionTimeout,
  handleMessage,
  init
} = CoreModule;

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'sync' && changes.packages) {
    updateEnabledUrlsCache();
  }
});

chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.pendingUrl !== 'chrome://newtab/' && tab.pendingUrl !== 'about:blank') {
    return;
  }

  const url = await getNextRandomUrl();
  if (url) {
    console.log('Navigating to URL:', url);
    chrome.tabs.update(tab.id, { url });

    await recordWander(url, tab.id, 'random');
  }
});

chrome.tabs.onRemoved.addListener(async (tabId, removeInfo) => {
  await recordTabLeave(tabId);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    await recordTabLeave(tabId);

    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    const enabledUrls = Object.values(packages)
      .filter(pkg => pkg.enabled)
      .flatMap(pkg => pkg.urls);

    if (enabledUrls.includes(changeInfo.url)) {
      await recordWander(changeInfo.url, tabId, 'direct');
    }
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  return handleMessage(message, sender, sendResponse);
});

init();
