const CoreModule = (() => {
  const STORAGE_KEYS = {
    SETTINGS: 'settings',
    BOOKMARK_STATS: 'bookmarkStats',
    WANDER_ENTRIES: 'wanderEntries',
    DURATION_ENTRIES: 'durationEntries',
    SESSION_HISTORY: 'sessionHistory',
    CURRENT_SESSION: 'currentWanderSession',
    THEME: 'themeSettings'
  };

  const CATEGORIES = {
    '技术开发': ['github.com', 'stackoverflow.com', 'developer.mozilla.org', 'w3schools.com', 'codepen.io', 'jsfiddle.net', 'gitlab.com', 'bitbucket.org', 'leetcode.com', 'hackerrank.com', 'codewars.com', 'freecodecamp.org', 'theodinproject.com'],
    '社交媒体': ['facebook.com', 'twitter.com', 'x.com', 'instagram.com', 'linkedin.com', 'reddit.com', 'tiktok.com', 'youtube.com', 'weibo.com', 'qq.com', 'weixin.qq.com', 'douban.com', 'zhihu.com', 'bilibili.com'],
    '新闻资讯': ['news.ycombinator.com', 'cnn.com', 'bbc.com', 'nytimes.com', 'theguardian.com', 'washingtonpost.com', 'reuters.com', 'bloomberg.com', 'wsj.com', 'economist.com', 'ifeng.com', 'sina.com.cn', '163.com', 'qq.com'],
    '学习教育': ['coursera.org', 'udemy.com', 'edx.org', 'khanacademy.org', 'pluralsight.com', 'lynda.com', 'codecademy.com', 'udacity.com', 'classcentral.com', 'open.163.com', 'icourse163.org', 'xuetangx.com'],
    '娱乐休闲': ['netflix.com', 'hulu.com', 'disneyplus.com', 'primevideo.com', 'spotify.com', 'apple.com/music', 'pandora.com', 'soundcloud.com', 'twitch.tv', 'discord.com', 'steamcommunity.com', 'epicgames.com'],
    '购物电商': ['amazon.com', 'ebay.com', 'alibaba.com', 'taobao.com', 'tmall.com', 'jd.com', 'pinduoduo.com', 'walmart.com', 'target.com', 'bestbuy.com'],
    '工具服务': ['google.com', 'baidu.com', 'bing.com', 'duckduckgo.com', 'notion.so', 'trello.com', 'asana.com', 'jira.com', 'slack.com', 'zoom.us', 'dropbox.com', 'drive.google.com', 'onedrive.com'],
    '博客论坛': ['medium.com', 'dev.to', 'hashnode.com', 'blogspot.com', 'wordpress.com', 'csdn.net', 'juejin.cn', 'segmentfault.com', 'oschina.net', 'cnblogs.com']
  };

  const MAX_LOG_ENTRIES = 1000;
  const SESSION_TIMEOUT = 30 * 60 * 1000;

  let currentSession = null;
  let activeTabs = new Map();

  function extractDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return '';
    }
  }

  function categorizeUrl(url) {
    const domain = extractDomain(url);
    if (!domain) return '其他';

    for (const [category, domains] of Object.entries(CATEGORIES)) {
      if (domains.some(d => domain.includes(d) || d.includes(domain))) {
        return category;
      }
    }

    if (domain.includes('.edu') || domain.includes('.ac.')) return '学习教育';
    if (domain.includes('.gov')) return '新闻资讯';
    if (domain.includes('.org')) return '技术开发';

    return '其他';
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  function formatDuration(ms) {
    if (ms < 1000) return '0秒';
    if (ms < 60000) return `${Math.floor(ms / 1000)}秒`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}分${Math.floor((ms % 60000) / 1000)}秒`;
    return `${Math.floor(ms / 3600000)}小时${Math.floor((ms % 3600000) / 60000)}分`;
  }

  async function updateEnabledUrlsCache() {
    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    const enabledUrls = Object.values(packages)
      .filter(pkg => pkg.enabled)
      .flatMap(pkg => pkg.urls);

    if (enabledUrls.length === 0) {
      await chrome.storage.session.clear();
      return;
    }

    await chrome.storage.session.set({
      enabledUrls,
      unusedIndexes: Array.from({ length: enabledUrls.length }, (_, i) => i)
    });

    await shuffleUnusedIndexes();
  }

  async function shuffleUnusedIndexes() {
    const { unusedIndexes = [] } = await chrome.storage.session.get(['unusedIndexes']);

    for (let i = unusedIndexes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [unusedIndexes[i], unusedIndexes[j]] = [unusedIndexes[j], unusedIndexes[i]];
    }

    await chrome.storage.session.set({ unusedIndexes });
  }

  async function getNextRandomUrl() {
    const { enabledUrls = [], unusedIndexes = [] } = await chrome.storage.session.get(['enabledUrls', 'unusedIndexes']);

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

  async function startSession() {
    const now = Date.now();
    currentSession = {
      id: generateId(),
      startTime: now,
      lastActivity: now,
      urlCount: 0,
      domains: {},
      sequence: []
    };
    await saveCurrentSession();
    return currentSession;
  }

  async function endSession() {
    if (!currentSession) return null;

    const endTime = Date.now();
    const duration = endTime - currentSession.startTime;

    const sessionSummary = {
      ...currentSession,
      endTime,
      duration,
      durationFormatted: formatDuration(duration)
    };

    await addSessionToHistory(sessionSummary);
    currentSession = null;
    await clearCurrentSession();

    return sessionSummary;
  }

  async function checkSessionTimeout() {
    if (!currentSession) return false;

    const now = Date.now();
    if (now - currentSession.lastActivity > SESSION_TIMEOUT) {
      await endSession();
      return true;
    }
    return false;
  }

  async function recordWander(url, tabId, source = 'random') {
    await checkSessionTimeout();

    if (!currentSession) {
      await startSession();
    }

    const now = Date.now();
    const domain = extractDomain(url);

    const entry = {
      id: generateId(),
      timestamp: now,
      url,
      domain,
      tabId,
      source,
      sequence: currentSession.urlCount + 1
    };

    currentSession.lastActivity = now;
    currentSession.urlCount++;
    currentSession.sequence.push(entry);

    if (!currentSession.domains[domain]) {
      currentSession.domains[domain] = {
        count: 0,
        urls: []
      };
    }
    currentSession.domains[domain].count++;
    currentSession.domains[domain].urls.push(url);

    await saveCurrentSession();
    await addWanderEntry(entry);

    activeTabs.set(tabId, {
      url,
      domain,
      startTime: now,
      entryId: entry.id
    });

    return entry;
  }

  async function recordTabLeave(tabId) {
    const tabInfo = activeTabs.get(tabId);
    if (!tabInfo) return null;

    const now = Date.now();
    const duration = now - tabInfo.startTime;

    const durationEntry = {
      id: generateId(),
      entryId: tabInfo.entryId,
      url: tabInfo.url,
      domain: tabInfo.domain,
      startTime: tabInfo.startTime,
      endTime: now,
      duration,
      durationFormatted: formatDuration(duration)
    };

    await addDurationEntry(durationEntry);
    activeTabs.delete(tabId);

    return durationEntry;
  }

  async function saveCurrentSession() {
    try {
      await chrome.storage.local.set({ currentWanderSession: currentSession });
      return true;
    } catch (error) {
      console.error('保存当前会话失败:', error);
      return false;
    }
  }

  async function clearCurrentSession() {
    try {
      await chrome.storage.local.remove(['currentWanderSession']);
      return true;
    } catch (error) {
      console.error('清除当前会话失败:', error);
      return false;
    }
  }

  async function loadCurrentSession() {
    try {
      const result = await chrome.storage.local.get(['currentWanderSession']);
      currentSession = result.currentWanderSession || null;
      return currentSession;
    } catch (error) {
      console.error('加载当前会话失败:', error);
      return null;
    }
  }

  async function addWanderEntry(entry) {
    try {
      const { wanderEntries = [] } = await chrome.storage.local.get(['wanderEntries']);
      wanderEntries.unshift(entry);

      if (wanderEntries.length > MAX_LOG_ENTRIES) {
        wanderEntries.splice(MAX_LOG_ENTRIES);
      }

      await chrome.storage.local.set({ wanderEntries });
      return true;
    } catch (error) {
      console.error('添加漫游记录失败:', error);
      return false;
    }
  }

  async function addDurationEntry(entry) {
    try {
      const { durationEntries = [] } = await chrome.storage.local.get(['durationEntries']);
      durationEntries.unshift(entry);

      if (durationEntries.length > MAX_LOG_ENTRIES) {
        durationEntries.splice(MAX_LOG_ENTRIES);
      }

      await chrome.storage.local.set({ durationEntries });
      return true;
    } catch (error) {
      console.error('添加时长记录失败:', error);
      return false;
    }
  }

  async function addSessionToHistory(session) {
    try {
      const { sessionHistory = [] } = await chrome.storage.local.get(['sessionHistory']);
      sessionHistory.unshift(session);

      if (sessionHistory.length > 100) {
        sessionHistory.splice(100);
      }

      await chrome.storage.local.set({ sessionHistory });
      return true;
    } catch (error) {
      console.error('添加会话到历史失败:', error);
      return false;
    }
  }

  async function analyzeBookmarks() {
    try {
      const tree = await chrome.bookmarks.getTree();
      const { bookmarks } = traverseBookmarks(tree);

      const categoryStats = {};
      const domainStats = {};

      for (const bookmark of bookmarks) {
        if (!categoryStats[bookmark.category]) {
          categoryStats[bookmark.category] = {
            count: 0,
            bookmarks: []
          };
        }
        categoryStats[bookmark.category].count++;
        categoryStats[bookmark.category].bookmarks.push(bookmark);

        if (!domainStats[bookmark.domain]) {
          domainStats[bookmark.domain] = {
            count: 0
          };
        }
        domainStats[bookmark.domain].count++;
      }

      return {
        totalBookmarks: bookmarks.length,
        bookmarks,
        categoryStats,
        domainStats,
        categories: Object.keys(categoryStats),
        analysisTime: Date.now()
      };
    } catch (error) {
      console.error('分析书签失败:', error);
      return null;
    }
  }

  function traverseBookmarks(nodes, result = { bookmarks: [], folders: [] }, currentPath = '') {
    for (const node of nodes) {
      const path = currentPath ? `${currentPath} > ${node.title}` : node.title;

      if (node.url) {
        result.bookmarks.push({
          id: node.id,
          title: node.title,
          url: node.url,
          domain: extractDomain(node.url),
          category: categorizeUrl(node.url),
          parentId: node.parentId,
          path: path,
          dateAdded: node.dateAdded
        });
      }

      if (node.children && node.children.length > 0) {
        result.folders.push({
          id: node.id,
          title: node.title,
          path: path,
          parentId: node.parentId
        });
        traverseBookmarks(node.children, result, path);
      }
    }
    return result;
  }

  async function handleMessage(message, sender, sendResponse) {
    switch (message.type) {
      case 'updateCache':
        await updateEnabledUrlsCache();
        sendResponse({ success: true });
        break;

      case 'recordWander':
        const entry = await recordWander(message.url, message.tabId, message.source);
        sendResponse({ success: true, entry });
        break;

      case 'getBookmarkStats':
        const stats = await analyzeBookmarks();
        sendResponse({ success: true, stats });
        break;

      case 'getCurrentSession':
        await loadCurrentSession();
        sendResponse({ success: true, session: currentSession });
        break;

      case 'endSession':
        const summary = await endSession();
        sendResponse({ success: true, summary });
        break;

      default:
        sendResponse({ success: false, error: '未知消息类型' });
    }

    return true;
  }

  async function init() {
    await loadCurrentSession();
    await checkSessionTimeout();
    await updateEnabledUrlsCache();
  }

  return {
    STORAGE_KEYS,
    CATEGORIES,
    extractDomain,
    categorizeUrl,
    generateId,
    formatDuration,
    updateEnabledUrlsCache,
    shuffleUnusedIndexes,
    getNextRandomUrl,
    startSession,
    endSession,
    checkSessionTimeout,
    recordWander,
    recordTabLeave,
    saveCurrentSession,
    clearCurrentSession,
    loadCurrentSession,
    addWanderEntry,
    addDurationEntry,
    addSessionToHistory,
    analyzeBookmarks,
    traverseBookmarks,
    handleMessage,
    init,
    getCurrentSession: () => currentSession,
    getActiveTabs: () => activeTabs
  };
})();
