const { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, nativeImage, Notification, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const gotTheLock = app.requestSingleInstanceLock();
let mainWindow;
let tray;
let dragOverlayWindow;
let dragOverlayEnabled = true;
let dragStartPoint = null;
let dragOverlayHideTimer = null;
let restoreMainWindowAfterDrag = false;
let dragOverlayConverting = false;
let dragOverlaySettings = { wheelTheme: 'paper', wheelSize: 'default', language: 'en' };
let globalInputHook;
let globalInputHookListeners;
let pendingDragHookError = null;
const dragOverlayJobs = new Map();
let pendingOpenRequest = null;
let contextMenuState = null;
const contextMenuRoot = 'HKCU\\Software\\Classes\\*\\shell\\BesideConvert';
const contextFormats = [
  ['pdf', 'PDF'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP'],
  ['docx', 'DOCX'], ['xlsx', 'XLSX'], ['pptx', 'PPTX'], ['mp3', 'MP3'],
];

if (!gotTheLock) {
  app.quit();
}

function openFromArguments(args) {
  const targetIndex = args.indexOf('--beside-to');
  if (targetIndex < 0 || !args[targetIndex + 1] || !args[targetIndex + 2]) return false;
  const targetExt = args[targetIndex + 1].replace(/[^a-z0-9]/gi, '').toLowerCase();
  const filePaths = args.slice(targetIndex + 2).filter((value) => !value.startsWith('--'));
  if (!targetExt || filePaths.length === 0) return false;
  pendingOpenRequest = { filePaths, targetExt };
  if (mainWindow && !mainWindow.isDestroyed()) {
    showMainWindow();
    if (mainWindow.webContents.isLoading()) return true;
    mainWindow.webContents.send('beside:open-files', pendingOpenRequest);
    pendingOpenRequest = null;
  }
  return true;
}

function setWindowsContextMenu(enabled) {
  if (process.platform !== 'win32') return;
  if (!enabled) {
    try {
      execFileSync('reg.exe', ['delete', contextMenuRoot, '/f'], { windowsHide: true, stdio: 'ignore' });
    } catch (error) {
      if (error.status !== 1) throw error;
    }
    return;
  }

  const executable = process.execPath;
  const iconPath = `${executable},0`;
  execFileSync('reg.exe', ['add', contextMenuRoot, '/v', 'MUIVerb', '/t', 'REG_SZ', '/d', 'Convert with Beside', '/f'], { windowsHide: true, stdio: 'ignore' });
  execFileSync('reg.exe', ['add', contextMenuRoot, '/v', 'Icon', '/t', 'REG_SZ', '/d', iconPath, '/f'], { windowsHide: true, stdio: 'ignore' });
  execFileSync('reg.exe', ['add', contextMenuRoot, '/v', 'SubCommands', '/t', 'REG_SZ', '/d', '', '/f'], { windowsHide: true, stdio: 'ignore' });
  contextFormats.forEach(([ext, label], index) => {
    const key = `${contextMenuRoot}\\shell\\${String(index).padStart(2, '0')}_${label}\\command`;
    const command = `"${executable}" --beside-to ${ext} "%1"`;
    execFileSync('reg.exe', ['add', key, '/ve', '/t', 'REG_SZ', '/d', command, '/f'], { windowsHide: true, stdio: 'ignore' });
  });
}

function saveConvertedFile(directory, name, bufferData) {
  const resolvedDirectory = path.resolve(directory);
  fs.mkdirSync(resolvedDirectory, { recursive: true });
  const ext = path.extname(name);
  const base = path.basename(name, ext);
  let outputPath = path.join(resolvedDirectory, path.basename(name));
  let suffix = 1;
  while (fs.existsSync(outputPath)) {
    outputPath = path.join(resolvedDirectory, `${base} (${suffix++})${ext}`);
  }
  fs.writeFileSync(outputPath, Buffer.from(bufferData));
  return outputPath;
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function hideDragOverlay() {
  if (dragOverlayHideTimer) {
    clearTimeout(dragOverlayHideTimer);
    dragOverlayHideTimer = null;
  }
  if (dragOverlayWindow && !dragOverlayWindow.isDestroyed()) {
    dragOverlayWindow.hide();
    dragOverlayWindow.setIgnoreMouseEvents(false);
  }
  dragOverlayConverting = false;
  dragOverlayJobs.clear();
  if (restoreMainWindowAfterDrag && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.showInactive();
  }
  restoreMainWindowAfterDrag = false;
}

function showDragOverlay() {
  if (!dragOverlayEnabled || !dragOverlayWindow || dragOverlayWindow.isDestroyed()) return;
  if (dragOverlayHideTimer) {
    clearTimeout(dragOverlayHideTimer);
    dragOverlayHideTimer = null;
  }
  if (dragOverlayWindow.isVisible()) return;
  dragOverlayWindow.setIgnoreMouseEvents(false);
  dragOverlayConverting = false;
  const displays = screen.getAllDisplays();
  const firstBounds = displays[0]?.bounds || { x: 0, y: 0, width: 1200, height: 800 };
  const bounds = displays.reduce(
    (rect, display) => ({
      x: Math.min(rect.x, display.bounds.x),
      y: Math.min(rect.y, display.bounds.y),
      right: Math.max(rect.right, display.bounds.x + display.bounds.width),
      bottom: Math.max(rect.bottom, display.bounds.y + display.bounds.height),
    }),
    {
      x: firstBounds.x,
      y: firstBounds.y,
      right: firstBounds.x + firstBounds.width,
      bottom: firstBounds.y + firstBounds.height,
    }
  );
  dragOverlayWindow.setBounds({
    x: bounds.x,
    y: bounds.y,
    width: bounds.right - bounds.x,
    height: bounds.bottom - bounds.y,
  });
  dragOverlayWindow.setAlwaysOnTop(true);
  restoreMainWindowAfterDrag = !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();
  if (restoreMainWindowAfterDrag) mainWindow.hide();
  dragOverlayWindow.showInactive();
}

function createDragOverlayWindow() {
  dragOverlayWindow = new BrowserWindow({
    x: 0,
    y: 0,
    width: 1200,
    height: 800,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
    },
  });
  dragOverlayWindow.setAlwaysOnTop(true);
  dragOverlayWindow.on('closed', () => {
    dragOverlayWindow = null;
  });
  dragOverlayWindow.webContents.on('did-finish-load', () => {
    dragOverlayWindow.webContents.send('settings:update', dragOverlaySettings);
  });
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    dragOverlayWindow.loadURL('http://localhost:5173/?drag-overlay=1');
  } else {
    dragOverlayWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { 'drag-overlay': '1' },
    });
  }
}

function startGlobalDragHook() {
  if (process.platform !== 'win32' || !dragOverlayEnabled || globalInputHook) return;
  try {
    const { uIOhook } = require('uiohook-napi');
    const listeners = {
      mousedown: (event) => {
        if (event.button === 1) dragStartPoint = { x: event.x, y: event.y };
      },
      mousemove: (event) => {
        if (!dragOverlayEnabled || !dragStartPoint || !event.ctrlKey) return;
        if (Math.hypot(event.x - dragStartPoint.x, event.y - dragStartPoint.y) >= 6) {
          showDragOverlay();
        }
      },
      mouseup: (event) => {
        if (event.button !== 1) return;
        dragStartPoint = null;
        if (!dragOverlayConverting && dragOverlayWindow?.isVisible()) {
          dragOverlayHideTimer = setTimeout(hideDragOverlay, 700);
        }
      },
    };
    uIOhook.on('mousedown', listeners.mousedown);
    uIOhook.on('mousemove', listeners.mousemove);
    uIOhook.on('mouseup', listeners.mouseup);
    globalInputHook = uIOhook;
    globalInputHookListeners = listeners;
    try {
      uIOhook.start();
    } catch (error) {
      stopGlobalDragHook();
      throw error;
    }
  } catch (error) {
    pendingDragHookError = error instanceof Error ? error.message : 'Could not enable the Windows Ctrl-drag shortcut.';
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isLoading()) {
      mainWindow.webContents.send('integration:error', pendingDragHookError);
      pendingDragHookError = null;
    }
  }
}

function stopGlobalDragHook() {
  if (!globalInputHook) return;
  globalInputHook.removeListener('mousedown', globalInputHookListeners.mousedown);
  globalInputHook.removeListener('mousemove', globalInputHookListeners.mousemove);
  globalInputHook.removeListener('mouseup', globalInputHookListeners.mouseup);
  globalInputHook.stop();
  globalInputHook = null;
  globalInputHookListeners = null;
  dragStartPoint = null;
  hideDragOverlay();
}

function createTray() {
  const iconPath = path.join(__dirname, '../build/icon.png');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('Multi-Format Offline File Converter');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'فتح Beside', click: showMainWindow },
    { type: 'separator' },
    { label: 'إغلاق', click: () => app.quit() }
  ]));
  tray.on('click', showMainWindow);
  tray.on('double-click', showMainWindow);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    title: 'Multi-Format Offline File Converter',
    icon: path.join(__dirname, '../build/icon.ico'),
    autoHideMenuBar: true, // إخفاء شريط القوائم العلوي التقليدي لمظهر عصري
    webPreferences: {
      nodeIntegration: true,     // السماح بالتعامل المباشر مع نظام الملفات (fs)
      contextIsolation: false,   // تسهيل الاتصال المباشر بين واجهة React ونظام الويندوز
      webSecurity: false         // السماح بقراءة الملفات المحلية مباشرة من الهارد ديسك
    }
  });

  ipcMain.handle('dialog:chooseOutputFolder', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Choose default output folder'
    });
    return canceled ? null : filePaths[0];
  });

  ipcMain.handle('files:saveConverted', (event, { directory, name, bufferData }) => {
    if (!path.isAbsolute(directory) || !name || !Array.isArray(bufferData)) {
      throw new Error('The selected output folder or converted file is invalid.');
    }
    return saveConvertedFile(directory, name, bufferData);
  });

  ipcMain.on('settings:update', (_event, settings) => {
    dragOverlayEnabled = settings.wheelKey === 'Ctrl';
    dragOverlaySettings = {
      wheelTheme: settings.wheelTheme || dragOverlaySettings.wheelTheme,
      wheelSize: settings.wheelSize || dragOverlaySettings.wheelSize,
      language: settings.language || dragOverlaySettings.language,
    };
    if (dragOverlayWindow && !dragOverlayWindow.isDestroyed() && !dragOverlayWindow.webContents.isLoading()) {
      dragOverlayWindow.webContents.send('settings:update', dragOverlaySettings);
    }
    if (process.platform === 'win32') {
      if (dragOverlayEnabled) startGlobalDragHook();
      else stopGlobalDragHook();
      app.setLoginItemSettings({ openAtLogin: settings.startOnLogin === true });
      const enabled = settings.contextMenuEnabled === true;
      if (contextMenuState !== enabled) {
        try {
          setWindowsContextMenu(enabled);
          contextMenuState = enabled;
        } catch (error) {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('integration:error', error instanceof Error ? error.message : 'Could not update the Windows right-click menu.');
          }
        }
      }
    }
  });

  ipcMain.on('drag-overlay:finished', hideDragOverlay);
  ipcMain.on('drag-overlay:converting', (_event, request) => {
    if (typeof request?.requestId !== 'string' || !dragOverlayWindow || dragOverlayWindow.isDestroyed()) return;
    if (dragOverlayHideTimer) {
      clearTimeout(dragOverlayHideTimer);
      dragOverlayHideTimer = null;
    }
    dragOverlayConverting = true;
    dragOverlayWindow.setIgnoreMouseEvents(true, { forward: true });
    dragOverlayWindow.webContents.send('drag-overlay:conversion-progress', { progress: 0, done: 0, total: 0, failed: 0 });
  });
  ipcMain.on('drag-overlay:error', (_event, message) => {
    hideDragOverlay();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('integration:error', String(message || 'Could not convert the dropped file.'));
    }
  });
  ipcMain.on('drag-overlay:convert', (_event, request) => {
    const targetExt = String(request?.targetExt || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
    const filePaths = Array.isArray(request?.filePaths) ? request.filePaths : [];
    if (!targetExt || !filePaths.length || filePaths.some((filePath) => typeof filePath !== 'string' || !path.isAbsolute(filePath))) {
      hideDragOverlay();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('integration:error', 'The dropped file or target format was invalid.');
      }
      return;
    }
    pendingOpenRequest = { filePaths, targetExt };
    pendingOpenRequest.source = 'drag-overlay';
    pendingOpenRequest.requestId = String(request.requestId || '');
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isLoading()) {
      mainWindow.webContents.send('beside:open-files', pendingOpenRequest);
      pendingOpenRequest = null;
    }
  });
  ipcMain.on('drag-overlay:jobs-started', (_event, request) => {
    if (!request?.requestId || !Array.isArray(request.jobIds) || request.jobIds.length === 0) {
      hideDragOverlay();
      return;
    }
    dragOverlayJobs.set(request.requestId, new Set(request.jobIds));
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('drag-overlay:refresh-state');
    }
  });
  ipcMain.on('drag-overlay:conversion-state', (_event, items) => {
    if (!Array.isArray(items) || dragOverlayJobs.size === 0 || !dragOverlayWindow || dragOverlayWindow.isDestroyed()) return;
    const itemsById = new Map(items.filter((item) => item && typeof item.id === 'string').map((item) => [item.id, item]));
    for (const [requestId, jobIds] of dragOverlayJobs) {
      const jobs = [...jobIds].map((id) => itemsById.get(id)).filter(Boolean);
      if (jobs.length !== jobIds.size) continue;
      const done = jobs.filter((job) => job.status === 'done' || job.status === 'error').length;
      const failed = jobs.filter((job) => job.status === 'error').length;
      const progress = Math.round(jobs.reduce((total, job) => total + (job.status === 'done' || job.status === 'error' ? 100 : job.progress), 0) / jobs.length);
      dragOverlayWindow.webContents.send('drag-overlay:conversion-progress', { progress, done, total: jobs.length, failed });
      if (done === jobs.length) {
        dragOverlayJobs.delete(requestId);
        dragOverlayConverting = false;
        dragOverlayHideTimer = setTimeout(hideDragOverlay, 1200);
      }
    }
  });

  ipcMain.on('conversion:completed', (_event, { sourceName, targetExt }) => {
    if (!Notification.isSupported()) return;
    new Notification({
      title: 'Beside · Conversion complete',
      body: `${sourceName} → ${String(targetExt).toUpperCase()}`,
      icon: path.join(__dirname, '../build/icon.png'),
    }).show();
  });

  // تحديد مسار التحميل: بيئة التطوير (Vite) أو النسخة النهائية (dist/index.html)
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingOpenRequest) {
      mainWindow.webContents.send('beside:open-files', pendingOpenRequest);
      pendingOpenRequest = null;
    }
    if (pendingDragHookError) {
      mainWindow.webContents.send('integration:error', pendingDragHookError);
      pendingDragHookError = null;
    }
  });

  // فتح الروابط الخارجية في متصفح الويندوز الافتراضي وليس داخل البرنامج
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}
// ==========================================// دوال التعامل الحقيقي مع ملفات الويندوز (IPC)// ==========================================
// 1. فتح نافذة ويندوز لاختيار ملفات حقيقية وإرجاع مساراتها الكاملة
ipcMain.handle('dialog:openFiles', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    title: 'اختر الملفات للتحويل'
  });
  if (canceled) return [];
  return filePaths;
});
// 2. حفظ الملف المحوّل مباشرة على الهارد ديسك في مسار يختاره المستخدم
ipcMain.handle('dialog:saveFile', async (event, { defaultName, bufferData }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName,
    title: 'حفظ الملف المحوّل'
  });

  if (!canceled && filePath) {
    fs.writeFileSync(filePath, Buffer.from(bufferData));
    return { success: true, savedPath: filePath };
  }
  return { success: false };
});
// 3. فتح مجلد الويندوز وتحديد الملف المحوّل بداخله (Show in Folder)
ipcMain.on('shell:showItemInFolder', (event, fullPath) => {
  if (fs.existsSync(fullPath)) {
    shell.showItemInFolder(fullPath);
  }
});
// تشغيل التطبيق عند جاهزية نظام الويندوز
app.whenReady().then(() => {
  if (!gotTheLock) return;
  openFromArguments(process.argv.slice(1));
  createWindow();
  if (process.platform === 'win32') {
    createDragOverlayWindow();
    startGlobalDragHook();
  }
  createTray();

  app.on('activate', () => {
    showMainWindow();
  });
});

app.on('second-instance', (_event, commandLine) => {
  if (!openFromArguments(commandLine)) showMainWindow();
});

app.on('before-quit', () => {
  app.isQuiting = true;
  stopGlobalDragHook();
});

app.on('window-all-closed', () => {
  // Keep the app resident in the Windows taskbar tray.
});


