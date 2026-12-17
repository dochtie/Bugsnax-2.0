import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const arcadeRoot = process.argv[2]
  ? resolve(process.argv[2])
  : resolve(process.cwd(), '../P7W-Class-Arcade');

if (!existsSync(resolve(arcadeRoot, 'games.json'))) {
  console.error(`Could not find games.json in ${arcadeRoot}`);
  process.exit(1);
}

console.log('Building Bugsnax 2.0 for P7W Class Arcade (/games/bugsnax-2/)...');
execSync('npm run build', {
  stdio: 'inherit',
  env: { ...process.env, VITE_BASE: '/games/bugsnax-2/' },
});

const targetDir = resolve(arcadeRoot, 'games/bugsnax-2');
rmSync(targetDir, { recursive: true, force: true });
mkdirSync(targetDir, { recursive: true });
cpSync(resolve(process.cwd(), 'dist'), targetDir, { recursive: true });

console.log(`Copied built game to ${targetDir}`);
