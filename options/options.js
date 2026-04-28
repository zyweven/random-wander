document.addEventListener('DOMContentLoaded', async () => {
  const newPackageName = document.getElementById('newPackageName');
  const createPackage = document.getElementById('createPackage');
  const newUrl = document.getElementById('newUrl');
  const packageSelect = document.getElementById('packageSelect');
  const addUrl = document.getElementById('addUrl');
  const packageList = document.getElementById('packageList');
  const importBookmarks = document.getElementById('importBookmarks');
  const bookmarkFolder = document.getElementById('bookmarkFolder');
  const importPackageSelect = document.getElementById('importPackageSelect');
  const newImportPackageName = document.getElementById('newImportPackageName');
  const importControls = document.getElementById('importControls');
  const newPackageGroup = document.getElementById('newPackageGroup');
  const executeImport = document.getElementById('executeImport');
  const cancelImport = document.getElementById('cancelImport');

  const navItems = document.querySelectorAll('.nav-item');
  const contentSections = document.querySelectorAll('.content-section');

  const themeSelect = document.getElementById('themeSelect');
  const themeSelectSetting = document.getElementById('themeSelectSetting');
  const previewCards = document.querySelectorAll('.preview-card');

  const enableWander = document.getElementById('enableWander');
  const enableLogging = document.getElementById('enableLogging');
  const autoRefresh = document.getElementById('autoRefresh');

  const openDashboard = document.getElementById('openDashboard');
  const exportData = document.getElementById('exportData');
  const importData = document.getElementById('importData');
  const resetData = document.getElementById('resetData');
  const fileInput = document.getElementById('fileInput');

  const confirmModal = document.getElementById('confirmModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalMessage = document.getElementById('modalMessage');
  const closeModal = document.getElementById('closeModal');
  const modalCancel = document.getElementById('modalCancel');
  const modalConfirm = document.getElementById('modalConfirm');

  let pendingAction = null;

  await ThemeEngine.loadTheme();
  updateThemeUI();

  ThemeEngine.subscribe((theme, themeName) => {
    updateThemeUI();
  });

  await loadPackages();
  await loadSettings();
  await loadStorageInfo();

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const section = item.dataset.section;

      navItems.forEach(nav => nav.classList.remove('active'));
      contentSections.forEach(sec => sec.classList.remove('active'));

      item.classList.add('active');
      document.getElementById(`${section}-section`).classList.add('active');
    });
  });

  themeSelect.addEventListener('change', async (e) => {
    await ThemeEngine.setTheme(e.target.value);
  });

  themeSelectSetting.addEventListener('change', async (e) => {
    await ThemeEngine.setTheme(e.target.value);
  });

  previewCards.forEach(card => {
    card.addEventListener('click', async () => {
      const theme = card.dataset.theme;
      await ThemeEngine.setTheme(theme);
    });
  });

  enableWander.addEventListener('change', async (e) => {
    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    Object.keys(packages).forEach(key => {
      packages[key].enabled = e.target.checked;
    });
    await chrome.storage.sync.set({ packages });

    chrome.runtime.sendMessage({ type: 'updateCache' });
  });

  enableLogging.addEventListener('change', async (e) => {
    await DataStorage.saveSettings({ enableLogging: e.target.checked });
  });

  autoRefresh.addEventListener('change', async (e) => {
    await DataStorage.saveSettings({ autoRefresh: e.target.checked });
  });

  openDashboard.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') });
  });

  exportData.addEventListener('click', async () => {
    const allData = await DataStorage.exportAllData();
    const timestamp = new Date().toISOString().slice(0, 10);
    const filename = `random-wander-settings-${timestamp}.json`;
    DataStorage.downloadData(allData, filename);
    showToast('数据导出成功！', 'success');
  });

  importData.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const content = await DataStorage.readFileAsText(file);
      const success = await DataStorage.importData(content);

      if (success) {
        showToast('数据导入成功！', 'success');
        await loadPackages();
        await loadSettings();
        await loadStorageInfo();
        await ThemeEngine.loadTheme();
      } else {
        showToast('数据导入失败', 'error');
      }
    } catch (error) {
      console.error('导入数据失败:', error);
      showToast('数据导入失败', 'error');
    }

    fileInput.value = '';
  });

  resetData.addEventListener('click', () => {
    showConfirmModal(
      '确认重置',
      '确定要重置所有数据吗？此操作将清除所有统计数据和日志记录，但不会删除您的URL包设置。',
      async () => {
        await DataStorage.resetStatistics();
        await loadStorageInfo();
        showToast('数据已重置！', 'success');
      }
    );
  });

  closeModal.addEventListener('click', () => {
    confirmModal.style.display = 'none';
    pendingAction = null;
  });

  modalCancel.addEventListener('click', () => {
    confirmModal.style.display = 'none';
    pendingAction = null;
  });

  modalConfirm.addEventListener('click', async () => {
    if (pendingAction) {
      await pendingAction();
    }
    confirmModal.style.display = 'none';
    pendingAction = null;
  });

  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) {
      confirmModal.style.display = 'none';
      pendingAction = null;
    }
  });

  createPackage.addEventListener('click', async () => {
    const name = newPackageName.value.trim();
    if (!name) return;

    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    if (packages[name]) {
      showToast('包名已存在', 'error');
      return;
    }

    packages[name] = { urls: [], enabled: true };
    await chrome.storage.sync.set({ packages });
    newPackageName.value = '';
    loadPackages();
    showToast('包创建成功！', 'success');
  });

  addUrl.addEventListener('click', async () => {
    const url = newUrl.value.trim();
    const packageName = packageSelect.value;
    if (!url || !packageName) return;

    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    if (!packages[packageName].urls.includes(url)) {
      packages[packageName].urls.push(url);
      await chrome.storage.sync.set({ packages });
      newUrl.value = '';
      loadPackages();
      showToast('URL添加成功！', 'success');
    } else {
      showToast('URL已存在', 'error');
    }
  });

  packageList.addEventListener('click', async (e) => {
    const { packages = {} } = await chrome.storage.sync.get(['packages']);

    if (e.target.matches('input[type="checkbox"]')) {
      const packageName = e.target.dataset.package;
      const isEnabled = e.target.checked;
      packages[packageName].enabled = isEnabled;

      const packageItem = e.target.closest('.package-item');
      if (packageItem) {
        packageItem.setAttribute('data-enabled', isEnabled);
      }

      await chrome.storage.sync.set({ packages });
      updateEnableWanderState(packages);
      return;
    }

    if (e.target.matches('.delete-package')) {
      const packageName = e.target.dataset.package;
      showConfirmModal(
        '确认删除',
        `确定要删除包 "${packageName}" 吗？此操作不可撤销。`,
        async () => {
          delete packages[packageName];
          await chrome.storage.sync.set({ packages });
          loadPackages();
          showToast('包已删除', 'success');
        }
      );
      return;
    }

    if (e.target.matches('.delete')) {
      const { package: packageName, url } = e.target.dataset;
      packages[packageName].urls = packages[packageName].urls.filter(u => u !== url);
      await chrome.storage.sync.set({ packages });

      const urlList = e.target.closest('.url-list');
      if (urlList) {
        urlList.innerHTML = packages[packageName].urls.map(url => `
          <li class="url-item">
            <img class="url-favicon" src="${getFaviconUrl(url)}" alt="" 
                 onerror="this.style.display='none'">
            <div class="url-content">
              <a href="${url}" 
                 title="${url}"
                 target="_blank" 
                 rel="noopener noreferrer" 
                 class="url-link">
                <div class="url-text">
                  <div class="url-site-name">${getWebsiteName(url)}</div>
                  <div class="url-full">${url}</div>
                </div>
              </a>
            </div>
            <button class="btn btn-danger delete" data-package="${packageName}" data-url="${url}">删除</button>
          </li>
        `).join('');
      }
      showToast('URL已删除', 'success');
      return;
    }

    if (e.target.matches('.edit-package-name')) {
      e.stopPropagation();
      const titleContainer = e.target.closest('.package-title');
      const titleSpan = titleContainer.querySelector('span');
      const titleInput = titleContainer.querySelector('input');

      titleContainer.classList.add('editing');
      titleInput.value = titleSpan.textContent;
      titleInput.style.display = 'block';
      titleInput.focus();

      titleInput.addEventListener('blur', async function onBlur() {
        const newName = titleInput.value.trim();
        const oldName = titleSpan.textContent;

        if (newName && newName !== oldName) {
          const { packages = {} } = await chrome.storage.sync.get(['packages']);

          if (packages[newName]) {
            showToast('包名已存在', 'error');
            titleInput.value = oldName;
          } else {
            packages[newName] = {
              ...packages[oldName],
              urls: [...packages[oldName].urls]
            };
            delete packages[oldName];

            await chrome.storage.sync.set({ packages });
            loadPackages();
            showToast('包名已更新', 'success');
          }
        }

        titleContainer.classList.remove('editing');
        titleInput.style.display = 'none';
        titleInput.removeEventListener('blur', onBlur);
      }, { once: true });

      titleInput.addEventListener('keydown', function onKeydown(e) {
        if (e.key === 'Enter') {
          titleInput.blur();
        } else if (e.key === 'Escape') {
          titleInput.value = titleSpan.textContent;
          titleInput.blur();
        }
      }, { once: true });

      return;
    }

    const packageInfo = e.target.closest('.package-info');
    if (packageInfo) {
      e.stopPropagation();
      e.preventDefault();

      if (e.target.matches('button, input, label') || e.target.closest('.package-controls')) {
        return;
      }

      const currentCard = packageInfo.closest('.package-item');
      const isExpanded = currentCard.classList.contains('expanded');

      document.querySelectorAll('.package-item.expanded').forEach(pkg => {
        pkg.classList.remove('expanded');
      });

      if (!isExpanded) {
        currentCard.classList.add('expanded');
      }
    }
  });

  document.addEventListener('click', (e) => {
    const expandedPackages = document.querySelectorAll('.package-item.expanded');
    if (!Array.from(expandedPackages).some(pkg => pkg.contains(e.target))) {
      expandedPackages.forEach(pkg => {
        pkg.classList.remove('expanded');
      });
    }
  });

  importBookmarks.addEventListener('click', async () => {
    if (importControls.style.display === 'none') {
      try {
        bookmarkFolder.innerHTML = '<option value="">选择书签文件夹...</option>';
        importPackageSelect.value = '';
        newImportPackageName.value = '';
        newPackageGroup.style.display = 'none';

        const tree = await chrome.bookmarks.getTree();
        await loadBookmarkFolders(tree);

        if (bookmarkFolder.options.length <= 1) {
          showToast('未找到包含有效URL的书签文件夹', 'error');
          return;
        }

        importControls.style.display = 'block';
      } catch (error) {
        console.error('加载书签时出错:', error);
        showToast('加载书签时出错，请重试', 'error');
      }
    } else {
      importControls.style.display = 'none';
      bookmarkFolder.value = '';
      importPackageSelect.value = '';
      newImportPackageName.value = '';
      newPackageGroup.style.display = 'none';
    }
  });

  cancelImport.addEventListener('click', () => {
    importControls.style.display = 'none';
    bookmarkFolder.value = '';
    importPackageSelect.value = '';
    newImportPackageName.value = '';
    newPackageGroup.style.display = 'none';
  });

  bookmarkFolder.addEventListener('change', async (e) => {
    if (importPackageSelect.value === 'new') {
      try {
        const folderId = e.target.value;
        if (folderId) {
          const [folder] = await chrome.bookmarks.get(folderId);
          if (folder) {
            newImportPackageName.value = folder.title;
          }
        }
      } catch (error) {
        console.error('获取书签文件夹信息时出错:', error);
      }
    }
  });

  importPackageSelect.addEventListener('change', async (e) => {
    const isNewPackage = e.target.value === 'new';
    newPackageGroup.style.display = isNewPackage ? 'block' : 'none';

    if (isNewPackage && bookmarkFolder.value) {
      try {
        const [folder] = await chrome.bookmarks.get(bookmarkFolder.value);
        if (folder) {
          newImportPackageName.value = folder.title;
        }
      } catch (error) {
        console.error('获取书签文件夹信息时出错:', error);
      }
    } else {
      newImportPackageName.value = '';
    }
  });

  executeImport.addEventListener('click', async () => {
    const folderId = bookmarkFolder.value;
    const packageName = importPackageSelect.value;

    if (!folderId) {
      showToast('请选择书签文件夹', 'error');
      return;
    }
    if (!packageName) {
      showToast('请选择要导入到的包或创建新包', 'error');
      return;
    }

    try {
      if (packageName === 'new') {
        const newName = newImportPackageName.value.trim();
        if (!newName) {
          showToast('请输入新包名称', 'error');
          return;
        }

        const { packages = {} } = await chrome.storage.sync.get(['packages']);
        if (packages[newName]) {
          showToast('包名已存在', 'error');
          return;
        }

        const bookmarkUrls = await extractBookmarkUrls(folderId);
        if (bookmarkUrls.length === 0) {
          showToast('所选文件夹中没有有效的URL', 'error');
          return;
        }

        packages[newName] = {
          urls: bookmarkUrls,
          enabled: true
        };
        await chrome.storage.sync.set({ packages });
        showToast(`成功创建包 "${newName}" 并导入了 ${bookmarkUrls.length} 个URL`, 'success');
      } else {
        const { packages = {} } = await chrome.storage.sync.get(['packages']);
        if (!packages[packageName]) {
          showToast('所选包不存在', 'error');
          return;
        }

        const bookmarkUrls = await extractBookmarkUrls(folderId);
        if (bookmarkUrls.length === 0) {
          showToast('所选文件夹中没有有效的URL', 'error');
          return;
        }

        packages[packageName].urls = [...new Set([
          ...packages[packageName].urls,
          ...bookmarkUrls
        ])];
        await chrome.storage.sync.set({ packages });
        showToast(`成功导入 ${bookmarkUrls.length} 个URL到包 "${packageName}"`, 'success');
      }

      importControls.style.display = 'none';
      bookmarkFolder.value = '';
      importPackageSelect.value = '';
      newImportPackageName.value = '';
      newPackageGroup.style.display = 'none';

      loadPackages();
    } catch (error) {
      console.error('导入书签时出错:', error);
      showToast('导入书签时出错，请重试', 'error');
    }
  });

  function updateThemeUI() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    if (themeSelect) themeSelect.value = currentTheme;
    if (themeSelectSetting) themeSelectSetting.value = currentTheme;

    previewCards.forEach(card => {
      card.classList.toggle('active', card.dataset.theme === currentTheme);
    });
  }

  async function loadSettings() {
    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    updateEnableWanderState(packages);

    const settings = await DataStorage.loadSettings();
    if (settings) {
      if (settings.enableLogging !== undefined) enableLogging.checked = settings.enableLogging;
      if (settings.autoRefresh !== undefined) autoRefresh.checked = settings.autoRefresh;
    }
  }

  function updateEnableWanderState(packages) {
    enableWander.checked = Object.values(packages).some(pkg => pkg.enabled);
  }

  async function loadPackages() {
    const { packages = {} } = await chrome.storage.sync.get(['packages']);
    packageList.innerHTML = '';

    packageSelect.innerHTML = '<option value="">选择包...</option>';
    importPackageSelect.innerHTML = '<option value="">选择导入到的包...</option>';
    importPackageSelect.innerHTML += '<option value="new">创建新包</option>';

    const packageEntries = Object.entries(packages);

    if (packageEntries.length === 0) {
      packageList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📦</div>
          <p>暂无URL包</p>
          <p class="empty-hint">创建一个新包开始使用</p>
        </div>
      `;
      return;
    }

    packageEntries.forEach(([name, pkg]) => {
      packageSelect.innerHTML += `<option value="${name}">${name}</option>`;
      importPackageSelect.innerHTML += `<option value="${name}">${name}</option>`;

      const div = document.createElement('div');
      div.className = 'package-item';
      div.setAttribute('data-enabled', pkg.enabled);

      const header = document.createElement('div');
      header.className = 'package-header';
      header.innerHTML = `
        <div class="package-title">
          <span>${name}</span>
          <button class="edit-package-name" title="编辑包名称">✎</button>
          <input type="text" value="${name}" style="display: none;">
        </div>
        <div class="package-controls">
          <label class="package-switch">
            <input type="checkbox" ${pkg.enabled ? 'checked' : ''} data-package="${name}">
            启用
          </label>
          <button class="btn btn-danger delete-package" data-package="${name}">删除</button>
        </div>
      `;

      const info = document.createElement('div');
      info.className = 'package-info';
      info.innerHTML = `包含 ${pkg.urls.length} 个网址`;

      const urlListContainer = document.createElement('div');
      urlListContainer.className = 'url-list-container';

      const urlList = document.createElement('ul');
      urlList.className = 'url-list';
      urlList.innerHTML = pkg.urls.map(url => `
        <li class="url-item">
          <img class="url-favicon" src="${getFaviconUrl(url)}" alt="" 
               onerror="this.style.display='none'">
          <div class="url-content">
            <a href="${url}" 
               title="${url}"
               target="_blank" 
               rel="noopener noreferrer" 
               class="url-link">
              <div class="url-text">
                <div class="url-site-name">${getWebsiteName(url)}</div>
                <div class="url-full">${url}</div>
              </div>
            </a>
          </div>
          <button class="btn btn-danger delete" data-package="${name}" data-url="${url}">删除</button>
        </li>
      `).join('');

      urlListContainer.appendChild(urlList);
      div.appendChild(header);
      div.appendChild(info);
      div.appendChild(urlListContainer);
      packageList.appendChild(div);
    });
  }

  async function loadBookmarkFolders(bookmarkItems, level = 0) {
    for (const item of bookmarkItems) {
      if (item.children) {
        let hasUrls = false;
        function checkUrls(items) {
          for (const i of items) {
            if (i.url) {
              hasUrls = true;
              return;
            }
            if (i.children) {
              checkUrls(i.children);
            }
          }
        }
        checkUrls(item.children);

        if (hasUrls) {
          const option = document.createElement('option');
          option.value = item.id;
          option.textContent = '  '.repeat(level) + item.title;
          bookmarkFolder.appendChild(option);
        }
        await loadBookmarkFolders(item.children, level + 1);
      }
    }
  }

  async function extractBookmarkUrls(folderId) {
    try {
      const folder = await chrome.bookmarks.getSubTree(folderId);
      if (!folder || !folder[0]) {
        console.error('无法获取书签文件夹');
        return [];
      }

      const bookmarks = [];

      function extractUrls(items) {
        for (const item of items) {
          if (item.url && isValidUrl(item.url)) {
            bookmarks.push(item.url);
          }
          if (item.children) {
            extractUrls(item.children);
          }
        }
      }

      extractUrls(folder[0].children || []);
      return [...new Set(bookmarks)];
    } catch (error) {
      console.error('提取书签URL时出错:', error);
      return [];
    }
  }

  function isValidUrl(url) {
    try {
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
      return urlObj.hostname.replace('www.', '');
    } catch {
      return url;
    }
  }

  async function loadStorageInfo() {
    try {
      const usage = await DataStorage.getStorageUsage();
      if (usage) {
        const usedPercent = (usage.bytesInUse / usage.quota) * 100;
        const usedBar = document.getElementById('storageUsedBar');
        if (usedBar) {
          usedBar.style.width = `${usedPercent}%`;
        }

        const usedText = document.getElementById('storageUsedText');
        const totalText = document.getElementById('storageTotalText');
        if (usedText) usedText.textContent = usage.formatted.used;
        if (totalText) totalText.textContent = ` / ${usage.formatted.total} (${usage.formatted.percent})`;
      }
    } catch (error) {
      console.error('加载存储信息失败:', error);
    }
  }

  function showConfirmModal(title, message, action) {
    modalTitle.textContent = title;
    modalMessage.textContent = message;
    pendingAction = action;
    confirmModal.style.display = 'flex';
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

  const style = document.createElement('style');
  style.textContent = `
    .toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 12px 24px;
      background: var(--text-primary);
      color: var(--text-inverse);
      border-radius: 8px;
      font-size: 14px;
      z-index: 2000;
      animation: slideUp 0.3s ease;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    }
    .toast.success {
      background: var(--success-color);
    }
    .toast.error {
      background: var(--danger-color);
    }
    @keyframes slideUp {
      from {
        opacity: 0;
        transform: translateX(-50%) translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    }
  `;
  document.head.appendChild(style);
});
