import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const checkout = await mkdtemp(join(tmpdir(), 'badger-dashboard-'));
const source = process.argv[2] ?? 'https://github.com/realityjunky/Badger.git';
const options = { cwd: checkout, stdio: 'inherit' };
try {
  execFileSync('git', ['clone', '--quiet', '--depth=1', '--no-tags', '--', source, checkout], {stdio: 'inherit'});
  const npm = (args) => execFileSync('npm', args, { ...options, shell: process.platform === 'win32' });
  npm(['ci', '--prefer-offline', '--no-audit', '--no-fund']);
  npm(['run', 'build']);
  const refresh = fileURLToPath(new URL('refresh.mjs', import.meta.url));
  execFileSync(process.execPath, [refresh, checkout], options);
} finally {
  await rm(checkout, {recursive: true, force: true});
}
