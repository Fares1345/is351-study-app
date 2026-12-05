import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const directories = ['..', '../api', '../assets', '../scripts', '../server'];
let checked = 0;
for (const path of directories) {
 const dir = new URL(path + '/', import.meta.url);
 for (const file of readdirSync(dir, { withFileTypes: true })) {
  if (!file.isFile() || !/\.(?:js|mjs)$/.test(file.name)) continue;
  const syntax = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(file.name,dir))], { stdio: 'inherit' });
  if (syntax.status !== 0) process.exit(syntax.status ?? 1);
  checked++;
 }
}
console.log('Checked ' + checked + ' JavaScript modules.');
