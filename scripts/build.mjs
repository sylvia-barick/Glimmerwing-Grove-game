// Builds the game into build/, the folder that gets deployed.
//   node scripts/build.mjs           one-off production build
//   node scripts/build.mjs --serve   rebuild on change, served on PORT (default 8080)
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'build');
const serve = process.argv.includes('--serve');

// index.html loads Phaser from a CDN, so map the import to that global
// instead of bundling a second copy of the engine.
const phaserGlobal = {
  name: 'phaser-global',
  setup(build) {
    build.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'phaser-global' }));
    build.onLoad({ filter: /.*/, namespace: 'phaser-global' }, () => ({
      contents: 'module.exports = globalThis.Phaser;',
      loader: 'js',
    }));
  },
};

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const item of ['index.html', 'assets', 'LICENSES.txt']) {
  await cp(resolve(root, item), resolve(out, item), { recursive: true });
}

const options = {
  absWorkingDir: root,
  entryPoints: ['src/main.ts'],
  outfile: 'build/dist/bundle.js',
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: !serve,
  sourcemap: serve ? 'inline' : false,
  plugins: [phaserGlobal],
  logLevel: 'info',
};

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  await ctx.serve({ servedir: out, host: '127.0.0.1', port: Number(process.env.PORT) || 8080 });
} else {
  await esbuild.build(options);
}
