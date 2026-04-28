const BookmarkStats = (() => {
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

  async function getBookmarkTree() {
    try {
      return await chrome.bookmarks.getTree();
    } catch (error) {
      console.error('获取书签树失败:', error);
      return [];
    }
  }

  function traverseBookmarks(nodes, result = { bookmarks: [], folders: [], folderStructure: {} }, currentPath = '', parentId = null) {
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
          parentId: node.parentId,
          bookmarkCount: countBookmarksInFolder(node)
        });

        if (!result.folderStructure[node.id]) {
          result.folderStructure[node.id] = {
            title: node.title,
            path: path,
            parentId: node.parentId,
            children: []
          };
        }

        if (parentId && result.folderStructure[parentId]) {
          result.folderStructure[parentId].children.push(node.id);
        }

        traverseBookmarks(node.children, result, path, node.id);
      }
    }
    return result;
  }

  function countBookmarksInFolder(folderNode) {
    let count = 0;
    function traverse(node) {
      if (node.url) count++;
      if (node.children) {
        for (const child of node.children) {
          traverse(child);
        }
      }
    }
    if (folderNode.children) {
      for (const child of folderNode.children) {
        traverse(child);
      }
    }
    return count;
  }

  async function getVisitHistory(urls, days = 30) {
    const visitCounts = {};
    const endTime = Date.now();
    const startTime = endTime - (days * 24 * 60 * 60 * 1000);

    for (const url of urls) {
      try {
        const historyItems = await chrome.history.search({
          text: url,
          startTime: startTime,
          endTime: endTime,
          maxResults: 100
        });
        
        const exactMatches = historyItems.filter(item => item.url === url);
        visitCounts[url] = exactMatches.reduce((sum, item) => sum + (item.visitCount || 0), 0);
      } catch (error) {
        console.error(`获取URL访问历史失败: ${url}`, error);
        visitCounts[url] = 0;
      }
    }

    return visitCounts;
  }

  async function analyzeBookmarks() {
    const tree = await getBookmarkTree();
    const { bookmarks, folders, folderStructure } = traverseBookmarks(tree);
    
    const urls = bookmarks.map(b => b.url);
    const visitCounts = await getVisitHistory(urls);

    const bookmarksWithStats = bookmarks.map(bookmark => ({
      ...bookmark,
      visitCount: visitCounts[bookmark.url] || 0,
      lastVisitTime: null
    }));

    const categoryStats = {};
    const domainStats = {};

    for (const bookmark of bookmarksWithStats) {
      if (!categoryStats[bookmark.category]) {
        categoryStats[bookmark.category] = {
          count: 0,
          visitCount: 0,
          bookmarks: []
        };
      }
      categoryStats[bookmark.category].count++;
      categoryStats[bookmark.category].visitCount += bookmark.visitCount;
      categoryStats[bookmark.category].bookmarks.push(bookmark);

      if (!domainStats[bookmark.domain]) {
        domainStats[bookmark.domain] = {
          count: 0,
          visitCount: 0
        };
      }
      domainStats[bookmark.domain].count++;
      domainStats[bookmark.domain].visitCount += bookmark.visitCount;
    }

    const sortedByVisits = [...bookmarksWithStats].sort((a, b) => b.visitCount - a.visitCount);
    const topBookmarks = sortedByVisits.slice(0, 10);
    const bottomBookmarks = sortedByVisits.slice(-10).reverse();

    const totalVisitCount = bookmarksWithStats.reduce((sum, b) => sum + b.visitCount, 0);

    return {
      totalBookmarks: bookmarks.length,
      totalFolders: folders.length,
      totalVisitCount,
      bookmarks: bookmarksWithStats,
      folders,
      folderStructure,
      categoryStats,
      domainStats,
      topBookmarks,
      bottomBookmarks,
      categories: Object.keys(categoryStats),
      analysisTime: Date.now()
    };
  }

  function getPopularityLevel(visitCount, totalVisits, totalBookmarks) {
    if (totalBookmarks === 0) return { level: 'medium', label: '中等' };
    
    const avgVisits = totalVisits / totalBookmarks;
    const ratio = visitCount / Math.max(avgVisits, 1);

    if (ratio >= 3) return { level: 'very_high', label: '非常热门' };
    if (ratio >= 1.5) return { level: 'high', label: '热门' };
    if (ratio >= 0.5) return { level: 'medium', label: '中等' };
    if (ratio >= 0.2) return { level: 'low', label: '冷门' };
    return { level: 'very_low', label: '非常冷门' };
  }

  async function saveStats(stats) {
    try {
      await chrome.storage.local.set({ bookmarkStats: stats });
      return true;
    } catch (error) {
      console.error('保存书签统计失败:', error);
      return false;
    }
  }

  async function loadStats() {
    try {
      const result = await chrome.storage.local.get(['bookmarkStats']);
      return result.bookmarkStats || null;
    } catch (error) {
      console.error('加载书签统计失败:', error);
      return null;
    }
  }

  async function refreshStats() {
    const stats = await analyzeBookmarks();
    await saveStats(stats);
    return stats;
  }

  return {
    analyzeBookmarks,
    getPopularityLevel,
    saveStats,
    loadStats,
    refreshStats,
    extractDomain,
    categorizeUrl,
    getBookmarkTree,
    traverseBookmarks
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = BookmarkStats;
}
