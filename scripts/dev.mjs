import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { build } from 'esbuild';

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
  logLevel: 'warning',
};

async function buildElectron() {
  await build({
    ...shared,
    entryPoints: ['electron/main.ts'],
    outfile: 'dist-electron/main.js',
    format: 'esm',
  });
  await build({
    ...shared,
    entryPoints: ['electron/preload.ts'],
    outfile: 'dist-electron/preload.cjs',
    format: 'cjs',
  });
}

await buildElectron();

const server = await createServer({ server: { port: 5173, strictPort: true } });
await server.listen();
server.printUrls();

const electronBin = process.platform === 'win32' ? 'electron.cmd' : 'electron';
const child = spawn(electronBin, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: 'http://localhost:5173' },
});

child.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});

const shutdown = () => {
  child.kill();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
