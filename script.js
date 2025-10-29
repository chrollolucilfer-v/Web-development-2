
  const desktop = document.getElementById('desktop');
  const startButton = document.getElementById('start-button');
  const startMenu = document.getElementById('start-menu');
  const startMenuSearch = document.getElementById('start-menu-search');
  const startMenuList = document.getElementById('start-menu-list');
  const taskbarApps = document.getElementById('taskbar-apps');
  const trayClock = document.getElementById('tray-clock');
  const contextMenu = document.getElementById('context-menu');
  const contextRefresh = document.getElementById('context-refresh');
  const contextNewFolder = document.getElementById('context-new-folder');
  const iconContextMenu = document.getElementById('icon-context-menu');
  const iconContextDelete = document.getElementById('icon-context-delete');


  
  let windowZIndex = 10;
  let windowCount = 0;
  let currentIcon = null;

  // In-memory file storage for media apps
  const fileStorage = {
    music: [],
    video: [],
    photos: []
  };

  // Apps registry
  const apps = {
    'file-explorer': {
      name: 'File Explorer',
      icon: '1.png',
      createWindowContent: createFileExplorerContent
    },
    'notepad': {
      name: 'Notepad',
      icon: 'https://icons.iconarchive.com/icons/paomedia/small-n-flat/48/notepad-icon.png',
      createWindowContent: createNotepadContent
    },
    'calculator': {
      name: 'Calculator',
      icon: 'https://icons.iconarchive.com/icons/paomedia/small-n-flat/48/calculator-icon.png',
      createWindowContent: createCalculatorContent
    },
    'music': {
      name: 'Music',
      icon: 'music.png',
      createWindowContent: createFileAppContent.bind(null, 'music')
    },
    'video': {
      name: 'Video',
      icon: 'video.png',
      createWindowContent: createFileAppContent.bind(null, 'video')
    },
    'photos': {
      name: 'Photos',
      icon: 'gallary.png',
      createWindowContent: createFileAppContent.bind(null, 'photos')
    },
    'recycle-bin': {
      name: 'Recycle Bin',
      icon: 'recycle.png',
      createWindowContent: createControlPanelContent
    }

  };

  // Default desktop icon positions
  const defaultIconPositions = [
    { app: 'file-explorer', x: 20, y: 20 },
    { app: 'notepad', x: 20, y: 500 },
    { app: 'calculator', x: 20, y: 180 },
    { app: 'music', x: 20, y: 260 },
    { app: 'video', x: 20, y: 340 },
    { app: 'photos', x: 20, y: 420 },
    { app: 'recycle-bin', x: 20, y: 100 },
  ];

  // Open windows map: id -> window element
  const openWindows = new Map();

  // Helper: format time for tray clock
  function formatTime(date) {
    let h = date.getHours();
    let m = date.getMinutes();
    let ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    h = h ? h : 12;
    m = m < 10 ? '0' + m : m;
    return h + ':' + m + ' ' + ampm;
  }
  function updateClock() {
    trayClock.textContent = formatTime(new Date());
  }
  setInterval(updateClock, 1000);
  updateClock();

  // Create desktop icons from default positions
  function createDesktopIcons() {
    desktop.innerHTML = '';
    defaultIconPositions.forEach(pos => {
      const app = apps[pos.app];
      if (!app) return;
      const icon = document.createElement('div');
      icon.className = 'desktop-icon';
      icon.dataset.app = pos.app;
      icon.style.left = pos.x + 'px';
      icon.style.top = pos.y + 'px';
      icon.tabIndex = 0;
      icon.setAttribute('aria-label', app.name);

      const img = document.createElement('img');
      img.src = app.icon;
      img.alt = app.name;
      icon.appendChild(img);

      const label = document.createElement('div');
      label.textContent = app.name;
      icon.appendChild(label);

      desktop.appendChild(icon);

      makeIconDraggable(icon);

      icon.addEventListener('dblclick', () => {
        openApp(pos.app);
      });
      icon.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          openApp(pos.app);
        }
      });
    });
  }

  // Make desktop icon draggable
  function makeIconDraggable(icon) {
    let offsetX, offsetY;
    let dragging = false;

    icon.addEventListener('mousedown', e => {
      if (e.button !== 0) return; // Only left click
      dragging = true;
      const rect = icon.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      e.preventDefault();
      focusWindow(null); // defocus any window when dragging icon
    });
    window.addEventListener('mousemove', e => {
      if (!dragging) return;
      let newLeft = e.clientX - offsetX;
      let newTop = e.clientY - offsetY;

      // Clamp within desktop bounds
      const desktopRect = desktop.getBoundingClientRect();
      const iconRect = icon.getBoundingClientRect();
      if (newLeft < 0) newLeft = 0;
      if (newTop < 0) newTop = 0;
      if (newLeft + iconRect.width > desktopRect.width) newLeft = desktopRect.width - iconRect.width;
      if (newTop + iconRect.height > desktopRect.height) newTop = desktopRect.height - iconRect.height;

      icon.style.left = newLeft + 'px';
      icon.style.top = newTop + 'px';
    });
    window.addEventListener('mouseup', e => {
      if (dragging) {
        dragging = false;
      }
    });
  }

  // Create a window DOM element for an app
  function createWindow(appKey) {
    const app = apps[appKey];
    if (!app) return;

    const win = document.createElement('div');
    win.classList.add('window');
    win.style.top = '100px';
    win.style.left = '100px';
    win.style.width = '480px';
    win.style.height = '360px';
    win.tabIndex = 0;
    win.dataset.appKey = appKey;
    win.dataset.windowId = ++windowCount;

    // Window header
    const header = document.createElement('div');
    header.className = 'window-header';
    header.setAttribute('aria-label', app.name + ' window');
    header.setAttribute('role', 'toolbar');

    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = app.name;

    const controls = document.createElement('div');
    controls.className = 'window-controls';

    const btnMin = document.createElement('button');
    btnMin.innerHTML = '&#8211;'; // minus sign
    btnMin.title = 'Minimize';
    btnMin.setAttribute('aria-label', 'Minimize window');

    const btnMax = document.createElement('button');
    btnMax.innerHTML = '&#9744;'; // square
    btnMax.title = 'Maximize';
    btnMax.setAttribute('aria-label', 'Maximize window');

    const btnClose = document.createElement('button');
    btnClose.innerHTML = '&#10005;'; // x
    btnClose.title = 'Close';
    btnClose.setAttribute('aria-label', 'Close window');

    controls.append(btnMin, btnMax, btnClose);
    header.append(title, controls);
    win.appendChild(header);

    // Window content
    const content = document.createElement('div');
    content.className = 'window-content';
    app.createWindowContent(content);
    win.appendChild(content);

    // Resize handle
    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'resize-handle';
    win.appendChild(resizeHandle);

    // Append to desktop
    desktop.appendChild(win);

    // Focus and z-index
    focusWindow(win);

    // Event listeners
    btnClose.addEventListener('click', () => {
      closeWindow(win);
    });
    btnMin.addEventListener('click', () => {
      minimizeWindow(win);
    });
    btnMax.addEventListener('click', () => {
      toggleMaximizeWindow(win, btnMax);
    });

    makeDraggable(win, header);
    makeResizable(win, resizeHandle);

    win.addEventListener('mousedown', () => {
      focusWindow(win);
    });
    win.addEventListener('focus', () => {
      focusWindow(win);
    });

    // Add to taskbar
    addToTaskbar(win, app);

    // Save open window reference
    openWindows.set(win.dataset.windowId, win);

    return win;
  }


  // Create File Explorer content (simplified)
  function createFileExplorerContent(container) {
    container.innerHTML = '';
    const pathBar = document.createElement('div');
    pathBar.style.background = '#0078d7';
    pathBar.style.color = 'white';
    pathBar.style.padding = '4px 8px';
    pathBar.style.fontWeight = 'bold';
    pathBar.textContent = 'My Computer';
    container.appendChild(pathBar);

    // Simple file list
    const list = document.createElement('div');
    list.style.padding = '10px';
    list.style.display = 'flex';
    list.style.flexWrap = 'wrap';
    list.style.gap = '10px';

    const items = [
      { name: 'Local Disk (C:)', icon: 'https://icons.iconarchive.com/icons/custom-icon-design/flatastic-2/48/harddisk-icon.png' },
      { name: 'Local Disk (D:)', icon: 'https://icons.iconarchive.com/icons/custom-icon-design/flatastic-2/48/harddisk-icon.png' },
      { name: 'Documents', icon: 'https://icons.iconarchive.com/icons/custom-icon-design/flatastic-2/48/folder-documents-icon.png' },
      { name: 'Pictures', icon: 'https://icons.iconarchive.com/icons/custom-icon-design/flatastic-2/48/folder-pictures-icon.png' }
    ];

    items.forEach(item => {
      const itemDiv = document.createElement('div');
      itemDiv.style.width = '80px';
      itemDiv.style.textAlign = 'center';
      itemDiv.style.cursor = 'default';
      itemDiv.tabIndex = 0;

      const img = document.createElement('img');
      img.src = item.icon;
      img.alt = item.name;
      img.style.width = '48px';
      img.style.height = '48px';
      img.style.marginBottom = '4px';

      const label = document.createElement('div');
      label.textContent = item.name;
      label.style.fontSize = '12px';
      label.style.color = '#333';

      itemDiv.append(img, label);
      list.appendChild(itemDiv);

      itemDiv.addEventListener('dblclick', () => {
        alert('Opening ' + item.name + ' (not implemented)');
      });
    });

    container.appendChild(list);
  }

  // Create Notepad content
  function createNotepadContent(container) {
    container.innerHTML = '';
    const textarea = document.createElement('textarea');
    textarea.setAttribute('aria-label', 'Notepad editor');
    container.appendChild(textarea);
  }

  // Create Calculator content (simple)
  function createCalculatorContent(container) {
    container.innerHTML = '';
    const display = document.createElement('input');
    display.type = 'text';
    display.readOnly = true;
    display.style.width = '100%';
    display.style.height = '40px';
    display.style.fontSize = '20px';
    display.style.textAlign = 'right';
    display.style.marginBottom = '10px';
    container.appendChild(display);

    const buttons = [
      ['7','8','9','/'],
      ['4','5','6','*'],
      ['1','2','3','-'],
      ['0','.','=','+']
    ];

    const btnContainer = document.createElement('div');
    btnContainer.style.display = 'grid';
    btnContainer.style.gridTemplateColumns = 'repeat(4, 1fr)';
    btnContainer.style.gridGap = '5px';

    buttons.flat().forEach(label => {
      const btn = document.createElement('button');
      btn.textContent = label;
      btn.style.fontSize = '18px';
      btn.style.padding = '10px';
      btn.style.cursor = 'pointer';
      btn.addEventListener('click', () => {
        if(label === '=') {
          try {
            display.value = eval(display.value) || '';
          } catch {
            display.value = 'Error';
          }
        } else {
          if(display.value === 'Error') display.value = '';
          display.value += label;
        }
      });
      btnContainer.appendChild(btn);
    });

    container.appendChild(btnContainer);
  }

  // Create Media file app content (music, video, photos)
  function createFileAppContent(type, container) {
    container.innerHTML = '';

    // Controls container
    const controls = document.createElement('div');
    controls.className = 'file-app-controls';

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Enter file name...';
    input.setAttribute('aria-label', 'File name input');
    controls.appendChild(input);

    const addButton = document.createElement('button');
    addButton.textContent = 'Add';
    controls.appendChild(addButton);

    container.appendChild(controls);

    // File list container
    const list = document.createElement('div');
    list.className = 'file-list';
    container.appendChild(list);

    // Render file list
    function renderFiles() {
      list.innerHTML = '';
      fileStorage[type].forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'file-item';
        item.textContent = file;

        const delBtn = document.createElement('button');
        delBtn.textContent = '×';
        delBtn.title = 'Delete file';
        delBtn.setAttribute('aria-label', 'Delete ' + file);
        delBtn.addEventListener('click', () => {
          fileStorage[type].splice(index, 1);
          renderFiles();
        });

        item.appendChild(delBtn);
        list.appendChild(item);
      });
    }

    addButton.addEventListener('click', () => {
      const val = input.value.trim();
      if (val) {
        fileStorage[type].push(val);
        input.value = '';
        renderFiles();
      }
    });

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        addButton.click();
      }
    });

    renderFiles();
  }

  // Create Control Panel content (placeholder)
  function createControlPanelContent(container) {
    container.innerHTML = '<h3>Control Panel</h3><p>(Not implemented)</p>';
  }

  // Open app by key
  function openApp(appKey) {
    for (let win of openWindows.values()) {
      if (win.dataset.appKey === appKey) {
        if (win.style.display === 'none') {
          win.style.display = 'flex';
        }
        focusWindow(win);
        return;
      }
    }
    createWindow(appKey);
  }

  // Start Menu apps list
  function populateStartMenuList(filter = '') {
    startMenuList.innerHTML = '';
    const filterLower = filter.toLowerCase();
    Object.entries(apps).forEach(([key, app]) => {
      if (app.name.toLowerCase().includes(filterLower)) {
        const btn = document.createElement('button');
        btn.textContent = app.name;
        btn.setAttribute('aria-label', 'Launch ' + app.name);
        const img = document.createElement('img');
        img.src = app.icon;
        img.alt = '';
        btn.prepend(img);
        btn.addEventListener('click', () => {
          openApp(key);
          toggleStartMenu(false);
        });
        startMenuList.appendChild(btn);
      }
    });
  }

  // Toggle start menu visibility
  function toggleStartMenu(show) {
    if (typeof show === 'undefined') {
      show = startMenu.style.display !== 'flex';
    }
    if (show) {
      populateStartMenuList();
      startMenu.style.display = 'flex';
      startMenuSearch.value = '';
      startMenuSearch.focus();
    } else {
      startMenu.style.display = 'none';
      startButton.focus();
    }
  }

  // Desktop icon double click open app
  desktop.addEventListener('dblclick', e => {
    const icon = e.target.closest('.desktop-icon');
    if (!icon) return;
    const appKey = icon.dataset.app;
    if (appKey) openApp(appKey);
  });
  desktop.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const icon = document.activeElement;
      if (!icon || !icon.classList.contains('desktop-icon')) return;
      const appKey = icon.dataset.app;
      if (appKey) openApp(appKey);
    }
  });

  // Start button click
  startButton.addEventListener('click', () => {
    toggleStartMenu();
  });

  // Start menu search input
  startMenuSearch.addEventListener('input', () => {
    populateStartMenuList(startMenuSearch.value);
  });

  // Close start menu on outside click
  document.addEventListener('click', e => {
    if (!startMenu.contains(e.target) && e.target !== startButton) {
      toggleStartMenu(false);
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if ((e.key === 'Meta' || (e.ctrlKey && e.key === 'Escape'))) {
      e.preventDefault();
      toggleStartMenu();
    }
    if (e.key === 'Escape') {
      toggleStartMenu(false);
    }
  });

  // Context menu on desktop (empty space)
  desktop.addEventListener('contextmenu', e => {
    if (e.target.closest('.desktop-icon')) return;
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY);
  });

  document.addEventListener('click', () => {
    contextMenu.style.display = 'none';
    iconContextMenu.style.display = 'none';
  });

  function showContextMenu(x, y) {
    contextMenu.style.display = 'block';
    const rect = contextMenu.getBoundingClientRect();
    if (x + rect.width > window.innerWidth) {
      x = window.innerWidth - rect.width - 10;
    }
    if (y + rect.height > window.innerHeight) {
      y = window.innerHeight - rect.height - 10;
    }
    contextMenu.style.left = x + 'px';
    contextMenu.style.top = y + 'px';
  }

  contextRefresh.addEventListener('click', () => {
    contextMenu.style.display = 'none';
    alert('Refresh desktop (not implemented)');
  });
  contextNewFolder.addEventListener('click', () => {
    contextMenu.style.display = 'none';
    alert('Create new folder (not implemented)');
  });

  // Icon context menu (for desktop icons)
  desktop.addEventListener('contextmenu', e => {
    const icon = e.target.closest('.desktop-icon');
    if (!icon) return;
    e.preventDefault();
    currentIcon = icon;
    showIconContextMenu(e.clientX, e.clientY);
  });

  function showIconContextMenu(x, y) {
    iconContextMenu.style.display = 'block';
    const rect = iconContextMenu.getBoundingClientRect();
    if (x + rect.width > window.innerWidth) {
      x = window.innerWidth - rect.width - 10;
    }
    if (y + rect.height > window.innerHeight) {
      y = window.innerHeight - rect.height - 10;
    }
    iconContextMenu.style.left = x + 'px';
    iconContextMenu.style.top = y + 'px';
  }

  iconContextDelete.addEventListener('click', () => {
    if (currentIcon) {
      currentIcon.remove();
      currentIcon = null;
      iconContextMenu.style.display = 'none';
    }
  });

  desktop.focus();

  window.addEventListener('resize', () => {
    openWindows.forEach(win => {
      if (win.dataset.maximized === 'true') {
        win.style.width = window.innerWidth + 'px';
        win.style.height = (window.innerHeight - 40) + 'px';
      }
    });
  });

  createDesktopIcons();

