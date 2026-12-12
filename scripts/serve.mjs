import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const distDir = path.join(rootDir, 'dist');
const portableDir = path.join(rootDir, 'dist-portable');
const serveDir = fs.existsSync(path.join(distDir, 'index.html'))
  ? distDir
  : fs.existsSync(path.join(portableDir, 'index.html'))
    ? portableDir
    : null;

if (!serveDir) {
  console.error('Error: Neither dist/index.html nor dist-portable/index.html was found.');
  console.error('Run "npm run build" first.');
  process.exit(1);
}

const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
const portArg = args.find((a) => a.startsWith('--port='));
const startPort = portArg ? parseInt(portArg.slice('--port='.length), 10) || 4173 : 4173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Ignore browser launch errors
  }
}

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function createAppServer() {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/') relPath = '/index.html';

    const resolved = path.resolve(serveDir, '.' + relPath);
    if (!resolved.startsWith(serveDir)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    let filePath = resolved;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(serveDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(500);
        res.end('Failed to read asset');
        return;
      }
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'no-cache',
      });
      res.end(content);
    });
  });
}

function tryListen(port, maxPort) {
  const server = createAppServer();

  server.once('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && port < maxPort) {
      tryListen(port + 1, maxPort);
    } else {
      console.error('Failed to start server:', err);
      process.exit(1);
    }
  });

  server.listen(port, '0.0.0.0', () => {
    const localUrl = `http://localhost:${port}/`;
    console.log('');
    console.log('==================================================');
    console.log('  RAPPORTEUR - MUN Committee Console');
    console.log('==================================================');
    console.log(`  Local:    ${localUrl}`);
    for (const ip of getLanIps()) {
      console.log(`  Network:  http://${ip}:${port}/`);
    }
    console.log(`  Serving:  ${path.relative(rootDir, serveDir) || '.'}`);
    console.log('  Press Ctrl+C to stop the server.');
    console.log('==================================================');
    console.log('');

    if (!noOpen) {
      openBrowser(localUrl);
    }
  });
}

tryListen(startPort, startPort + 30);
