import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

const examplePath = path.join(rootDir, '.env.example');
const envPath = path.join(rootDir, '.env');
const localDir = path.join(rootDir, '.local');
const demoAccountsPath = path.join(localDir, 'demo-accounts.txt');

function randomHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function generateLocalPassword(prefix) {
  return `${prefix}!${crypto.randomBytes(4).toString('hex')}A9`;
}

function parseEnv(content) {
  const map = new Map();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^"(.*)"$/, '$1');
    map.set(key, val);
  }
  return map;
}

function ensureEnv() {
  if (!fs.existsSync(examplePath)) {
    throw new Error('.env.example not found in project root.');
  }

  let content = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, 'utf8')
    : fs.readFileSync(examplePath, 'utf8');

  const existing = parseEnv(content);

  const updates = new Map();

  if (!existing.get('SESSION_SECRET') || existing.get('SESSION_SECRET').startsWith('CHANGE_ME')) {
    updates.set('SESSION_SECRET', `"${randomHex(32)}"`);
  }
  if (!existing.get('CSRF_SECRET') || existing.get('CSRF_SECRET').startsWith('CHANGE_ME')) {
    updates.set('CSRF_SECRET', `"${randomHex(24)}"`);
  }
  if (!existing.get('DEMO_ADMIN_PASSWORD')) {
    updates.set('DEMO_ADMIN_PASSWORD', generateLocalPassword('AdminDG'));
  }
  if (!existing.get('DEMO_CUSTOMER_PASSWORD')) {
    updates.set('DEMO_CUSTOMER_PASSWORD', generateLocalPassword('CustDG'));
  }

  for (const [key, value] of updates.entries()) {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    if (regex.test(content)) {
      content = content.replace(regex, `${key}=${value}`);
    } else {
      content += `\n${key}=${value}\n`;
    }
  }

  fs.writeFileSync(envPath, content, 'utf8');

  const finalMap = parseEnv(content);
  fs.mkdirSync(localDir, { recursive: true });
  const summary = [
    'DriveGo Local Demonstration Accounts (Git-Ignored)',
    '==================================================',
    `Generated/Verified: ${new Date().toISOString()}`,
    '',
    'Administrator Account:',
    `  Email   : ${finalMap.get('DEMO_ADMIN_EMAIL') || 'admin@drivego.lk'}`,
    `  Password: ${finalMap.get('DEMO_ADMIN_PASSWORD')}`,
    '',
    'Customer Accounts (all seeded demo customers share this local demo password):',
    `  Primary : ${finalMap.get('DEMO_CUSTOMER_EMAIL') || 'kasun.perera@example.lk'}`,
    '  Others  : nimali.silva@example.lk, tharindu.fernando@example.lk, amaya.jayasinghe@example.lk',
    `  Password: ${finalMap.get('DEMO_CUSTOMER_PASSWORD')}`,
    '',
    'Note: These credentials are generated locally for localhost academic demonstrations only.',
    '',
  ].join('\n');

  fs.writeFileSync(demoAccountsPath, summary, 'utf8');
  console.log('[OK] Local .env configured without overwriting existing custom values.');
  console.log('[OK] Demo account details written to .local/demo-accounts.txt');
}

ensureEnv();
