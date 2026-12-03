import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const runtimeDir = path.join(rootDir, '.runtime');
const logsDir = path.join(rootDir, 'logs');
const pidsFile = path.join(runtimeDir, 'pids.json');

function loadEnvMap() {
  const envPath = path.join(rootDir, '.env');
  const map = new Map();
  if (!fs.existsSync(envPath)) return map;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    map.set(t.slice(0, i).trim(), t.slice(i + 1).trim().replace(/^"(.*)"$/, '$1'));
  }
  return map;
}

function isPortInUse(port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, '127.0.0.1');
  });
}

async function waitForUrl(url, label, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        console.log(`[OK] ${label} is ready (${url})`);
        return true;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

function startDetached(name, npmScript, logFile) {
  const out = fs.openSync(logFile, 'a');
  const child = spawn('cmd.exe', ['/c', 'npm', 'run', npmScript], {
    cwd: rootDir,
    detached: true,
    stdio: ['ignore', out, out],
    windowsHide: true,
  });
  child.unref();
  console.log(`[START] ${name} launched (PID ${child.pid}) -> ${path.relative(rootDir, logFile)}`);
  return child.pid;
}

async function main() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath) || !fs.existsSync(path.join(rootDir, 'node_modules'))) {
    console.error('[ERROR] Project setup is incomplete. Please run SETUP.bat first.');
    process.exit(1);
  }

  const envMap = loadEnvMap();
  const soapPort = Number(envMap.get('SOAP_PORT') || 5001);
  const backendPort = Number(envMap.get('BACKEND_PORT') || 5000);
  const frontendPort = Number(envMap.get('FRONTEND_PORT') || 5173);

  for (const [label, port] of [
    ['SOAP Service', soapPort],
    ['REST Backend', backendPort],
    ['React Frontend', frontendPort],
  ]) {
    if (await isPortInUse(port)) {
      console.error(
        `[ERROR] Port ${port} (${label}) is already in use. Run STOP.bat or free the port first.`,
      );
      process.exit(1);
    }
  }

  fs.mkdirSync(runtimeDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  const pids = {
    startedAt: new Date().toISOString(),
    soap: null,
    backend: null,
    frontend: null,
  };

  try {
    pids.soap = startDetached('SOAP Service', 'dev:soap', path.join(logsDir, 'soap.log'));
    fs.writeFileSync(pidsFile, JSON.stringify(pids, null, 2));
    await waitForUrl(`http://localhost:${soapPort}/health`, 'SOAP Pricing Service');

    pids.backend = startDetached('REST Backend', 'dev:backend', path.join(logsDir, 'backend.log'));
    fs.writeFileSync(pidsFile, JSON.stringify(pids, null, 2));
    await waitForUrl(`http://localhost:${backendPort}/health`, 'Express REST Backend');

    pids.frontend = startDetached(
      'React Frontend',
      'dev:frontend',
      path.join(logsDir, 'frontend.log'),
    );
    fs.writeFileSync(pidsFile, JSON.stringify(pids, null, 2));
    await waitForUrl(`http://localhost:${frontendPort}`, 'React Frontend');

    console.log('');
    console.log('====================================================');
    console.log('           DRIVEGO SERVICES ARE RUNNING             ');
    console.log('====================================================');
    console.log(`  Website         : http://localhost:${frontendPort}`);
    console.log(`  REST API        : http://localhost:${backendPort}/api/v1`);
    console.log(`  Swagger Docs    : http://localhost:${backendPort}/api/docs`);
    console.log(`  SOAP Endpoint   : http://localhost:${soapPort}/soap/rental`);
    console.log(`  SOAP WSDL       : http://localhost:${soapPort}/soap/rental?wsdl`);
    console.log(`  Demo Accounts   : .local/demo-accounts.txt`);
    console.log('====================================================');

    if (!process.argv.includes('--no-browser')) {
      try {
        execSync(`start "" "http://localhost:${frontendPort}"`, { stdio: 'ignore' });
      } catch {
        // Non-fatal if browser cannot auto-open
      }
    }
  } catch (err) {
    console.error(`[ERROR] ${err.message}`);
    console.error('Check logs/soap.log, logs/backend.log, and logs/frontend.log for details.');
    process.exit(1);
  }
}

main();
