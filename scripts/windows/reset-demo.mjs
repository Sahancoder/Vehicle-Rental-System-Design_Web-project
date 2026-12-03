import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

function readEnv(key, fallback = '') {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return fallback;
  const content = fs.readFileSync(envPath, 'utf8');
  const match = content.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return match ? match[1].trim().replace(/^"(.*)"$/, '$1') : fallback;
}

async function main() {
  const nodeEnv = readEnv('NODE_ENV', 'development');
  if (nodeEnv !== 'development') {
    console.error(`[ERROR] Refusing to reset database in NODE_ENV="${nodeEnv}".`);
    process.exit(1);
  }

  const dbUrl = readEnv('DATABASE_URL', 'file:./dev.db');
  if (!dbUrl.startsWith('file:')) {
    console.error('[ERROR] Refusing to reset non-local SQLite DATABASE_URL:', dbUrl);
    process.exit(1);
  }

  const relDb = dbUrl.slice('file:'.length);
  const dbPath = path.resolve(rootDir, 'prisma', relDb);
  console.log('====================================================');
  console.log('       RESET LOCAL DEMONSTRATION DATABASE           ');
  console.log('====================================================');
  console.log(`Target SQLite DB : ${dbPath}`);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = (
    await rl.question('\nType RESET to backup and rebuild this local demo database: ')
  ).trim();
  rl.close();

  if (answer !== 'RESET') {
    console.log('[CANCELLED] Database reset aborted.');
    process.exit(0);
  }

  if (fs.existsSync(dbPath)) {
    const backupsDir = path.join(rootDir, 'backups');
    fs.mkdirSync(backupsDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupsDir, `dev-backup-${stamp}.db`);
    fs.copyFileSync(dbPath, backupFile);
    console.log(`[OK] Backup saved to ${path.relative(rootDir, backupFile)}`);
    fs.unlinkSync(dbPath);
  }

  for (const cmd of [
    ['npm', 'run', 'prisma:migrate'],
    ['npm', 'run', 'prisma:seed'],
  ]) {
    const res = spawnSync('cmd.exe', ['/c', ...cmd], { cwd: rootDir, stdio: 'inherit' });
    if (res.status !== 0) {
      console.error(`[ERROR] Command failed: ${cmd.join(' ')}`);
      process.exit(1);
    }
  }

  console.log('[OK] Local demonstration database has been reset and re-seeded.');
}

main();
