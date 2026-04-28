document.addEventListener('DOMContentLoaded', async () => {
  let currentBookmarkStats = null;
  let currentWanderStats = null;

  await ThemeEngine.loadTheme();
  updateThemeSelector();
  await loadAllData();

  ThemeEngine.subscribe((theme, themeName) => {
    document.getElementById('themeSelect').value = themeName;
    redrawCharts();
  });

  document.getElementById('themeSelect').addEventListener('change', async (e) => {
    await ThemeEngine.setTheme(e.target.value);
  });

  document.getElementById('refreshBtn').addEventListener('click', loadAllData);

  document.getElementById('exportBtn').addEventListener('click', () => {
    document.getElementById('exportModal').style.display = 'flex';
  });

  document.getElementById('closeExportModal').addEventListener('click', () => {
    document.getElementById('exportModal').style.display = 'none';
  });

  document.getElementById('cancelExport').addEventListener('click', () => {
    document.getElementById('exportModal').style.display = 'none';
  });

  document.getElementById('confirmExport').addEventListener('click', async () => {
    const exportBookmarks = document.getElementById('exportBookmarks').checked;
    const exportWanderLogs = document.getElementById('exportWanderLogs').checked;
    const exportTheme = document.getElementById('exportTheme').checked;

    const allData = await DataStorage.exportAllData();
    const dataObj = typeof allData === 'string' ? JSON.parse(allData) : allData;

    if (!exportBookmarks) {
      delete dataObj.data.bookmarkStats;
    }
    if (!exportWanderLogs) {
      delete dataObj.data.wanderEntries;
      delete dataObj.data.durationEntries;
      delete dataObj.data.sessionHistory;
    }
    if (!exportTheme) {
      delete dataObj.data.theme;
    }

    const timestamp = new Date().toISOString().slice(0, 10);
    const filename = `random-wander-export-${timestamp}.json`;

    DataStorage.downloadData(JSON.stringify(dataObj, null, 2), filename);

    document.getElementById('exportModal').style.display = 'none';
    showToast('数据导出成功！', 'success');
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('resetModal').style.display = 'flex';
  });

  document.getElementById('closeResetModal').addEventListener('click', () => {
    document.getElementById('resetModal').style.display = 'none';
  });

  document.getElementById('cancelReset').addEventListener('click', () => {
    document.getElementById('resetModal').style.display = 'none';
  });

  document.getElementById('confirmReset').addEventListener('click', async () => {
    const resetStats = document.getElementById('resetStats').checked;
    const resetLogs = document.getElementById('resetLogs').checked;
    const resetTheme = document.getElementById('resetTheme').checked;

    if (resetStats) {
      await DataStorage.resetStatistics();
    }

    if (resetLogs) {
      await WanderLog.clearAllLogs();
    }

    if (resetTheme) {
      await ThemeEngine.setTheme('light');
    }

    document.getElementById('resetModal').style.display = 'none';
    showToast('数据重置成功！', 'success');
    await loadAllData();
  });

  document.getElementById('openOptions').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  document.getElementById('trendPeriod').addEventListener('change', redrawTrendChart);

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.style.display = 'none';
      }
    });
  });

  function updateThemeSelector() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const themeSelect = document.getElementById('themeSelect');
    if (themeSelect) {
      themeSelect.value = currentTheme;
    }
  }

  async function loadAllData() {
    try {
      await Promise.all([
        loadBookmarkStats(),
        loadWanderStats(),
        loadStorageInfo()
      ]);
      redrawCharts();
    } catch (error) {
      console.error('加载数据失败:', error);
      showToast('加载数据失败', 'error');
    }
  }

  async function loadBookmarkStats() {
    try {
      currentBookmarkStats = await BookmarkStats.analyzeBookmarks();

      if (currentBookmarkStats) {
        document.getElementById('totalBookmarks').textContent = currentBookmarkStats.totalBookmarks;
        document.getElementById('totalCategories').textContent = currentBookmarkStats.categories.length;
        document.getElementById('totalDomains').textContent = Object.keys(currentBookmarkStats.domainStats).length;

        renderTopBookmarks();
        renderFolderTree();
      }
    } catch (error) {
      console.error('加载书签统计失败:', error);
    }
  }

  async function loadWanderStats() {
    try {
      const wanderEntries = await WanderLog.getWanderEntries(100);
      const durationEntries = await WanderLog.getDurationEntries(100);

      currentWanderStats = {
        wanderEntries,
        durationEntries
      };

      document.getElementById('totalWanders').textContent = wanderEntries.length;

      renderRecentWanders();
    } catch (error) {
      console.error('加载漫游统计失败:', error);
    }
  }

  async function loadStorageInfo() {
    try {
      const usage = await DataStorage.getStorageUsage();
      if (usage) {
        const usedPercent = (usage.bytesInUse / usage.quota) * 100;
        const usedBar = document.getElementById('storageUsed');
        usedBar.style.width = `${usedPercent}%`;

        document.getElementById('storageUsedText').textContent = usage.formatted.used;
        document.getElementById('storagePercent').textContent = usage.formatted.percent;

        if (usedPercent > 80) {
          usedBar.style.background = 'linear-gradient(90deg, var(--danger-color), var(--accent-color))';
        } else if (usedPercent > 60) {
          usedBar.style.background = 'linear-gradient(90deg, var(--warning-color), var(--accent-color))';
        }
      }
    } catch (error) {
      console.error('加载存储信息失败:', error);
    }
  }

  function renderTopBookmarks() {
    const container = document.getElementById('topBookmarksList');

    if (!currentBookmarkStats || !currentBookmarkStats.bookmarks.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <p>暂未找到书签</p>
        </div>
      `;
      return;
    }

    const sortedBookmarks = [...currentBookmarkStats.bookmarks].slice(0, 10);

    container.innerHTML = sortedBookmarks.map((bookmark, index) => `
      <div class="data-item">
        <div class="data-item-icon" style="background: ${getCategoryColor(bookmark.category)}20;">
          ${getCategoryIcon(bookmark.category)}
        </div>
        <div class="data-item-content">
          <div class="data-item-title" title="${bookmark.title || bookmark.url}">${bookmark.title || bookmark.domain}</div>
          <div class="data-item-subtitle" title="${bookmark.url}">${bookmark.domain}</div>
        </div>
        <div class="data-item-meta">
          <span class="badge badge-primary">#${index + 1}</span>
        </div>
      </div>
    `).join('');
  }

  function renderRecentWanders() {
    const container = document.getElementById('recentWandersList');

    if (!currentWanderStats || !currentWanderStats.wanderEntries.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🚀</div>
          <p>暂无漫游记录</p>
        </div>
      `;
      return;
    }

    const recentEntries = currentWanderStats.wanderEntries.slice(0, 10);

    container.innerHTML = recentEntries.map(entry => `
      <div class="data-item">
        <div class="data-item-icon" style="background: var(--primary-color)20;">
          🌐
        </div>
        <div class="data-item-content">
          <div class="data-item-title" title="${entry.url}">${entry.domain}</div>
          <div class="data-item-subtitle">${formatTime(entry.timestamp)}</div>
        </div>
        <div class="data-item-meta">
          <span class="badge ${entry.source === 'random' ? 'badge-success' : 'badge-primary'}">
            ${entry.source === 'random' ? '随机' : '手动'}
          </span>
        </div>
      </div>
    `).join('');
  }

  function renderFolderTree() {
    const container = document.getElementById('folderTree');

    if (!currentBookmarkStats || !currentBookmarkStats.bookmarks.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📂</div>
          <p>暂无目录</p>
        </div>
      `;
      return;
    }

    const folderStats = {};
    currentBookmarkStats.bookmarks.forEach(bookmark => {
      if (bookmark.path) {
        const pathParts = bookmark.path.split(' > ');
        if (pathParts.length > 1) {
          const folder = pathParts[pathParts.length - 2];
          folderStats[folder] = (folderStats[folder] || 0) + 1;
        }
      }
    });

    const sortedFolders = Object.entries(folderStats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    if (sortedFolders.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📂</div>
          <p>暂无目录</p>
        </div>
      `;
      return;
    }

    container.innerHTML = sortedFolders.map(([folder, count]) => `
      <div class="folder-item">
        <span class="folder-icon">📁</span>
        <span class="folder-name">${folder}</span>
        <span class="folder-count">${count}</span>
      </div>
    `).join('');
  }

  function redrawCharts() {
    redrawCategoryChart();
    redrawDomainChart();
    redrawTrendChart();
  }

  function redrawCategoryChart() {
    const canvas = document.getElementById('categoryChart');
    if (!canvas) return;

    ChartRenderer.clearChart(canvas);

    if (!currentBookmarkStats || !currentBookmarkStats.categoryStats) {
      return;
    }

    const chartTheme = ThemeEngine.getChartTheme();
    const categoryData = Object.entries(currentBookmarkStats.categoryStats).map(([category, stats]) => ({
      label: category,
      value: stats.count
    })).filter(item => item.value > 0).sort((a, b) => b.value - a.value);

    if (categoryData.length > 0) {
      ChartRenderer.drawPieChart(canvas, categoryData, {
        colors: chartTheme.colors,
        theme: chartTheme,
        showLabels: true,
        showLegend: true,
        holeRadius: 0.4
      });
    }
  }

  function redrawDomainChart() {
    const canvas = document.getElementById('domainChart');
    if (!canvas) return;

    ChartRenderer.clearChart(canvas);

    if (!currentBookmarkStats || !currentBookmarkStats.domainStats) {
      return;
    }

    const chartTheme = ThemeEngine.getChartTheme();
    const domainData = Object.entries(currentBookmarkStats.domainStats)
      .map(([domain, stats]) => ({
        label: domain,
        value: stats.count
      }))
      .filter(item => item.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    if (domainData.length > 0) {
      ChartRenderer.drawBarChart(canvas, domainData, {
        colors: chartTheme.colors,
        theme: chartTheme,
        showGrid: true,
        horizontal: true
      });
    }
  }

  function redrawTrendChart() {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;

    ChartRenderer.clearChart(canvas);

    if (!currentWanderStats || !currentWanderStats.wanderEntries) {
      return;
    }

    const chartTheme = ThemeEngine.getChartTheme();
    const period = parseInt(document.getElementById('trendPeriod').value) || 7;

    const dailyData = {};
    const now = Date.now();
    const startTime = now - (period * 24 * 60 * 60 * 1000);

    for (let i = 0; i < period; i++) {
      const date = new Date(now - (i * 24 * 60 * 60 * 1000));
      const dateKey = date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
      dailyData[dateKey] = 0;
    }

    currentWanderStats.wanderEntries.forEach(entry => {
      if (entry.timestamp >= startTime) {
        const date = new Date(entry.timestamp);
        const dateKey = date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
        if (dailyData[dateKey] !== undefined) {
          dailyData[dateKey]++;
        }
      }
    });

    const sortedKeys = Object.keys(dailyData).reverse();
    const trendData = [{
      name: '漫游次数',
      data: sortedKeys.map(key => ({
        label: key,
        value: dailyData[key]
      }))
    }];

    if (trendData[0].data.length > 0) {
      ChartRenderer.drawLineChart(canvas, trendData, {
        colors: [chartTheme.colors[0]],
        theme: chartTheme,
        showGrid: true,
        showPoints: true,
        fillArea: true
      });
    }
  }

  function getCategoryIcon(category) {
    const icons = {
      '技术开发': '💻',
      '社交媒体': '👥',
      '新闻资讯': '📰',
      '学习教育': '📚',
      '娱乐休闲': '🎮',
      '购物电商': '🛒',
      '工具服务': '🔧',
      '博客论坛': '💬',
      '其他': '📎'
    };
    return icons[category] || '📎';
  }

  function getCategoryColor(category) {
    const colors = {
      '技术开发': '#2196F3',
      '社交媒体': '#E91E63',
      '新闻资讯': '#FF9800',
      '学习教育': '#4CAF50',
      '娱乐休闲': '#9C27B0',
      '购物电商': '#F44336',
      '工具服务': '#00BCD4',
      '博客论坛': '#8BC34A',
      '其他': '#607D8B'
    };
    return colors[category] || '#607D8B';
  }

  function formatTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;

    const date = new Date(timestamp);
    return date.toLocaleDateString('zh-CN');
  }

  function showToast(message, type = 'success') {
    const existingToast = document.querySelector('.toast');
    if (existingToast) {
      existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'fadeIn 0.3s reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
});
