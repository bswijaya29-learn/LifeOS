#!/usr/bin/env node
/**
 * Install LifeOS as a normal clickable desktop application on Linux.
 *
 * What it does:
 *   - copies the packaged AppImage to ~/.local/share/lifeos/
 *   - installs the icon into the user's icon theme
 *   - registers a menu entry in ~/.local/share/applications/
 *   - creates a clickable shortcut on the Desktop
 *
 * Usage:
 *   node scripts/install-desktop.mjs [path/to/LifeOS.AppImage]
 *   node scripts/install-desktop.mjs --uninstall
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const home = os.homedir();
const dataHome = process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');

const appDir = path.join(dataHome, 'lifeos');
const appImageDest = path.join(appDir, 'LifeOS.AppImage');
const iconDir = path.join(dataHome, 'icons', 'hicolor', '512x512', 'apps');
const iconDest = path.join(iconDir, 'lifeos.png');
const applicationsDir = path.join(dataHome, 'applications');
const desktopDest = path.join(applicationsDir, 'lifeos.desktop');
const desktopShortcut = path.join(home, 'Desktop', 'LifeOS.desktop');

const args = process.argv.slice(2);
const uninstall = args.includes('--uninstall');
const explicitAppImage = args.find((arg) => !arg.startsWith('--'));

function run(command, commandArgs, options = {}) {
  try {
    execFileSync(command, commandArgs, { stdio: 'ignore', ...options });
    return true;
  } catch {
    return false;
  }
}

function quoteDesktopExec(value) {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function findAppImage() {
  if (explicitAppImage) {
    const candidate = path.resolve(explicitAppImage);
    if (!fs.existsSync(candidate)) {
      throw new Error(`AppImage tidak ditemukan: ${candidate}`);
    }
    return candidate;
  }

  const releaseDir = path.join(root, 'release');
  if (!fs.existsSync(releaseDir)) {
    throw new Error('Folder release/ belum ada. Jalankan "npm run dist" terlebih dahulu.');
  }

  const candidates = fs
    .readdirSync(releaseDir)
    .filter((name) => name.endsWith('.AppImage'))
    .map((name) => path.join(releaseDir, name))
    .map((file) => ({ file, mtime: fs.statSync(file).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);

  if (candidates.length === 0) {
    throw new Error('Tidak ada file .AppImage di release/. Jalankan "npm run dist" terlebih dahulu.');
  }

  return candidates[0].file;
}

function uninstallApp() {
  const targets = [desktopDest, desktopShortcut, iconDest, appImageDest];
  for (const target of targets) {
    if (fs.existsSync(target)) {
      fs.rmSync(target, { force: true });
      console.log(`dihapus: ${target}`);
    }
  }

  if (fs.existsSync(appDir) && fs.readdirSync(appDir).length === 0) {
    fs.rmdirSync(appDir);
  }

  run('update-desktop-database', [applicationsDir]);
  if (!run('kbuildsycoca6', ['--noincremental'])) {
    run('kbuildsycoca5', ['--noincremental']);
  }
  console.log('\nLifeOS dihapus dari menu dan Desktop.');
  console.log('Data kamu tetap aman di ~/.config/LifeOS (hapus manual jika tidak diperlukan).');
}

function installApp() {
  const appImage = findAppImage();
  const iconSource = path.join(root, 'build', 'icon.png');

  if (!fs.existsSync(iconSource)) {
    throw new Error(`Icon tidak ditemukan: ${iconSource}`);
  }

  fs.mkdirSync(appDir, { recursive: true });
  fs.mkdirSync(iconDir, { recursive: true });
  fs.mkdirSync(applicationsDir, { recursive: true });

  // Copy next to the destination first, then rename. This keeps updates safe
  // even when the old AppImage is still running.
  const tempAppImage = `${appImageDest}.new`;
  fs.copyFileSync(appImage, tempAppImage);
  fs.chmodSync(tempAppImage, 0o755);
  fs.renameSync(tempAppImage, appImageDest);

  fs.copyFileSync(iconSource, iconDest);
  fs.chmodSync(iconDest, 0o644);

  const desktopEntry = [
    '[Desktop Entry]',
    'Type=Application',
    'Version=1.0',
    'Name=LifeOS',
    'GenericName=Personal Productivity',
    'Comment=Personal productivity, daily activity tracker & task management',
    `Exec=${quoteDesktopExec(appImageDest)} %U`,
    `TryExec=${appImageDest}`,
    `Icon=${iconDest}`,
    'Terminal=false',
    'Categories=Utility;',
    'Keywords=productivity;tasks;habits;focus;time;tracker;',
    'StartupNotify=true',
    'StartupWMClass=LifeOS',
    '',
  ].join('\n');

  fs.writeFileSync(desktopDest, desktopEntry, 'utf8');
  fs.chmodSync(desktopDest, 0o755);

  if (fs.existsSync(path.join(home, 'Desktop'))) {
    fs.writeFileSync(desktopShortcut, desktopEntry, 'utf8');
    fs.chmodSync(desktopShortcut, 0o755);
    // GNOME needs this; KDE/Plasma only needs the executable bit.
    run('gio', ['set', desktopShortcut, 'metadata::trusted', 'true']);
  }

  run('update-desktop-database', [applicationsDir]);
  run('gtk-update-icon-cache', ['-f', '-t', path.join(dataHome, 'icons', 'hicolor')]);
  if (!run('kbuildsycoca6', ['--noincremental'])) {
    run('kbuildsycoca5', ['--noincremental']);
  }

  const validation = run('desktop-file-validate', [desktopDest]);

  console.log('\nLifeOS berhasil dipasang sebagai aplikasi desktop.');
  console.log(`  Aplikasi : ${appImageDest}`);
  console.log(`  Menu     : ${desktopDest}`);
  if (fs.existsSync(desktopShortcut)) {
    console.log(`  Desktop  : ${desktopShortcut}`);
  }
  if (!validation) {
    console.log('\nCatatan: desktop-file-validate tidak tersedia atau memberi peringatan kecil.');
  }
  console.log('\nSekarang buka LifeOS dari menu aplikasi atau klik dua kali icon LifeOS di Desktop.');
  console.log('Data tetap tersimpan di ~/.config/LifeOS/lifeos.db.');
}

try {
  if (uninstall) {
    uninstallApp();
  } else {
    installApp();
  }
} catch (error) {
  console.error(`Gagal: ${error.message}`);
  process.exit(1);
}
