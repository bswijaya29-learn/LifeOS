import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.cwd();
const isWindows = process.platform === 'win32';

if (!existsSync(path.join(root, 'dist', 'index.html')) || !existsSync(path.join(root, 'dist-electron', 'main.js'))) {
  console.log('[smoke] build output missing, running npm run build…');
  const build = spawnSync(isWindows ? 'npm.cmd' : 'npm', ['run', 'build'], {
    stdio: 'inherit',
    shell: isWindows,
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const electronBin = isWindows
  ? path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe')
  : process.platform === 'darwin'
    ? path.join(root, 'node_modules', 'electron', 'dist', 'Electron.app', 'Contents', 'MacOS', 'Electron')
    : path.join(root, 'node_modules', 'electron', 'dist', 'electron');

const pages = [
  'dashboard',
  'tasks',
  'activity',
  'focus',
  'habits',
  'calendar',
  'learning',
  'projects',
  'analytics',
  'settings',
];

const dir = mkdtempSync(path.join(tmpdir(), 'lifeos-smoke-'));
const dbPath = path.join(dir, 'smoke.db');

console.log(`[smoke] temp data: ${dir}`);
console.log(`[smoke] pages: ${pages.join(', ')}`);

const child = spawn(
  electronBin,
  ['.', '--no-sandbox', `--user-data-dir=${path.join(dir, 'profile')}`],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      LIFEOS_DB_PATH: dbPath,
      LIFEOS_SMOKE_DIR: dir,
      LIFEOS_SMOKE_PAGES: pages.join(','),
    },
  },
);

child.on('exit', (code) => {
  const screenshots = existsSync(dir)
    ? readdirSync(dir).filter((file) => file.endsWith('.png'))
    : [];
  console.log(`[smoke] ${screenshots.length}/${pages.length} screenshots in ${dir}`);

  if (code !== 0) {
    console.error(`[smoke] Electron exited with code ${code}`);
    process.exit(code ?? 1);
  }
  if (screenshots.length < pages.length) {
    console.error('[smoke] missing screenshots; check renderer errors above.');
    process.exit(1);
  }
  console.log('[smoke] OK all pages rendered without renderer errors.');
});
