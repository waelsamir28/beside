# electron-main.cjs

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');const path = require('path');const fs = require('fs');
// إبقاء مرجع عام للنافذة لمنع إغلاقها التلقائي بواسطة الذاكرةlet mainWindow;
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    title: 'Multi-Format Offline File Converter',
    autoHideMenuBar: true, // إخفاء شريط القوائم العلوي التقليدي لمظهر عصري
    webPreferences: {
      nodeIntegration: true,     // السماح بالتعامل المباشر مع نظام الملفات (fs)
      contextIsolation: false,   // تسهيل الاتصال المباشر بين واجهة React ونظام الويندوز
      webSecurity: false         // السماح بقراءة الملفات المحلية مباشرة من الهارد ديسك
    }
  });

  // تحديد مسار التحميل: بيئة التطوير (Vite) أو النسخة النهائية (dist/index.html)
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // فتح الروابط الخارجية في متصفح الويندوز الافتراضي وليس داخل البرنامج
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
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
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
// إغلاق البرنامج بالكامل عند إغلاق جميع النوافذ
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});


