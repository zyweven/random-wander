;(() => {
  'use strict';

  const PANEL_ID = 'random-wander-panel';
  const STORAGE_KEY = 'randomWanderPanelSettings';
  const ACTION_HISTORY_KEY = 'randomWanderActionHistory';

  const SKINS = {
    default: {
      name: '默认蓝',
      bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      primary: '#667eea',
      secondary: '#764ba2',
      text: '#ffffff'
    },
    dark: {
      name: '深邃黑',
      bg: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
      primary: '#0f3460',
      secondary: '#16213e',
      text: '#e94560'
    },
    light: {
      name: '清新白',
      bg: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      primary: '#667eea',
      secondary: '#764ba2',
      text: '#333333'
    },
    ocean: {
      name: '海洋蓝',
      bg: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      primary: '#4facfe',
      secondary: '#00f2fe',
      text: '#ffffff'
    },
    sunset: {
      name: '日落橙',
      bg: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      primary: '#fa709a',
      secondary: '#fee140',
      text: '#ffffff'
    }
  };

  const DEFAULT_BUTTONS = [
    { id: 'toggle-wander', name: '随机漫游', icon: '🎲', action: 'toggleWander' },
    { id: 'random-open', name: '手动随机', icon: '🎯', action: 'randomOpen' },
    { id: 'mode-switch', name: '模式切换', icon: '🔄', action: 'switchMode' },
    { id: 'add-blacklist', name: '添加黑名单', icon: '🚫', action: 'addToBlacklist' },
    { id: 'edit-bookmarks', name: '编辑书签', icon: '📚', action: 'openBookmarks' },
    { id: 'settings', name: '设置', icon: '⚙️', action: 'openSettings' }
  ];

  class RandomWanderPanel {
    constructor() {
      this.panel = null;
      this.isDragging = false;
      this.isResizing = false;
      this.isVisible = true;
      this.isExpanded = true;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.resizeStartX = 0;
      this.resizeStartY = 0;
      this.resizeStartWidth = 0;
      this.resizeStartHeight = 0;
      this.settings = {
        position: { x: 20, y: 20 },
        size: { width: 320, height: 'auto' },
        opacity: 1,
        skin: 'default',
        isPinned: false,
        isCollapsed: false,
        buttonOrder: DEFAULT_BUTTONS.map(b => b.id),
        customButtons: [],
        hiddenButtons: [],
        buttonSize: 'normal',
        autoDimOnHover: true,
        hoverOpacity: 0.5
      };
      this.isHovering = false;
      this.currentMode = 'auto';
      this.actionHistory = {};
      this.init();
    }

    async init() {
      await this.loadSettings();
      this.createPanel();
      this.bindEvents();
      this.updatePanelState();
      this.listenForMessages();
    }

    async loadSettings() {
      try {
        const result = await chrome.storage.local.get([STORAGE_KEY, ACTION_HISTORY_KEY]);
        if (result[STORAGE_KEY]) {
          this.settings = { ...this.settings, ...result[STORAGE_KEY] };
        }
        if (result[ACTION_HISTORY_KEY]) {
          this.actionHistory = result[ACTION_HISTORY_KEY];
        }
      } catch (e) {
        console.warn('Failed to load settings:', e);
      }
    }

    async saveSettings() {
      try {
        await chrome.storage.local.set({ [STORAGE_KEY]: this.settings });
      } catch (e) {
        console.warn('Failed to save settings:', e);
      }
    }

    async recordAction(actionId) {
      if (!this.actionHistory[actionId]) {
        this.actionHistory[actionId] = 0;
      }
      this.actionHistory[actionId]++;
      try {
        await chrome.storage.local.set({ [ACTION_HISTORY_KEY]: this.actionHistory });
      } catch (e) {
        console.warn('Failed to save action history:', e);
      }
      this.reorderButtonsByUsage();
    }

    getSortedButtons() {
      const allButtons = [...DEFAULT_BUTTONS, ...this.settings.customButtons];
      const visibleButtons = allButtons.filter(b => 
        !this.settings.hiddenButtons.includes(b.id)
      );
      
      const orderedButtons = [];
      this.settings.buttonOrder.forEach(id => {
        const btn = visibleButtons.find(b => b.id === id);
        if (btn) orderedButtons.push(btn);
      });
      
      visibleButtons.forEach(btn => {
        if (!orderedButtons.find(b => b.id === btn.id)) {
          orderedButtons.push(btn);
        }
      });
      
      return orderedButtons;
    }

    reorderButtonsByUsage() {
      const sortedButtons = this.getSortedButtons().sort((a, b) => {
        const countA = this.actionHistory[a.id] || 0;
        const countB = this.actionHistory[b.id] || 0;
        return countB - countA;
      });
      this.settings.buttonOrder = sortedButtons.map(b => b.id);
      this.renderButtons();
    }

    createPanel() {
      if (document.getElementById(PANEL_ID)) {
        this.panel = document.getElementById(PANEL_ID);
        return;
      }

      this.panel = document.createElement('div');
      this.panel.id = PANEL_ID;
      this.panel.className = 'rw-panel';
      this.panel.innerHTML = this.createPanelHTML();
      document.body.appendChild(this.panel);
      
      this.applySkin();
      this.renderButtons();
    }

    createPanelHTML() {
      return `
        <div class="rw-panel-header">
          <div class="rw-drag-handle">
            <span class="rw-logo">🎲</span>
            <span class="rw-title">随机漫游</span>
          </div>
          <div class="rw-header-controls">
            <button class="rw-btn-minimize" title="最小化">−</button>
            <button class="rw-btn-settings" title="面板设置">⚙</button>
            <button class="rw-btn-close" title="隐藏面板">×</button>
          </div>
        </div>
        
        <div class="rw-panel-content">
          <div class="rw-status-bar">
            <span class="rw-status-label">状态:</span>
            <span class="rw-status-value rw-status-off" id="rw-status">关闭</span>
            <span class="rw-mode-label">模式:</span>
            <span class="rw-mode-value" id="rw-mode">自动</span>
          </div>
          
          <div class="rw-buttons-container" id="rw-buttons"></div>
          
          <div class="rw-resize-handle" id="rw-resize"></div>
        </div>
        
        <div class="rw-info-panel" id="rw-info-panel" style="display: none;">
          <div class="rw-info-header">
            <span class="rw-info-title">网站信息</span>
            <button class="rw-info-close" id="rw-info-close">×</button>
          </div>
          <div class="rw-info-content" id="rw-info-content"></div>
        </div>
        
        <div class="rw-settings-panel" id="rw-settings-panel" style="display: none;">
          <div class="rw-settings-header">
            <span class="rw-settings-title">面板设置</span>
            <button class="rw-settings-close" id="rw-settings-close">×</button>
          </div>
          <div class="rw-settings-content">
            <div class="rw-setting-group">
              <label class="rw-setting-label">透明度</label>
              <input type="range" class="rw-slider" id="rw-opacity-slider" min="30" max="100" value="100">
              <span class="rw-slider-value" id="rw-opacity-value">100%</span>
            </div>
            
            <div class="rw-setting-group">
              <label class="rw-setting-label">皮肤主题</label>
              <div class="rw-skin-options" id="rw-skin-options"></div>
            </div>
            
            <div class="rw-setting-group">
              <label class="rw-setting-label">按钮大小</label>
              <select class="rw-select" id="rw-button-size">
                <option value="small">小</option>
                <option value="normal" selected>中</option>
                <option value="large">大</option>
              </select>
            </div>
            
            <div class="rw-setting-group">
              <label class="rw-setting-label">
                <input type="checkbox" id="rw-hover-dim" checked>
                悬停时自动半透明
              </label>
            </div>
            
            <div class="rw-setting-group">
              <label class="rw-setting-label">
                <input type="checkbox" id="rw-pin-panel">
                固定位置
              </label>
            </div>
            
            <div class="rw-setting-group">
              <label class="rw-setting-label">按钮管理</label>
              <div class="rw-button-manager" id="rw-button-manager"></div>
            </div>
          </div>
        </div>
      `;
    }

    renderButtons() {
      const container = this.panel.querySelector('#rw-buttons');
      if (!container) return;
      
      const buttons = this.getSortedButtons();
      const sizeClass = this.settings.buttonSize === 'small' ? 'rw-btn-small' : 
                         this.settings.buttonSize === 'large' ? 'rw-btn-large' : '';
      
      container.innerHTML = buttons.map(btn => `
        <button class="rw-action-btn ${sizeClass}" data-action="${btn.action}" title="${btn.name}">
          <span class="rw-btn-icon">${btn.icon}</span>
          <span class="rw-btn-text">${btn.name}</span>
        </button>
      `).join('');
    }

    renderSkinOptions() {
      const container = this.panel.querySelector('#rw-skin-options');
      if (!container) return;
      
      container.innerHTML = Object.entries(SKINS).map(([key, skin]) => `
        <div class="rw-skin-option ${this.settings.skin === key ? 'active' : ''}" 
             data-skin="${key}" 
             style="background: ${skin.bg};"
             title="${skin.name}">
        </div>
      `).join('');
    }

    renderButtonManager() {
      const container = this.panel.querySelector('#rw-button-manager');
      if (!container) return;
      
      const allButtons = [...DEFAULT_BUTTONS, ...this.settings.customButtons];
      
      container.innerHTML = allButtons.map(btn => `
        <div class="rw-button-item ${this.settings.hiddenButtons.includes(btn.id) ? 'hidden' : ''}" 
             data-button-id="${btn.id}">
          <span class="rw-btn-drag">⋮⋮</span>
          <span class="rw-btn-icon">${btn.icon}</span>
          <span class="rw-btn-name">${btn.name}</span>
          <button class="rw-btn-toggle">${this.settings.hiddenButtons.includes(btn.id) ? '显示' : '隐藏'}</button>
        </div>
      `).join('');
    }

    applySkin() {
      const skin = SKINS[this.settings.skin] || SKINS.default;
      if (this.panel) {
        this.panel.style.background = skin.bg;
        this.panel.style.setProperty('--rw-primary', skin.primary);
        this.panel.style.setProperty('--rw-secondary', skin.secondary);
        this.panel.style.setProperty('--rw-text', skin.text);
      }
    }

    updatePanelState() {
      if (!this.panel) return;
      
      this.panel.style.left = `${this.settings.position.x}px`;
      this.panel.style.top = `${this.settings.position.y}px`;
      this.panel.style.opacity = this.settings.opacity;
      
      if (this.settings.size.width !== 'auto') {
        this.panel.style.width = `${this.settings.size.width}px`;
      }
      
      this.updateStatus();
      
      const opacitySlider = this.panel.querySelector('#rw-opacity-slider');
      if (opacitySlider) {
        opacitySlider.value = Math.round(this.settings.opacity * 100);
      }
      
      const opacityValue = this.panel.querySelector('#rw-opacity-value');
      if (opacityValue) {
        opacityValue.textContent = `${Math.round(this.settings.opacity * 100)}%`;
      }
      
      const pinCheckbox = this.panel.querySelector('#rw-pin-panel');
      if (pinCheckbox) {
        pinCheckbox.checked = this.settings.isPinned;
      }
      
      const hoverDimCheckbox = this.panel.querySelector('#rw-hover-dim');
      if (hoverDimCheckbox) {
        hoverDimCheckbox.checked = this.settings.autoDimOnHover;
      }
      
      const buttonSizeSelect = this.panel.querySelector('#rw-button-size');
      if (buttonSizeSelect) {
        buttonSizeSelect.value = this.settings.buttonSize;
      }
      
      this.renderSkinOptions();
      this.renderButtonManager();
    }

    async updateStatus() {
      try {
        const result = await chrome.storage.sync.get(['packages']);
        const packages = result.packages || {};
        const isEnabled = Object.values(packages).some(pkg => pkg.enabled);
        
        const statusEl = this.panel.querySelector('#rw-status');
        if (statusEl) {
          statusEl.textContent = isEnabled ? '开启' : '关闭';
          statusEl.className = `rw-status-value ${isEnabled ? 'rw-status-on' : 'rw-status-off'}`;
        }
      } catch (e) {
        console.warn('Failed to update status:', e);
      }
      
      const modeEl = this.panel.querySelector('#rw-mode');
      if (modeEl) {
        modeEl.textContent = this.currentMode === 'auto' ? '自动' : '手动';
      }
    }

    bindEvents() {
      if (!this.panel) return;

      const header = this.panel.querySelector('.rw-panel-header');
      const resizeHandle = this.panel.querySelector('#rw-resize');
      const minimizeBtn = this.panel.querySelector('.rw-btn-minimize');
      const closeBtn = this.panel.querySelector('.rw-btn-close');
      const settingsBtn = this.panel.querySelector('.rw-btn-settings');
      const buttonsContainer = this.panel.querySelector('#rw-buttons');
      
      header.addEventListener('mousedown', (e) => this.startDrag(e));
      resizeHandle.addEventListener('mousedown', (e) => this.startResize(e));
      document.addEventListener('mousemove', (e) => this.onMouseMove(e));
      document.addEventListener('mouseup', (e) => this.onMouseUp(e));
      
      this.panel.addEventListener('mouseenter', () => this.onPanelHover(true));
      this.panel.addEventListener('mouseleave', () => this.onPanelHover(false));
      
      minimizeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleCollapse();
      });
      
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hide();
      });
      
      settingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleSettingsPanel();
      });
      
      buttonsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.rw-action-btn');
        if (btn) {
          const action = btn.dataset.action;
          this.executeAction(action);
        }
      });
      
      this.bindSettingsEvents();
      
      document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'r') {
          e.preventDefault();
          this.toggle();
        }
      });
      
      this.panel.addEventListener('transitionend', () => {
        this.savePanelPosition();
      });
    }

    bindSettingsEvents() {
      const opacitySlider = this.panel.querySelector('#rw-opacity-slider');
      const pinCheckbox = this.panel.querySelector('#rw-pin-panel');
      const hoverDimCheckbox = this.panel.querySelector('#rw-hover-dim');
      const buttonSizeSelect = this.panel.querySelector('#rw-button-size');
      const settingsClose = this.panel.querySelector('#rw-settings-close');
      const infoClose = this.panel.querySelector('#rw-info-close');
      const skinOptions = this.panel.querySelector('#rw-skin-options');
      const buttonManager = this.panel.querySelector('#rw-button-manager');
      
      opacitySlider.addEventListener('input', (e) => {
        this.settings.opacity = e.target.value / 100;
        this.panel.style.opacity = this.settings.opacity;
        const valueEl = this.panel.querySelector('#rw-opacity-value');
        if (valueEl) {
          valueEl.textContent = `${e.target.value}%`;
        }
        this.saveSettings();
      });
      
      pinCheckbox.addEventListener('change', (e) => {
        this.settings.isPinned = e.target.checked;
        this.saveSettings();
      });
      
      hoverDimCheckbox.addEventListener('change', (e) => {
        this.settings.autoDimOnHover = e.target.checked;
        this.saveSettings();
      });
      
      buttonSizeSelect.addEventListener('change', (e) => {
        this.settings.buttonSize = e.target.value;
        this.renderButtons();
        this.saveSettings();
      });
      
      settingsClose.addEventListener('click', () => {
        this.toggleSettingsPanel();
      });
      
      infoClose.addEventListener('click', () => {
        this.hideInfoPanel();
      });
      
      skinOptions.addEventListener('click', (e) => {
        const skinOption = e.target.closest('.rw-skin-option');
        if (skinOption) {
          this.settings.skin = skinOption.dataset.skin;
          this.applySkin();
          this.renderSkinOptions();
          this.saveSettings();
        }
      });
      
      buttonManager.addEventListener('click', (e) => {
        const toggleBtn = e.target.closest('.rw-btn-toggle');
        if (toggleBtn) {
          const item = toggleBtn.closest('.rw-button-item');
          const buttonId = item.dataset.buttonId;
          
          if (this.settings.hiddenButtons.includes(buttonId)) {
            this.settings.hiddenButtons = this.settings.hiddenButtons.filter(id => id !== buttonId);
            item.classList.remove('hidden');
            toggleBtn.textContent = '隐藏';
          } else {
            this.settings.hiddenButtons.push(buttonId);
            item.classList.add('hidden');
            toggleBtn.textContent = '显示';
          }
          this.renderButtons();
          this.saveSettings();
        }
      });
    }

    startDrag(e) {
      if (this.settings.isPinned) return;
      if (e.target.closest('.rw-header-controls')) return;
      
      this.isDragging = true;
      this.dragStartX = e.clientX - this.panel.offsetLeft;
      this.dragStartY = e.clientY - this.panel.offsetTop;
      this.panel.style.transition = 'none';
    }

    startResize(e) {
      e.preventDefault();
      e.stopPropagation();
      this.isResizing = true;
      this.resizeStartX = e.clientX;
      this.resizeStartY = e.clientY;
      this.resizeStartWidth = this.panel.offsetWidth;
      this.resizeStartHeight = this.panel.offsetHeight;
      this.panel.style.transition = 'none';
    }

    onMouseMove(e) {
      if (this.isDragging) {
        const x = e.clientX - this.dragStartX;
        const y = e.clientY - this.dragStartY;
        
        x = Math.max(0, Math.min(window.innerWidth - this.panel.offsetWidth, x));
        y = Math.max(0, Math.min(window.innerHeight - this.panel.offsetHeight, y));
        
        this.panel.style.left = `${x}px`;
        this.panel.style.top = `${y}px`;
        this.settings.position = { x, y };
      }
      
      if (this.isResizing) {
        const deltaX = e.clientX - this.resizeStartX;
        const newWidth = Math.max(200, this.resizeStartWidth + deltaX);
        
        this.panel.style.width = `${newWidth}px`;
        this.settings.size.width = newWidth;
      }
    }

    onMouseUp() {
      if (this.isDragging || this.isResizing) {
        this.isDragging = false;
        this.isResizing = false;
        this.panel.style.transition = 'all 0.3s ease';
        this.saveSettings();
      }
    }

    onPanelHover(isHovering) {
      if (!this.settings.autoDimOnHover) return;
      
      this.isHovering = isHovering;
      
      if (!isHovering) {
        this.panel.style.opacity = this.settings.opacity * this.settings.hoverOpacity;
      } else {
        this.panel.style.opacity = this.settings.opacity;
      }
    }

    savePanelPosition() {
      if (!this.isDragging && !this.isResizing) {
        this.saveSettings();
      }
    }

    toggleCollapse() {
      this.isExpanded = !this.isExpanded;
      const content = this.panel.querySelector('.rw-panel-content');
      const minimizeBtn = this.panel.querySelector('.rw-btn-minimize');
      
      if (this.isExpanded) {
        content.style.display = 'block';
        minimizeBtn.textContent = '−';
        minimizeBtn.title = '最小化';
      } else {
        content.style.display = 'none';
        minimizeBtn.textContent = '+';
        minimizeBtn.title = '展开';
      }
    }

    toggle() {
      if (this.isVisible) {
        this.hide();
      } else {
        this.show();
      }
    }

    show() {
      this.isVisible = true;
      this.panel.style.display = 'block';
      this.panel.style.animation = 'rwSlideIn 0.3s ease';
    }

    hide() {
      this.isVisible = false;
      this.panel.style.animation = 'rwSlideOut 0.3s ease';
      setTimeout(() => {
        if (!this.isVisible) {
          this.panel.style.display = 'none';
        }
      }, 300);
    }

    toggleSettingsPanel() {
      const settingsPanel = this.panel.querySelector('#rw-settings-panel');
      const isVisible = settingsPanel.style.display !== 'none';
      settingsPanel.style.display = isVisible ? 'none' : 'block';
    }

    showInfoPanel(info) {
      const infoPanel = this.panel.querySelector('#rw-info-panel');
      const infoContent = this.panel.querySelector('#rw-info-content');
      
      infoContent.innerHTML = `
        <div class="rw-info-item">
          <span class="rw-info-label">网址:</span>
          <span class="rw-info-value">${info.url || '-'}</span>
        </div>
        <div class="rw-info-item">
          <span class="rw-info-label">访问次数:</span>
          <span class="rw-info-value">${info.visitCount || 0} 次</span>
        </div>
        <div class="rw-info-item">
          <span class="rw-info-label">所属分类:</span>
          <span class="rw-info-value">${info.category || '未分类'}</span>
        </div>
        <div class="rw-info-item">
          <span class="rw-info-label">黑名单状态:</span>
          <span class="rw-info-value ${info.isBlacklisted ? '🚫 已加入' : '✓ 正常'}</span>
        </div>
        <div class="rw-info-actions">
          <button class="rw-info-btn" id="rw-add-blacklist">添加到黑名单</button>
          <button class="rw-info-btn" id="rw-add-custom">添加到自定义列表</button>
        </div>
      `;
      
      const addBlacklistBtn = this.panel.querySelector('#rw-add-blacklist');
      const addCustomBtn = this.panel.querySelector('#rw-add-custom');
      
      addBlacklistBtn.addEventListener('click', () => {
        this.addToBlacklist(info.url);
      });
      
      addCustomBtn.addEventListener('click', () => {
        this.addToCustomList(info.url);
      });
      
      infoPanel.style.display = 'block';
    }

    hideInfoPanel() {
      const infoPanel = this.panel.querySelector('#rw-info-panel');
      infoPanel.style.display = 'none';
    }

    async executeAction(action) {
      this.recordAction(action);
      
      switch (action) {
        case 'toggleWander':
          await this.toggleWander();
          break;
        case 'randomOpen':
          await this.randomOpen();
          break;
        case 'switchMode':
          this.switchMode();
          break;
        case 'addToBlacklist':
          await this.addCurrentToBlacklist();
          break;
        case 'openBookmarks':
          await this.openBookmarks();
          break;
        case 'openSettings':
          this.toggleSettingsPanel();
          break;
      }
    }

    async toggleWander() {
      try {
        const result = await chrome.storage.sync.get(['packages']);
        const packages = result.packages || {};
        const isCurrentlyEnabled = Object.values(packages).some(pkg => pkg.enabled);
        
        Object.keys(packages).forEach(key => {
          packages[key].enabled = !isCurrentlyEnabled;
        });
        
        await chrome.storage.sync.set({ packages });
        await this.updateStatus();
        
        chrome.runtime.sendMessage({ type: 'updateCache' });
      } catch (e) {
        console.error('Failed to toggle wander:', e);
      }
    }

    async randomOpen() {
      try {
        const response = await chrome.runtime.sendMessage({ type: 'getRandomUrl' });
        
        if (response && response.url) {
          await chrome.tabs.create({ url: response.url });
          
          this.showInfoPanel({
            url: response.url,
            visitCount: response.visitCount || 0,
            category: response.category || '未分类',
            isBlacklisted: response.isBlacklisted || false
          });
        } else {
          alert('没有可用的网址，请先在设置中添加网址');
        }
      } catch (e) {
        console.error('Failed to open random URL:', e);
        alert('打开随机网址失败');
      }
    }

    switchMode() {
      this.currentMode = this.currentMode === 'auto' ? 'manual' : 'auto';
      this.updateStatus();
    }

    async addCurrentToBlacklist() {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && tab.url) {
          await this.addToBlacklist(tab.url);
        }
      } catch (e) {
        console.error('Failed to add to blacklist:', e);
      }
    }

    async addToBlacklist(url) {
      try {
        const result = await chrome.storage.sync.get(['blacklist']);
        const blacklist = result.blacklist || [];
        
        if (!blacklist.includes(url)) {
          blacklist.push(url);
          await chrome.storage.sync.set({ blacklist });
          alert('已将网址添加到黑名单');
        } else {
          alert('该网址已在黑名单中');
        }
      } catch (e) {
        console.error('Failed to add to blacklist:', e);
      }
    }

    async addToCustomList(url) {
      try {
        const result = await chrome.storage.sync.get(['packages']);
        const packages = result.packages || {};
        
        const packageNames = Object.keys(packages);
        let selectedPackage;
        
        if (packageNames.length === 0) {
          packages['默认分类'] = { urls: [], enabled: true };
          selectedPackage = '默认分类';
        } else {
          selectedPackage = packageNames[0];
        }
        
        if (!packages[selectedPackage].urls.includes(url)) {
          packages[selectedPackage].urls.push(url);
          await chrome.storage.sync.set({ packages });
          alert(`已将网址添加到 "${selectedPackage}"`);
          
          chrome.runtime.sendMessage({ type: 'updateCache' });
        } else {
          alert('该网址已存在于列表中');
        }
      } catch (e) {
        console.error('Failed to add to custom list:', e);
      }
    }

    async openBookmarks() {
      try {
        await chrome.runtime.openOptionsPage();
      } catch (e) {
        console.error('Failed to open options:', e);
      }
    }

    listenForMessages() {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'togglePanel') {
          this.toggle();
          sendResponse({ success: true });
        }
        return true;
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      new RandomWanderPanel();
    });
  } else {
    new RandomWanderPanel();
  }
})();
