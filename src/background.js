import { app, BrowserWindow, ipcMain, screen } from 'electron';
import path from 'path';

// 开发环境下启用热重载
if (process.env.NODE_ENV === 'development') {
  require('electron-devtools-installer');  // 可选
}

let win = null;
let lockModeTimer = null;
let lockModeActive = false;

function createWindow() {
  win = new BrowserWindow({
    width: 800,
    height: 600,
    minWidth: 115,   // 最小宽度
    minHeight: 115,  // 最小高度
    frame: false,                // 无边框窗口
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),  // 预加载脚本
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
    win.setAlwaysOnTop(flag);
  });
  ipcMain.on('set-window-opacity', (event, opacity) => {
    win.setOpacity(opacity);
  });

  // 处理锁定模式切换
  ipcMain.on('set-locked-mode', (event, locked) => {
    if (!win) return;
    lockModeActive = locked;
    if (locked) {
      // 启动定时器，每50ms检测鼠标位置并设置忽略鼠标事件
      if (lockModeTimer) clearInterval(lockModeTimer);
      lockModeTimer = setInterval(() => {
        if (!win || !lockModeActive) return;
        const cursorPoint = screen.getCursorScreenPoint();
        const windowBounds = win.getBounds();
        // 计算锁定按钮区域 (右上角 24*24, 边距8px)
        const buttonSize = 24;
        const margin = 8;
        const buttonRect = {
          x: windowBounds.x + windowBounds.width - buttonSize - margin,
          y: windowBounds.y + margin,
          width: buttonSize,
          height: buttonSize,
        };
        // 判断鼠标是否在按钮区域内
        const mouseInside = (
          cursorPoint.x >= buttonRect.x &&
          cursorPoint.x <= buttonRect.x + buttonRect.width &&
          cursorPoint.y >= buttonRect.y &&
          cursorPoint.y <= buttonRect.y + buttonRect.height
        );
        // 设置忽略鼠标事件：当鼠标不在按钮区域内时忽略，使得点击穿透
        win.setIgnoreMouseEvents(!mouseInside, { forward: true });
      }, 50);
    } else {
      // 关闭锁定模式：清除定时器，恢复鼠标事件
      if (lockModeTimer) {
        clearInterval(lockModeTimer);
        lockModeTimer = null;
      }
      win.setIgnoreMouseEvents(false);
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