import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const pidsFile = path.join(rootDir, '.runtime', 'pids.json');

function killTree(pid, label) {
  if (!pid || !Number.isInteger(Number(pid))) return;
  try {
    execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' });
    console.log(`[STOP] Stopped ${label} (PID ${pid})`);
  } catch {
    console.log(`[INFO] ${label} (PID ${pid}) was already stopped.`);
  }
}

function main() {
  if (!fs.existsSync(pidsFile)) {
    console.log('[INFO] No active DriveGo process tracking file found (.runtime/pids.json).');
    return;
  }

  try {
    const pids = JSON.parse(fs.readFileSync(pidsFile, 'utf8'));
    killTree(pids.frontend, 'React Frontend');
    killTree(pids.backend, 'Express REST Backend');
    killTree(pids.soap, 'SOAP Pricing Service');
  } catch (err) {
    console.error('[WARN] Could not parse .runtime/pids.json cleanly:', err.message);
  } finally {
    try {
      fs.unlinkSync(pidsFile);
      console.log('[OK] Cleaned up process tracking file.');
    } catch {
      // ignore
    }
  }
}

main();
