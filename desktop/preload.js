const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('axvolunDesktop', {
  isDesktop: true,
  appVersion: '1.0.0',
  enterScreensaver: () => ipcRenderer.send('axvolun:screensaver'),
  toggleFullscreen: () => ipcRenderer.send('axvolun:toggle-fullscreen')
});
