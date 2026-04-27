document.addEventListener('DOMContentLoaded', async () => {
  const enableToggle = document.getElementById('enableToggle');
  const statusIndicator = document.getElementById('statusIndicator');
  const statusText = statusIndicator.querySelector('.status-text');
  const modeButtons = document.querySelectorAll('.mode-btn');
  const randomNewTab = document.getElementById('randomNewTab');
  const randomCurrentTab = document.getElementById('randomCurrentTab');
  const openSettings = document.getElementById('openSettings');
  const refreshCache = document.getElementById('refreshCache');
  const totalUrlsEl = document.getElementById('totalUrls');
  const remainingUrlsEl = document.getElementById('remainingUrls');

  async function sendMessage(message) {
    try {
      return await chrome.runtime.sendMessage(message);
    } catch (error) {
      console.error('Message error:', error);
      return { success: false, error: error.message };
    }
  }

  function updateUIEnabledState(enabled) {
    enableToggle.checked = enabled;
    
    if (enabled) {
      statusIndicator.classList.remove('disabled');
      statusText.textContent = '运行中';
      randomNewTab.disabled = false;
      randomCurrentTab.disabled = false;
    } else {
      statusIndicator.classList.add('disabled');
      statusText.textContent = '已暂停';
      randomNewTab.disabled = true;
      randomCurrentTab.disabled = true;
    }
  }

  function updateModeUI(mode) {
    modeButtons.forEach(btn => {
      const btnMode = btn.dataset.mode;
      if (btnMode === mode) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  async function loadSettings() {
    const settingsResponse = await sendMessage({ type: 'getSettings' });
    if (settingsResponse.success) {
      const settings = settingsResponse.data;
      updateUIEnabledState(settings.enabled);
      updateModeUI(settings.mode);
    }

    const cacheResponse = await sendMessage({ type: 'getCacheInfo' });
    if (cacheResponse.success) {
      const cacheInfo = cacheResponse.data;
      totalUrlsEl.textContent = cacheInfo.total;
      remainingUrlsEl.textContent = cacheInfo.remaining;
    }
  }

  enableToggle.addEventListener('change', async () => {
    const response = await sendMessage({ type: 'toggleEnabled' });
    if (response.success) {
      updateUIEnabledState(response.enabled);
    }
  });

  modeButtons.forEach(btn => {
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.mode;
      
      modeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      await sendMessage({ 
        type: 'updateSettings', 
        data: { mode } 
      });
      
      btn.classList.add('pulse');
      setTimeout(() => btn.classList.remove('pulse'), 300);
      
      const cacheResponse = await sendMessage({ type: 'getCacheInfo' });
      if (cacheResponse.success) {
        totalUrlsEl.textContent = cacheResponse.data.total;
        remainingUrlsEl.textContent = cacheResponse.data.remaining;
      }
    });
  });

  randomNewTab.addEventListener('click', async () => {
    const btn = randomNewTab;
    const originalContent = btn.innerHTML;
    
    btn.classList.add('loading');
    btn.innerHTML = `
      <svg class="action-icon spinning" viewBox="0 0 24 24" fill="none">
        <path d="M12 2V6M12 18V22M4.93 4.93L7.76 7.76M16.24 16.24L19.07 19.07M2 12H6M18 12H22M4.93 19.07L7.76 16.24M16.24 7.76L19.07 4.93" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>打开中...</span>
    `;
    
    const response = await sendMessage({ 
      type: 'openRandom', 
      activeTab: false 
    });
    
    setTimeout(() => {
      btn.classList.remove('loading');
      btn.innerHTML = originalContent;
      
      if (response.success) {
        btn.classList.add('success');
        setTimeout(() => btn.classList.remove('success'), 500);
        window.close();
      } else {
        btn.classList.add('error');
        setTimeout(() => btn.classList.remove('error'), 500);
      }
    }, 200);
  });

  randomCurrentTab.addEventListener('click', async () => {
    const btn = randomCurrentTab;
    const originalContent = btn.innerHTML;
    
    btn.classList.add('loading');
    btn.innerHTML = `
      <svg class="action-icon spinning" viewBox="0 0 24 24" fill="none">
        <path d="M12 2V6M12 18V22M4.93 4.93L7.76 7.76M16.24 16.24L19.07 19.07M2 12H6M18 12H22M4.93 19.07L7.76 16.24M16.24 7.76L19.07 4.93" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>跳转中...</span>
    `;
    
    const response = await sendMessage({ 
      type: 'openRandom', 
      activeTab: true 
    });
    
    setTimeout(() => {
      btn.classList.remove('loading');
      btn.innerHTML = originalContent;
      
      if (response.success) {
        btn.classList.add('success');
        setTimeout(() => btn.classList.remove('success'), 500);
        window.close();
      } else {
        btn.classList.add('error');
        setTimeout(() => btn.classList.remove('error'), 500);
      }
    }, 200);
  });

  openSettings.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
    window.close();
  });

  refreshCache.addEventListener('click', async () => {
    const btn = refreshCache;
    const icon = btn.querySelector('.footer-icon');
    
    icon.classList.add('spinning');
    
    const response = await sendMessage({ type: 'refreshCache' });
    
    setTimeout(() => {
      icon.classList.remove('spinning');
      
      if (response.success) {
        totalUrlsEl.textContent = response.count;
        remainingUrlsEl.textContent = response.count;
        
        btn.classList.add('success');
        setTimeout(() => btn.classList.remove('success'), 500);
      }
    }, 300);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.close();
    }
    if (e.key === 'Enter' && e.target === document.body) {
      randomNewTab.click();
    }
    if (e.key === 'n' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      randomNewTab.click();
    }
    if (e.key === 'r' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      refreshCache.click();
    }
  });

  loadSettings();
});
