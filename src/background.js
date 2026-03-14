import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';

// 开发环境下启用热重载
if (process.env.NODE_ENV === 'development') {
  require('electron-devtools-installer'); // 可选
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 800,
    height: 600,
    minWidth: 115,   // 最小宽度
    minHeight: 115,  // 最小高度
    frame: false,                // 无边框窗口
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), // 预加载脚本
      contextIsolation: true,    // 启用上下文隔离
      nodeIntegration: false,
    },
  });

  // 加载应用
  if (process.env.WEBPACK_DEV_SERVER_URL) {
    win.loadURL(process.env.WEBPACK_DEV_SERVER_URL);
    // 开发者工具
    // if (!process.env.IS_TEST) win.webContents.openDevTools();
  } else {
    win.loadFile('index.html');
  }

  // 处理窗口控制事件
  ipcMain.on('window-minimize', () => {
    win.minimize();
  });
  ipcMain.on('window-close', () => {
    win.close();
  });
  ipcMain.handle('set-always-on-top', (event, flag) => {
    // const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      win.setAlwaysOnTop(flag);
    }
  });
  ipcMain.on('set-window-opacity', (event, opacity) => {
  // const win = BrowserWindow.getFocusedWindow();
  if (win) {
    win.setOpacity(opacity);
  }
});
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});