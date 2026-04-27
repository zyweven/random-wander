const CONFIG_KEYS = {
  SETTINGS: 'rw_settings',
  CUSTOM_LISTS: 'rw_custom_lists',
  BLACKLIST: 'rw_blacklist'
};

const DEFAULT_SETTINGS = {
  enabled: true,
  mode: 'mixed',
  selectedFolders: [],
  selectedLists: [],
  useAllBookmarks: true
};

let state = {
  settings: { ...DEFAULT_SETTINGS },
  customLists: {},
  blacklist: [],
  bookmarkFolders: [],
  currentEditingListId: null
};

const elements = {};

function initElements() {
  elements.tabButtons = document.querySelectorAll('.tab-btn');
  elements.tabContents = document.querySelectorAll('.tab-content');
  
  elements.enableWander = document.getElementById('enableWander');
  elements.statusBadge = document.getElementById('statusBadge');
  elements.quickRandomBtn = document.getElementById('quickRandomBtn');
  
  elements.modeCards = document.querySelectorAll('.mode-card');
  
  elements.statBookmarks = document.getElementById('statBookmarks');
  elements.statCustom = document.getElementById('statCustom');
  elements.statBlacklist = document.getElementById('statBlacklist');
  elements.statTotal = document.getElementById('statTotal');
  
  elements.createListBtn = document.getElementById('createListBtn');
  elements.listContainer = document.getElementById('listContainer');
  elements.listsEmpty = document.getElementById('listsEmpty');
  
  elements.useAllBookmarks = document.getElementById('useAllBookmarks');
  elements.refreshBookmarksBtn = document.getElementById('refreshBookmarksBtn');
  elements.bookmarkFolderContainer = document.getElementById('bookmarkFolderContainer');
  elements.folderTree = document.getElementById('folderTree');
  elements.bookmarkPreview = document.getElementById('bookmarkPreview');
  elements.bookmarkPreviewList = document.getElementById('bookmarkPreviewList');
  
  elements.blacklistInput = document.getElementById('blacklistInput');
  elements.addBlacklistBtn = document.getElementById('addBlacklistBtn');
  elements.blacklistContainer = document.getElementById('blacklistContainer');
  elements.blacklistEmpty = document.getElementById('blacklistEmpty');
  elements.clearBlacklistBtn = document.getElementById('clearBlacklistBtn');
  
  elements.modalOverlay = document.getElementById('modalOverlay');
  elements.listModal = document.getElementById('listModal');
  elements.urlModal = document.getElementById('urlModal');
  elements.closeModal = document.getElementById('closeModal');
  elements.cancelModal = document.getElementById('cancelModal');
  elements.confirmModal = document.getElementById('confirmModal');
  elements.closeUrlModal = document.getElementById('closeUrlModal');
  elements.cancelUrlModal = document.getElementById('cancelUrlModal');
  elements.confirmUrlModal = document.getElementById('confirmUrlModal');
  
  elements.listNameInput = document.getElementById('listNameInput');
  elements.listDescInput = document.getElementById('listDescInput');
  elements.urlInput = document.getElementById('urlInput');
  elements.batchUrlInput = document.getElementById('batchUrlInput');
  
  elements.toastContainer = document.getElementById('toastContainer');
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <svg class="toast-icon" viewBox="0 0 24 24" fill="none">
      ${type === 'success' 
        ? '<path d="M22 11.08V12C21.9988 14.1564 21.3005 16.2547 20.0093 17.9818C18.7182 19.709 16.9033 20.9725 14.8354 21.5839C12.7674 22.1953 10.5573 22.1219 8.53447 21.3746C6.51168 20.6273 4.78465 19.2461 3.61096 17.4371C2.43727 15.628 1.87979 13.4881 2.02168 11.3363C2.16356 9.18455 2.99721 7.13631 4.39828 5.49706C5.79935 3.85781 7.69279 2.71537 9.79619 2.24013C11.8996 1.7649 14.1003 1.98232 16.07 2.85999" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<path d="M12 8V12M12 16H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'}
    </svg>
    <span class="toast-message">${message}</span>
  `;
  
  elements.toastContainer.appendChild(toast);
  
  toast.offsetHeight;
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

async function loadSettings() {
  try {
    const [storedSettings, storedLists, storedBlacklist] = await Promise.all([
      chrome.storage.local.get([CONFIG_KEYS.SETTINGS]),
      chrome.storage.local.get([CONFIG_KEYS.CUSTOM_LISTS]),
      chrome.storage.local.get([CONFIG_KEYS.BLACKLIST])
    ]);
    
    state.settings = { ...DEFAULT_SETTINGS, ...storedSettings[CONFIG_KEYS.SETTINGS] };
    state.customLists = storedLists[CONFIG_KEYS.CUSTOM_LISTS] || {};
    state.blacklist = storedBlacklist[CONFIG_KEYS.BLACKLIST] || [];
    
    updateUI();
  } catch (error) {
    console.error('Error loading settings:', error);
    showToast('加载设置失败', 'error');
  }
}

async function saveSettings() {
  try {
    await chrome.storage.local.set({ [CONFIG_KEYS.SETTINGS]: state.settings });
    await chrome.storage.local.set({ [CONFIG_KEYS.CUSTOM_LISTS]: state.customLists });
    await chrome.storage.local.set({ [CONFIG_KEYS.BLACKLIST]: state.blacklist });
    
    try {
      await chrome.runtime.sendMessage({ type: 'refreshCache' });
    } catch (e) {
      console.log('Background not available, skipping cache refresh');
    }
  } catch (error) {
    console.error('Error saving settings:', error);
    showToast('保存设置失败', 'error');
  }
}

function updateUI() {
  updateStatusUI();
  updateModeUI();
  updateStatsUI();
  updateListsUI();
  updateBlacklistUI();
  updateBookmarkUI();
}

function updateStatusUI() {
  elements.enableWander.checked = state.settings.enabled;
  
  const statusDot = elements.statusBadge.querySelector('.status-dot');
  const statusText = elements.statusBadge.querySelector('.status-text');
  
  if (state.settings.enabled) {
    elements.statusBadge.classList.remove('disabled');
    statusText.textContent = '运行中';
  } else {
    elements.statusBadge.classList.add('disabled');
    statusText.textContent = '已暂停';
  }
}

function updateModeUI() {
  elements.modeCards.forEach(card => {
    const mode = card.dataset.mode;
    if (mode === state.settings.mode) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });
}

function updateStatsUI() {
  const bookmarkCount = getBookmarkCount();
  const customCount = Object.values(state.customLists).reduce((sum, list) => sum + (list.enabled ? list.urls.length : 0), 0);
  const blacklistCount = state.blacklist.length;
  
  let totalCount = 0;
  switch (state.settings.mode) {
    case 'bookmarks':
      totalCount = bookmarkCount;
      break;
    case 'custom':
      totalCount = customCount;
      break;
    case 'mixed':
    default:
      totalCount = bookmarkCount + customCount;
      break;
  }
  
  animateValue(elements.statBookmarks, parseInt(elements.statBookmarks.textContent), bookmarkCount);
  animateValue(elements.statCustom, parseInt(elements.statCustom.textContent), customCount);
  animateValue(elements.statBlacklist, parseInt(elements.statBlacklist.textContent), blacklistCount);
  animateValue(elements.statTotal, parseInt(elements.statTotal.textContent), totalCount);
}

function animateValue(element, start, end) {
  const duration = 500;
  const startTime = performance.now();
  
  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + (end - start) * easeProgress);
    element.textContent = current;
    
    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }
  
  requestAnimationFrame(update);
}

function getBookmarkCount() {
  return 0;
}

function updateListsUI() {
  const listIds = Object.keys(state.customLists);
  
  if (listIds.length === 0) {
    elements.listsEmpty.style.display = 'flex';
    return;
  }
  
  elements.listsEmpty.style.display = 'none';
  
  const existingLists = elements.listContainer.querySelectorAll('.list-card');
  existingLists.forEach(el => el.remove());
  
  listIds.forEach(id => {
    const list = state.customLists[id];
    const listCard = createListCard(id, list);
    elements.listContainer.appendChild(listCard);
  });
}

function createListCard(id, list) {
  const card = document.createElement('div');
  card.className = `list-card ${list.enabled ? '' : 'disabled'}`;
  card.dataset.listId = id;
  
  card.innerHTML = `
    <div class="list-header">
      <div class="list-info">
        <h4 class="list-name">${escapeHtml(list.name)}</h4>
        ${list.description ? `<p class="list-desc">${escapeHtml(list.description)}</p>` : ''}
        <span class="list-count">${list.urls.length} 个网址</span>
      </div>
      <div class="list-controls">
        <label class="switch-small">
          <input type="checkbox" class="list-enabled" ${list.enabled ? 'checked' : ''}>
          <span class="slider-small"></span>
        </label>
        <button class="icon-btn list-edit" title="编辑">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M11 4H4C3.46957 4 2.96086 4.21071 2.58579 4.58579C2.21071 4.96086 2 5.46957 2 6V19C2 19.5304 2.21071 20.0391 2.58579 20.4142C2.96086 20.7893 3.46957 21 4 21H17C17.5304 21 18.0391 20.7893 18.4142 20.4142C18.7893 20.0391 19 19.5304 19 19V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M18.5 2.50001C18.8978 2.10219 19.4374 1.87869 20 1.87869C20.5626 1.87869 21.1022 2.10219 21.5 2.50001C21.8978 2.89783 22.1213 3.4374 22.1213 4.00001C22.1213 4.56262 21.8978 5.10219 21.5 5.50001L12 15L9 12L18.5 2.50001Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="icon-btn list-delete" title="删除">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M3 6H5H21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="list-urls" style="display: none;">
      <div class="list-urls-header">
        <button class="btn-secondary add-url-btn">
          <svg class="btn-icon" viewBox="0 0 24 24" fill="none">
            <path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>添加网址</span>
        </button>
      </div>
      <div class="url-items">
        ${list.urls.map(url => `
          <div class="url-item">
            <img class="url-favicon" src="${getFaviconUrl(url)}" alt="" onerror="this.style.display='none'">
            <a href="${url}" target="_blank" class="url-link" title="${escapeHtml(url)}">
              <span class="url-name">${getWebsiteName(url)}</span>
              <span class="url-full">${escapeHtml(url)}</span>
            </a>
            <button class="icon-btn url-remove" data-url="${escapeHtml(url)}">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M6 18L18 6M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  
  return card;
}

function updateBlacklistUI() {
  const emptyState = elements.blacklistEmpty;
  let existingItems = elements.blacklistContainer.querySelectorAll('.blacklist-item');
  
  if (state.blacklist.length === 0) {
    emptyState.style.display = 'flex';
    existingItems.forEach(el => el.remove());
    return;
  }
  
  emptyState.style.display = 'none';
  existingItems.forEach(el => el.remove());
  
  state.blacklist.forEach((pattern, index) => {
    const item = document.createElement('div');
    item.className = 'blacklist-item';
    item.innerHTML = `
      <span class="pattern">${escapeHtml(pattern)}</span>
      <button class="icon-btn remove-pattern" data-index="${index}">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M6 18L18 6M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    `;
    elements.blacklistContainer.appendChild(item);
  });
}

function updateBookmarkUI() {
  elements.useAllBookmarks.checked = state.settings.useAllBookmarks;
  elements.bookmarkFolderContainer.style.display = state.settings.useAllBookmarks ? 'none' : 'block';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getFaviconUrl(url) {
  try {
    const urlObj = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${urlObj.hostname}&sz=32`;
  } catch {
    return '';
  }
}

function getWebsiteName(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function isValidUrl(url) {
  try {
    if (!url) return false;
    if (url.startsWith('chrome://') || 
        url.startsWith('edge://') || 
        url.startsWith('about:') ||
        url.startsWith('javascript:')) {
      return false;
    }
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function openModal(modal) {
  elements.modalOverlay.style.display = 'flex';
  modal.style.display = 'block';
  
  setTimeout(() => {
    elements.modalOverlay.classList.add('show');
    modal.classList.add('show');
  }, 10);
}

function closeModal() {
  elements.modalOverlay.classList.remove('show');
  document.querySelectorAll('.modal').forEach(modal => {
    modal.classList.remove('show');
  });
  
  setTimeout(() => {
    elements.modalOverlay.style.display = 'none';
    document.querySelectorAll('.modal').forEach(modal => {
      modal.style.display = 'none';
    });
    
    elements.listNameInput.value = '';
    elements.listDescInput.value = '';
    elements.urlInput.value = '';
    elements.batchUrlInput.value = '';
    state.currentEditingListId = null;
  }, 300);
}

async function loadBookmarkFolders() {
  elements.folderTree.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <span>加载书签中...</span>
    </div>
  `;
  
  try {
    let response;
    try {
      response = await chrome.runtime.sendMessage({ type: 'getBookmarkFolders' });
    } catch (e) {
      const tree = await chrome.bookmarks.getTree();
      const folders = [];
      
      function extractFolders(items, level = 0) {
        for (const item of items) {
          if (item.children) {
            let hasUrls = false;
            function checkUrls(children) {
              for (const child of children) {
                if (child.url) {
                  hasUrls = true;
                  return;
                }
                if (child.children) {
                  checkUrls(child.children);
                }
              }
            }
            checkUrls(item.children);
            
            if (hasUrls) {
              folders.push({
                id: item.id,
                title: item.title,
                level,
                hasUrls: true
              });
            }
            extractFolders(item.children, level + 1);
          }
        }
      }
      
      extractFolders(tree);
      response = { success: true, data: folders };
    }
    
    if (response.success) {
      state.bookmarkFolders = response.data;
      renderFolderTree();
    } else {
      throw new Error(response.error);
    }
  } catch (error) {
    console.error('Error loading bookmark folders:', error);
    elements.folderTree.innerHTML = `
      <div class="error-state">
        <p>加载书签失败</p>
        <button class="btn-secondary" onclick="loadBookmarkFolders()">重试</button>
      </div>
    `;
  }
}

function renderFolderTree() {
  if (state.bookmarkFolders.length === 0) {
    elements.folderTree.innerHTML = `
      <div class="empty-state">
        <p>未找到包含网址的书签文件夹</p>
      </div>
    `;
    return;
  }
  
  elements.folderTree.innerHTML = state.bookmarkFolders.map(folder => {
    const isSelected = state.settings.selectedFolders.includes(folder.id);
    const indent = folder.level * 20;
    
    return `
      <label class="folder-item" style="padding-left: ${indent}px;">
        <input type="checkbox" class="folder-checkbox" data-id="${folder.id}" ${isSelected ? 'checked' : ''}>
        <span class="folder-icon">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M3 7C3 5.89543 3.89543 5 5 5H9L11 7H19C20.1046 7 21 7.89543 21 9V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <span class="folder-name">${escapeHtml(folder.title)}</span>
      </label>
    `;
  }).join('');
}

function bindEvents() {
  elements.tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      
      elements.tabButtons.forEach(b => b.classList.remove('active'));
      elements.tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`tab-${tab}`).classList.add('active');
      
      if (tab === 'bookmarks' && !state.settings.useAllBookmarks) {
        loadBookmarkFolders();
      }
    });
  });
  
  elements.enableWander.addEventListener('change', async () => {
    state.settings.enabled = elements.enableWander.checked;
    await saveSettings();
    updateStatusUI();
    updateStatsUI();
    showToast(state.settings.enabled ? '随机漫游已启用' : '随机漫游已暂停');
  });
  
  elements.quickRandomBtn.addEventListener('click', async () => {
    try {
      await chrome.runtime.sendMessage({ type: 'openRandom', activeTab: false });
      showToast('已打开随机网站');
    } catch (e) {
      showToast('打开失败，请检查扩展状态', 'error');
    }
  });
  
  elements.modeCards.forEach(card => {
    card.addEventListener('click', async () => {
      const mode = card.dataset.mode;
      state.settings.mode = mode;
      await saveSettings();
      updateModeUI();
      updateStatsUI();
      showToast(`已切换到${getModeLabel(mode)}`);
    });
  });
  
  function getModeLabel(mode) {
    switch (mode) {
      case 'bookmarks': return '仅书签模式';
      case 'custom': return '仅自定义模式';
      case 'mixed':
      default: return '混合模式';
    }
  }
  
  elements.createListBtn.addEventListener('click', () => {
    document.querySelector('#listModal .modal-title').textContent = '新建列表';
    elements.confirmModal.textContent = '创建';
    openModal(elements.listModal);
    elements.listNameInput.focus();
  });
  
  elements.listContainer.addEventListener('click', async (e) => {
    const listCard = e.target.closest('.list-card');
    if (!listCard) return;
    
    const listId = listCard.dataset.listId;
    const list = state.customLists[listId];
    
    if (e.target.closest('.list-enabled')) {
      const checkbox = e.target.closest('.list-enabled');
      list.enabled = checkbox.checked;
      listCard.classList.toggle('disabled', !list.enabled);
      await saveSettings();
      updateStatsUI();
      showToast(`列表已${list.enabled ? '启用' : '禁用'}`);
      return;
    }
    
    if (e.target.closest('.list-delete')) {
      if (confirm(`确定要删除列表「${list.name}」吗？`)) {
        delete state.customLists[listId];
        await saveSettings();
        updateListsUI();
        updateStatsUI();
        showToast('列表已删除');
      }
      return;
    }
    
    if (e.target.closest('.list-edit')) {
      state.currentEditingListId = listId;
      document.querySelector('#listModal .modal-title').textContent = '编辑列表';
      elements.listNameInput.value = list.name;
      elements.listDescInput.value = list.description || '';
      elements.confirmModal.textContent = '保存';
      openModal(elements.listModal);
      return;
    }
    
    if (e.target.closest('.add-url-btn')) {
      state.currentEditingListId = listId;
      openModal(elements.urlModal);
      elements.urlInput.focus();
      return;
    }
    
    if (e.target.closest('.url-remove')) {
      const url = e.target.closest('.url-remove').dataset.url;
      list.urls = list.urls.filter(u => u !== url);
      await saveSettings();
      updateListsUI();
      updateStatsUI();
      showToast('网址已移除');
      return;
    }
    
    const urlsSection = listCard.querySelector('.list-urls');
    const isExpanded = urlsSection.style.display !== 'none';
    document.querySelectorAll('.list-urls').forEach(el => {
      el.style.display = 'none';
    });
    document.querySelectorAll('.list-card').forEach(el => {
      el.classList.remove('expanded');
    });
    
    if (!isExpanded) {
      urlsSection.style.display = 'block';
      listCard.classList.add('expanded');
    }
  });
  
  elements.useAllBookmarks.addEventListener('change', async () => {
    state.settings.useAllBookmarks = elements.useAllBookmarks.checked;
    elements.bookmarkFolderContainer.style.display = state.settings.useAllBookmarks ? 'none' : 'block';
    
    if (!state.settings.useAllBookmarks) {
      loadBookmarkFolders();
    }
    
    await saveSettings();
    updateStatsUI();
    showToast(state.settings.useAllBookmarks ? '已启用全部书签' : '已切换到选择文件夹');
  });
  
  elements.refreshBookmarksBtn.addEventListener('click', () => {
    loadBookmarkFolders();
    showToast('正在刷新书签...');
  });
  
  elements.folderTree.addEventListener('change', async (e) => {
    if (e.target.classList.contains('folder-checkbox')) {
      const folderId = e.target.dataset.id;
      const isChecked = e.target.checked;
      
      if (isChecked) {
        if (!state.settings.selectedFolders.includes(folderId)) {
          state.settings.selectedFolders.push(folderId);
        }
      } else {
        state.settings.selectedFolders = state.settings.selectedFolders.filter(id => id !== folderId);
      }
      
      await saveSettings();
      updateStatsUI();
    }
  });
  
  elements.addBlacklistBtn.addEventListener('click', async () => {
    const input = elements.blacklistInput.value.trim();
    if (!input) {
      showToast('请输入网站域名', 'error');
      return;
    }
    
    if (state.blacklist.includes(input)) {
      showToast('该域名已在黑名单中', 'error');
      return;
    }
    
    state.blacklist.push(input);
    elements.blacklistInput.value = '';
    await saveSettings();
    updateBlacklistUI();
    updateStatsUI();
    showToast('已添加到黑名单');
  });
  
  elements.blacklistInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      elements.addBlacklistBtn.click();
    }
  });
  
  elements.blacklistContainer.addEventListener('click', async (e) => {
    if (e.target.closest('.remove-pattern')) {
      const index = parseInt(e.target.closest('.remove-pattern').dataset.index);
      state.blacklist.splice(index, 1);
      await saveSettings();
      updateBlacklistUI();
      updateStatsUI();
      showToast('已从黑名单移除');
    }
  });
  
  elements.clearBlacklistBtn.addEventListener('click', async () => {
    if (state.blacklist.length === 0) {
      showToast('黑名单为空', 'error');
      return;
    }
    
    if (confirm('确定要清空黑名单吗？')) {
      state.blacklist = [];
      await saveSettings();
      updateBlacklistUI();
      updateStatsUI();
      showToast('黑名单已清空');
    }
  });
  
  elements.closeModal.addEventListener('click', closeModal);
  elements.cancelModal.addEventListener('click', closeModal);
  elements.closeUrlModal.addEventListener('click', closeModal);
  elements.cancelUrlModal.addEventListener('click', closeModal);
  
  elements.modalOverlay.addEventListener('click', (e) => {
    if (e.target === elements.modalOverlay) {
      closeModal();
    }
  });
  
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
  });
  
  elements.confirmModal.addEventListener('click', async () => {
    const name = elements.listNameInput.value.trim();
    if (!name) {
      showToast('请输入列表名称', 'error');
      return;
    }
    
    const description = elements.listDescInput.value.trim();
    
    if (state.currentEditingListId) {
      state.customLists[state.currentEditingListId].name = name;
      state.customLists[state.currentEditingListId].description = description;
      showToast('列表已更新');
    } else {
      const id = generateId();
      state.customLists[id] = {
        name,
        description,
        urls: [],
        enabled: true,
        createdAt: Date.now()
      };
      showToast('列表已创建');
    }
    
    await saveSettings();
    closeModal();
    updateListsUI();
    updateStatsUI();
  });
  
  elements.confirmUrlModal.addEventListener('click', async () => {
    if (!state.currentEditingListId) return;
    
    const singleUrl = elements.urlInput.value.trim();
    const batchText = elements.batchUrlInput.value.trim();
    const urlsToAdd = [];
    
    if (singleUrl && isValidUrl(singleUrl)) {
      urlsToAdd.push(singleUrl);
    }
    
    if (batchText) {
      const lines = batchText.split('\n').map(line => line.trim()).filter(line => line);
      lines.forEach(line => {
        if (isValidUrl(line)) {
          urlsToAdd.push(line);
        }
      });
    }
    
    if (urlsToAdd.length === 0) {
      showToast('请输入有效的网址', 'error');
      return;
    }
    
    const list = state.customLists[state.currentEditingListId];
    let addedCount = 0;
    
    urlsToAdd.forEach(url => {
      if (!list.urls.includes(url)) {
        list.urls.push(url);
        addedCount++;
      }
    });
    
    if (addedCount === 0) {
      showToast('这些网址已存在于列表中', 'error');
      return;
    }
    
    await saveSettings();
    closeModal();
    updateListsUI();
    updateStatsUI();
    showToast(`已添加 ${addedCount} 个网址`);
  });
}

async function init() {
  initElements();
  bindEvents();
  await loadSettings();
}

document.addEventListener('DOMContentLoaded', init);
