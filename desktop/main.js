const { app, BrowserWindow, Tray, Menu, ipcMain, shell } = require('electron');
const path = require('node:path');
const http = require('node:http');
const { startServer } = require('./app/server.js');

const PREFERRED_PORT = Number(process.env.AXVOLUN_PORT || 4173);
const START_SCREENSAVER = process.argv.includes('--screensaver') || process.argv.includes('/s');

let mainWindow = null;
let tray = null;
let serverHandle = null;
let baseUrl = 'http://127.0.0.1:' + PREFERRED_PORT;

function isServerUp(url) {
  return new Promise(resolve => {
    const req = http.get(url + '/version.json', res => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => { req.destroy(); resolve(false); });
  });
}

async function ensureServer() {
  if (await isServerUp(baseUrl)) return;
  try {
    const { server, port } = await startServer(PREFERRED_PORT);
    serverHandle = server;
    baseUrl = 'http://127.0.0.1:' + port;
  } catch {
    // Port busy by another app; bind an ephemeral free loopback port
    const { server, port } = await startServer(0);
    serverHandle = server;
    baseUrl = 'http://127.0.0.1:' + port;
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, 'app', 'assets', 'axvolun-icon.ico');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 720,
    minHeight: 540,
    title: 'axvolun',
    backgroundColor: '#0b1423',
    icon: iconPath,
    autoHideMenuBar: true,
    fullscreen: START_SCREENSAVER,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const url = START_SCREENSAVER ? baseUrl + '/?mode=screensaver' : baseUrl + '/';
  mainWindow.loadURL(url);

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target)) shell.openExternal(target);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

function createTray() {
  const iconPath = path.join(__dirname, 'app', 'assets', 'axvolun-favicon.png');
  try {
    tray = new Tray(iconPath);
    tray.setToolTip('axvolun');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open axvolun', click: () => { if (!mainWindow) createWindow(); mainWindow.show(); mainWindow.focus(); } },
      { label: 'Flip Clock Screensaver', click: () => { if (!mainWindow) createWindow(); mainWindow.show(); mainWindow.webContents.executeJavaScript('window.openAxvolunScreensaver?.(true)'); } },
      { label: 'Play / Pause', click: () => mainWindow?.webContents.executeJavaScript('playing ? pause() : start()') },
      { label: 'Zen Glide', click: () => { if (!mainWindow) createWindow(); mainWindow.show(); mainWindow.webContents.executeJavaScript('window.closeAxvolunScreensaver?.(); window.showMusicView?.("glide")'); } },
      { type: 'separator' },
      { label: 'Quit axvolun', click: () => app.quit() }
    ]));
  } catch {}
}

ipcMain.on('axvolun:toggle-fullscreen', () => {
  if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
});
ipcMain.on('axvolun:screensaver', () => {
  if (mainWindow) {
    mainWindow.setFullScreen(true);
    mainWindow.webContents.executeJavaScript('window.openAxvolunScreensaver?.(false)');
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
  app.whenReady().then(async () => {
    await ensureServer();
    createWindow();
    createTray();
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('before-quit', () => {
    if (serverHandle) { try { serverHandle.close(); } catch {} }
  });
}
