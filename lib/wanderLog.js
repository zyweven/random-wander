const WanderLog = (() => {
  const MAX_LOG_ENTRIES = 1000;
  const SESSION_TIMEOUT = 30 * 60 * 1000;

  let currentSession = null;
  let activeTabs = new Map();

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  function extractDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return '';
    }
  }

  function formatDuration(ms) {
    if (ms < 1000) return '0秒';
    if (ms < 60000) return `${Math.floor(ms / 1000)}秒`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}分${Math.floor((ms % 60000) / 1000)}秒`;
    return `${Math.floor(ms / 3600000)}小时${Math.floor((ms % 3600000) / 60000)}分`;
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

  async function getWanderEntries(limit = 100) {
    try {
      const { wanderEntries = [] } = await chrome.storage.local.get(['wanderEntries']);
      return wanderEntries.slice(0, limit);
    } catch (error) {
      console.error('获取漫游记录失败:', error);
      return [];
    }
  }

  async function getDurationEntries(limit = 100) {
    try {
      const { durationEntries = [] } = await chrome.storage.local.get(['durationEntries']);
      return durationEntries.slice(0, limit);
    } catch (error) {
      console.error('获取时长记录失败:', error);
      return [];
    }
  }

  async function getSessionHistory(limit = 50) {
    try {
      const { sessionHistory = [] } = await chrome.storage.local.get(['sessionHistory']);
      return sessionHistory.slice(0, limit);
    } catch (error) {
      console.error('获取会话历史失败:', error);
      return [];
    }
  }

  async function analyzeBehavior(days = 7) {
    const now = Date.now();
    const startTime = now - (days * 24 * 60 * 60 * 1000);

    const [wanderEntries, durationEntries, sessionHistory] = await Promise.all([
      getWanderEntries(MAX_LOG_ENTRIES),
      getDurationEntries(MAX_LOG_ENTRIES),
      getSessionHistory(100)
    ]);

    const filteredWanderEntries = wanderEntries.filter(e => e.timestamp >= startTime);
    const filteredDurationEntries = durationEntries.filter(e => e.startTime >= startTime);
    const filteredSessions = sessionHistory.filter(s => s.startTime >= startTime);

    const domainStats = {};
    const hourlyStats = {};
    const dailyStats = {};

    for (const entry of filteredWanderEntries) {
      if (!domainStats[entry.domain]) {
        domainStats[entry.domain] = { count: 0, urls: new Set() };
      }
      domainStats[entry.domain].count++;
      domainStats[entry.domain].urls.add(entry.url);

      const date = new Date(entry.timestamp);
      const hour = date.getHours();
      const dayKey = date.toDateString();

      if (!hourlyStats[hour]) hourlyStats[hour] = 0;
      hourlyStats[hour]++;

      if (!dailyStats[dayKey]) dailyStats[dayKey] = 0;
      dailyStats[dayKey]++;
    }

    const totalDuration = filteredDurationEntries.reduce((sum, e) => sum + e.duration, 0);
    const avgDuration = filteredDurationEntries.length > 0 
      ? totalDuration / filteredDurationEntries.length 
      : 0;

    const domainStatsArray = Object.entries(domainStats).map(([domain, data]) => ({
      domain,
      count: data.count,
      uniqueUrls: data.urls.size
    })).sort((a, b) => b.count - a.count);

    const topDomains = domainStatsArray.slice(0, 10);

    const hourlyArray = Array.from({ length: 24 }, (_, i) => ({
      hour: i,
      count: hourlyStats[i] || 0
    }));

    const dailyArray = Object.entries(dailyStats).map(([day, count]) => ({
      day,
      count,
      date: new Date(day)
    })).sort((a, b) => a.date - b.date);

    const totalSessions = filteredSessions.length;
    const totalSessionDuration = filteredSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const avgSessionDuration = totalSessions > 0 ? totalSessionDuration / totalSessions : 0;

    return {
      period: {
        days,
        startTime,
        endTime: now
      },
      overview: {
        totalWanders: filteredWanderEntries.length,
        totalDuration,
        totalDurationFormatted: formatDuration(totalDuration),
        avgDuration,
        avgDurationFormatted: formatDuration(avgDuration),
        uniqueDomains: Object.keys(domainStats).length
      },
      sessionStats: {
        totalSessions,
        totalSessionDuration,
        totalSessionDurationFormatted: formatDuration(totalSessionDuration),
        avgSessionDuration,
        avgSessionDurationFormatted: formatDuration(avgSessionDuration)
      },
      topDomains,
      hourlyDistribution: hourlyArray,
      dailyTrend: dailyArray,
      recentWanders: filteredWanderEntries.slice(0, 20),
      analysisTime: Date.now()
    };
  }

  async function clearAllLogs() {
    try {
      await chrome.storage.local.remove([
        'wanderEntries',
        'durationEntries',
        'sessionHistory',
        'currentWanderSession'
      ]);
      currentSession = null;
      activeTabs.clear();
      return true;
    } catch (error) {
      console.error('清除所有日志失败:', error);
      return false;
    }
  }

  async function init() {
    await loadCurrentSession();
    await checkSessionTimeout();
  }

  return {
    init,
    startSession,
    endSession,
    recordWander,
    recordTabLeave,
    checkSessionTimeout,
    getWanderEntries,
    getDurationEntries,
    getSessionHistory,
    analyzeBehavior,
    clearAllLogs,
    loadCurrentSession,
    getCurrentSession: () => currentSession,
    formatDuration
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WanderLog;
}
