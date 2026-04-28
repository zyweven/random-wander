document.addEventListener('DOMContentLoaded', async () => {
  const enableWander = document.getElementById('enableWander');
  const statusDesc = document.getElementById('statusDesc');
  const packageCount = document.getElementById('packageCount');
  const urlCount = document.getElementById('urlCount');
  const wanderCount = document.getElementById('wanderCount');
  const themeToggle = document.getElementById('themeToggle');
  const openDashboard = document.getElementById('openDashboard');
  const openOptions = document.getElementById('openOptions');
  const randomNow = document.getElementById('randomNow');
  const recentSection = document.getElementById('recentSection');
  const recentList = document.getElementById('recentList');

  let currentTheme = 'light';

  await ThemeEngine.loadTheme();
  updateThemeUI();

  ThemeEngine.subscribe((theme, themeName) => {
    currentTheme = themeName;
    updateThemeUI();
  });

  await loadStats();
  await loadRecentWanders();

  enableWander.addEventListener('change', async (e) => {
    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    Object.keys(packages).forEach(key => {
      packages[key].enabled = e.target.checked;
    });
    await chrome.storage.sync.set({ packages });

    updateStatus(e.target.checked);

    chrome.runtime.sendMessage({ type: 'updateCache' });
  });

  themeToggle.addEventListener('click', async () => {
    const themes = ['light', 'dark', 'minimal', 'gradient'];
    const currentIndex = themes.indexOf(currentTheme);
    const nextIndex = (currentIndex + 1) % themes.length;
    await ThemeEngine.setTheme(themes[nextIndex]);
  });

  openDashboard.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') });
    window.close();
  });

  openOptions.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
    window.close();
  });

  randomNow.addEventListener('click', async () => {
    try {
      const { packages = {} } = await chrome.storage.sync.get(['packages']);
      const enabledUrls = Object.values(packages)
        .filter(pkg => pkg.enabled)
        .flatMap(pkg => pkg.urls);

      if (enabledUrls.length === 0) {
        showToast('没有可用的URL，请先启用至少一个包', 'error');
        return;
      }

      const randomUrl = enabledUrls[Math.floor(Math.random() * enabledUrls.length)];
      chrome.tabs.create({ url: randomUrl });
      window.close();
    } catch (error) {
      console.error('随机漫游失败:', error);
      showToast('漫游失败，请重试', 'error');
    }
  });

  function updateThemeUI() {
    currentTheme = document.documentElement.getAttribute('data-theme') || 'light';

    const themeIcons = {
      light: '🌙',
      dark: '☀️',
      minimal: '🎨',
      gradient: '🌈'
    };

    themeToggle.textContent = themeIcons[currentTheme] || '🎨';
    themeToggle.title = `当前主题: ${getThemeName(currentTheme)}`;
  }

  function getThemeName(theme) {
    const names = {
      light: '明亮模式',
      dark: '暗黑模式',
      minimal: '极简模式',
      gradient: '渐变模式'
    };
    return names[theme] || '未知';
  }

  async function loadStats() {
    try {
      const { packages = {} } = await chrome.storage.sync.get(['packages']);

      const totalPackages = Object.keys(packages).length;
      const totalUrls = Object.values(packages).reduce((sum, pkg) => sum + pkg.urls.length, 0);
      const isEnabled = Object.values(packages).some(pkg => pkg.enabled);

      packageCount.textContent = totalPackages;
      urlCount.textContent = totalUrls;
      enableWander.checked = isEnabled;
      updateStatus(isEnabled);

      try {
        const { wanderEntries = [] } = await chrome.storage.local.get(['wanderEntries']);
        wanderCount.textContent = wanderEntries.length;
      } catch {
        wanderCount.textContent = '0';
      }
    } catch (error) {
      console.error('加载统计数据失败:', error);
      packageCount.textContent = '0';
      urlCount.textContent = '0';
      wanderCount.textContent = '0';
    }
  }

  function updateStatus(enabled) {
    if (enabled) {
      statusDesc.textContent = '已启用';
      statusDesc.className = 'control-desc enabled';
    } else {
      statusDesc.textContent = '未启用';
      statusDesc.className = 'control-desc disabled';
    }
  }

  async function loadRecentWanders() {
    try {
      const entries = await WanderLog.getWanderEntries(5);

      if (entries.length === 0) {
        return;
      }

      recentSection.style.display = 'block';
      recentList.innerHTML = entries.map(entry => `
        <div class="recent-item" data-url="${entry.url}">
          <span class="recent-icon">🌐</span>
          <div class="recent-info">
            <div class="recent-domain">${entry.domain}</div>
            <div class="recent-time">${formatTime(entry.timestamp)}</div>
          </div>
          <span class="recent-badge">${entry.source === 'random' ? '随机' : '手动'}</span>
        </div>
      `).join('');

      recentList.querySelectorAll('.recent-item').forEach(item => {
        item.addEventListener('click', () => {
          const url = item.dataset.url;
          chrome.tabs.create({ url });
          window.close();
        });
      });
    } catch (error) {
      console.error('加载最近漫游记录失败:', error);
    }
  }

  function formatTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;

    const date = new Date(timestamp);
    return `${date.getMonth() + 1}/${date.getDate()}`;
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
      toast.style.animation = 'fadeOut 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  }

  const style = document.createElement('style');
  style.textContent = `
    .toast {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      padding: 12px 24px;
      background: var(--text-primary);
      color: var(--text-inverse);
      border-radius: 8px;
      font-size: 14px;
      z-index: 2000;
      animation: fadeIn 0.2s ease;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      text-align: center;
      max-width: 280px;
    }
    .toast.success {
      background: var(--success-color);
    }
    .toast.error {
      background: var(--danger-color);
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); }
      to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }
    @keyframes fadeOut {
      from { opacity: 1; }
      to { opacity: 0; }
    }
  `;
  document.head.appendChild(style);
});
