import { contextBridge, ipcRenderer } from 'electron';

// 安全地向渲染进程暴露 API
contextBridge.exposeInMainWorld('electronAPI', {
    minimizeWindow: () => ipcRenderer.send('window-minimize'),
    closeWindow: () => ipcRenderer.send('window-close'),
    setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
    setWindowOpacity: (opacity) => ipcRenderer.send('set-window-opacity', opacity),
    setLockedMode: (locked) => ipcRenderer.send('set-locked-mode', locked),
});