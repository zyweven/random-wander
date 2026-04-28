const DataStorage = (() => {
  const STORAGE_KEYS = {
    SETTINGS: 'settings',
    BOOKMARK_STATS: 'bookmarkStats',
    WANDER_ENTRIES: 'wanderEntries',
    DURATION_ENTRIES: 'durationEntries',
    SESSION_HISTORY: 'sessionHistory',
    CURRENT_SESSION: 'currentWanderSession',
    THEME: 'themeSettings'
  };

  function simpleCompress(str) {
    if (typeof str !== 'string') {
      str = JSON.stringify(str);
    }
    
    if (str.length < 100) {
      return { compressed: false, data: str };
    }

    let result = '';
    let count = 1;
    
    for (let i = 0; i < str.length; i++) {
      if (str[i] === str[i + 1]) {
        count++;
      } else {
        if (count > 3) {
          result += `[${count}x${str[i]}]`;
        } else {
          result += str[i].repeat(count);
        }
        count = 1;
      }
    }

    const dictionary = {};
    let dictIndex = 0;
    let dictStr = result;
    const words = result.match(/[a-zA-Z]{3,}/g) || [];
    
    for (const word of words) {
      if (!dictionary[word] && word.length > 3) {
        dictionary[word] = `§${dictIndex}§`;
        dictIndex++;
      }
    }

    for (const [word, code] of Object.entries(dictionary)) {
      dictStr = dictStr.split(word).join(code);
    }

    const compressed = JSON.stringify({
      dict: dictionary,
      data: dictStr
    });

    if (compressed.length < str.length) {
      return { compressed: true, data: compressed };
    }
    
    return { compressed: false, data: str };
  }

  function simpleDecompress(compressedObj) {
    if (!compressedObj.compressed) {
      return compressedObj.data;
    }

    let { dict, data } = JSON.parse(compressedObj.data);

    for (const [word, code] of Object.entries(dict)) {
      data = data.split(code).join(word);
    }

    let result = data.replace(/\[(\d+)x(.)\]/g, (match, count, char) => {
      return char.repeat(parseInt(count));
    });

    return result;
  }

  async function saveWithCompression(key, data) {
    try {
      const jsonStr = JSON.stringify(data);
      const compressed = simpleCompress(jsonStr);
      
      const storageData = {
        [key]: {
          compressed: compressed.compressed,
          data: compressed.data,
          timestamp: Date.now(),
          originalSize: jsonStr.length,
          compressedSize: compressed.data.length
        }
      };

      await chrome.storage.local.set(storageData);
      return true;
    } catch (error) {
      console.error(`保存数据失败 [${key}]:`, error);
      return false;
    }
  }

  async function loadWithCompression(key) {
    try {
      const result = await chrome.storage.local.get([key]);
      const stored = result[key];

      if (!stored) {
        return null;
      }

      const decompressed = simpleDecompress({
        compressed: stored.compressed,
        data: stored.data
      });

      return JSON.parse(decompressed);
    } catch (error) {
      console.error(`加载数据失败 [${key}]:`, error);
      return null;
    }
  }

  async function saveSettings(settings) {
    return saveWithCompression(STORAGE_KEYS.SETTINGS, settings);
  }

  async function loadSettings() {
    return loadWithCompression(STORAGE_KEYS.SETTINGS);
  }

  async function saveTheme(theme) {
    return saveWithCompression(STORAGE_KEYS.THEME, theme);
  }

  async function loadTheme() {
    return loadWithCompression(STORAGE_KEYS.THEME);
  }

  async function exportAllData(format = 'json') {
    try {
      const [
        settings,
        bookmarkStats,
        wanderEntries,
        durationEntries,
        sessionHistory,
        theme
      ] = await Promise.all([
        loadSettings(),
        loadWithCompression(STORAGE_KEYS.BOOKMARK_STATS),
        loadWithCompression(STORAGE_KEYS.WANDER_ENTRIES),
        loadWithCompression(STORAGE_KEYS.DURATION_ENTRIES),
        loadWithCompression(STORAGE_KEYS.SESSION_HISTORY),
        loadTheme()
      ]);

      const exportData = {
        version: '2.0',
        exportTime: new Date().toISOString(),
        data: {
          settings: settings || {},
          bookmarkStats: bookmarkStats || {},
          wanderEntries: wanderEntries || [],
          durationEntries: durationEntries || [],
          sessionHistory: sessionHistory || [],
          theme: theme || {}
        }
      };

      if (format === 'json') {
        return JSON.stringify(exportData, null, 2);
      }

      return exportData;
    } catch (error) {
      console.error('导出数据失败:', error);
      return null;
    }
  }

  async function importData(jsonStr) {
    try {
      const data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;

      if (!data.version || !data.data) {
        throw new Error('无效的数据格式');
      }

      const { settings, bookmarkStats, wanderEntries, durationEntries, sessionHistory, theme } = data.data;

      const savePromises = [];

      if (settings) savePromises.push(saveSettings(settings));
      if (bookmarkStats) savePromises.push(saveWithCompression(STORAGE_KEYS.BOOKMARK_STATS, bookmarkStats));
      if (wanderEntries) savePromises.push(saveWithCompression(STORAGE_KEYS.WANDER_ENTRIES, wanderEntries));
      if (durationEntries) savePromises.push(saveWithCompression(STORAGE_KEYS.DURATION_ENTRIES, durationEntries));
      if (sessionHistory) savePromises.push(saveWithCompression(STORAGE_KEYS.SESSION_HISTORY, sessionHistory));
      if (theme) savePromises.push(saveTheme(theme));

      await Promise.all(savePromises);

      return true;
    } catch (error) {
      console.error('导入数据失败:', error);
      return false;
    }
  }

  async function resetAllData() {
    try {
      await chrome.storage.local.clear();
      return true;
    } catch (error) {
      console.error('重置数据失败:', error);
      return false;
    }
  }

  async function resetStatistics() {
    try {
      await chrome.storage.local.remove([
        STORAGE_KEYS.BOOKMARK_STATS,
        STORAGE_KEYS.WANDER_ENTRIES,
        STORAGE_KEYS.DURATION_ENTRIES,
        STORAGE_KEYS.SESSION_HISTORY,
        STORAGE_KEYS.CURRENT_SESSION
      ]);
      return true;
    } catch (error) {
      console.error('重置统计数据失败:', error);
      return false;
    }
  }

  async function getStorageUsage() {
    try {
      const bytesInUse = await chrome.storage.local.getBytesInUse();
      const quota = chrome.storage.local.QUOTA_BYTES || 5242880;
      
      return {
        bytesInUse,
        quota,
        usagePercent: (bytesInUse / quota) * 100,
        formatted: {
          used: formatBytes(bytesInUse),
          total: formatBytes(quota),
          percent: ((bytesInUse / quota) * 100).toFixed(2) + '%'
        }
      };
    } catch (error) {
      console.error('获取存储使用情况失败:', error);
      return null;
    }
  }

  function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  function downloadData(content, filename, type = 'application/json') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  }

  return {
    STORAGE_KEYS,
    simpleCompress,
    simpleDecompress,
    saveWithCompression,
    loadWithCompression,
    saveSettings,
    loadSettings,
    saveTheme,
    loadTheme,
    exportAllData,
    importData,
    resetAllData,
    resetStatistics,
    getStorageUsage,
    formatBytes,
    downloadData,
    readFileAsText
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DataStorage;
}
