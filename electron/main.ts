import { app, BrowserWindow, Menu, dialog, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDatabase, closeDatabase, getDbPath } from './db';
import { registerIpc } from './ipc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const devServerUrl = process.env.VITE_DEV_SERVER_URL;
let mainWindow: BrowserWindow | null = null;

app.setName('LifeOS');

function resolveDbPath(): string {
  if (process.env.LIFEOS_DB_PATH) return process.env.LIFEOS_DB_PATH;
  return path.join(app.getPath('userData'), 'lifeos.db');
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1024,
    minHeight: 660,
    backgroundColor: '#0b0d10',
    title: 'LifeOS',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  mainWindow = window;
  window.once('ready-to-show', () => window.show());

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    const current = window.webContents.getURL();
    if (url !== current && !url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    }
  });

  const smokeOut = process.env.LIFEOS_SMOKE_OUT;
  const smokeDir = process.env.LIFEOS_SMOKE_DIR;
  if (smokeOut || smokeDir) {
    let rendererErrors = 0;
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    window.webContents.on('console-message', (_event, level, message) => {
      if (level >= 3) {
        rendererErrors += 1;
        console.error(`[renderer:error] ${message}`);
      } else if (level >= 2) {
        console.log(`[renderer:warn] ${message}`);
      }
    });
    window.webContents.on('did-fail-load', (_event, code, description) => {
      rendererErrors += 1;
      console.error(`[smoke] did-fail-load ${code} ${description}`);
    });
    window.webContents.once('did-finish-load', async () => {
      try {
        await wait(1600);
        const pages = (process.env.LIFEOS_SMOKE_PAGES ?? '')
          .split(',')
          .map((page) => page.trim())
          .filter(Boolean);

        if (smokeDir) {
          fs.mkdirSync(smokeDir, { recursive: true });
          for (const page of pages.length > 0 ? pages : ['dashboard']) {
            await window.webContents.executeJavaScript(
              `window.location.hash = '#/${page}'`,
            );
            await wait(900);
            const title = await window.webContents.executeJavaScript(
              `document.querySelector('h1')?.textContent || document.title`,
            );
            console.log(`[smoke] ${page}: ${title}`);
            const image = await window.webContents.capturePage();
            fs.writeFileSync(path.join(smokeDir, `${page}.png`), image.toPNG());
          }
          console.log(`[smoke] screenshots saved to ${smokeDir}`);
        } else {
          const title = await window.webContents.executeJavaScript(
            `document.querySelector('h1')?.textContent || document.title`,
          );
          console.log(`[smoke] loaded page: ${title}`);
          const image = await window.webContents.capturePage();
          fs.writeFileSync(smokeOut!, image.toPNG());
          console.log(`[smoke] screenshot saved to ${smokeOut}`);
        }

        if (rendererErrors > 0) {
          console.error(`[smoke] ${rendererErrors} renderer error(s) detected`);
          app.exit(1);
        } else {
          app.exit(0);
        }
      } catch (error) {
        console.error('[smoke] failed:', (error as Error).message);
        app.exit(1);
      }
    });
  }

  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  window.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    try {
      openDatabase(resolveDbPath());
      console.log(`[LifeOS] database: ${getDbPath()}`);
    } catch (error) {
      dialog.showErrorBox(
        'LifeOS tidak bisa membuka database',
        `${(error as Error).message}\n\nDatabase: ${resolveDbPath()}`,
      );
      app.quit();
      return;
    }
    registerIpc();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  closeDatabase();
});
