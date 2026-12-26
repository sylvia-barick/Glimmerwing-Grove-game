// Fails if the source or an animation pack refers to an asset that is not in the repo.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );

const files = [
  join(root, 'index.html'),
  ...walk(join(root, 'src')),
  ...walk(join(root, 'assets')).filter((f) => f.endsWith('pack.json')),
];

const refs = new Set();
for (const file of files) {
  for (const [ref] of readFileSync(file, 'utf8').matchAll(/assets\/[\w./-]+\.(?:png|mp3|wav|ttf|json)/g)) {
    refs.add(ref);
  }
}

const missing = [...refs].filter((ref) => !existsSync(join(root, ref)));
if (missing.length) {
  console.error(`Missing assets:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log(`All ${refs.size} referenced assets exist.`);
