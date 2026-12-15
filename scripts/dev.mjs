import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROXY_PORT, startProxy } from './dev-proxy.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const REVERB_PORT = Number(process.env.REVERB_PORT ?? 8080);

const SERVICES = [
  {
    name: 'auth',
    dir: 'mobius-auth',
    port: 5173,
    color: '\x1b[35m',
    cmd: 'npm',
    args: ['run', 'dev'],
  },
  {
    name: 'studio',
    dir: 'mobius-studio',
    port: 5174,
    color: '\x1b[33m',
    cmd: 'npm',
    args: ['run', 'dev'],
  },
  {
    name: 'project',
    dir: 'mobius-project',
    port: 5175,
    color: '\x1b[36m',
    cmd: 'npm',
    args: ['run', 'dev'],
  },
  {
    name: 'reverb',
    dir: 'mobius-back',
    port: REVERB_PORT,
    color: '\x1b[32m',
    cmd: 'php',
    args: ['artisan', 'reverb:start', `--port=${REVERB_PORT}`],
  },
  {
    name: 'back',
    dir: 'mobius-back',
    port: 8000,
    color: '\x1b[38m',
    cmd: 'php',
    args: ['artisan', 'serve','--port=8000'],
  },
];

function isPortListening(port, host = 'localhost') {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    socket.setTimeout(300);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    const onFail = () => {
      socket.destroy();
      resolve(false);
    };
    socket.once('error', onFail);
    socket.once('timeout', onFail);
  });
}

function prefixStream(stream, label, color) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.trim().length > 0) {
        console.log(`${color}[${label}]\x1b[0m ${line}`);
      }
    }
  });
}

const children = [];
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (!child.pid) continue;
    if (isWin) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }

  setTimeout(() => process.exit(exitCode), 200);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function main() {
  for (const svc of SERVICES) {
    const alreadyUp = await isPortListening(svc.port);
    if (alreadyUp) {
      console.log(`${svc.color}[${svc.name}]\x1b[0m Port ${svc.port} déjà actif — réutilisation du serveur existant.`);
      continue;
    }

    const cwd = path.join(ROOT_DIR, svc.dir);
    const child = spawn(svc.cmd, svc.args, {
      cwd,
      shell: isWin,
      env: { ...process.env, FORCE_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    children.push(child);
    prefixStream(child.stdout, svc.name, svc.color);
    prefixStream(child.stderr, svc.name, svc.color);

    child.on('exit', (code) => {
      if (!shuttingDown && code && code !== 0) {
        console.error(`${svc.color}[${svc.name}]\x1b[0m Arrêté avec le code ${code}.`);
      }
    });
  }

  const proxyAlreadyUp = await isPortListening(PROXY_PORT);
  if (proxyAlreadyUp) {
    console.error(
        `\x1b[31m[proxy]\x1b[0m Le port ${PROXY_PORT} est déjà occupé. Libérez-le ou définissez PROXY_PORT=<autre_port>.`
    );
    shutdown(1);
    return;
  }

  await startProxy(PROXY_PORT);
}

main().catch((err) => {
  console.error('\x1b[31m[dev]\x1b[0m Erreur fatale:', err);
  shutdown(1);
});