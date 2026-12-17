// Opens the shop on a phone that is on the same Wi-Fi.
//
//   npm run phone               builds the site, then shows a QR code to scan
//   npm run phone -- --no-build uses the last build again
//
// The API (dotnet run) has to be running. Nothing is deployed: this computer serves the site and
// passes API calls on to localhost:5000, so a phone needs only one address. The link holds a key
// that changes every time, so others on the same Wi-Fi cannot open it.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist', 'phone');
const SITE = join(OUT, 'browser');
const PORT = Number(process.env.PHONE_PORT) || 4300;
/** The address built into the site, and where its calls really go. */
const SITE_API = 'http://localhost:5000';
const API = process.env.PHONE_API || SITE_API;
/** What the phone reports: taps, errors and stalls. Also printed while this runs. */
const REPORT = join(OUT, 'report.txt');
const KEY = process.env.PHONE_KEY || randomBytes(4).toString('base64url');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

if (!process.argv.includes('--no-build') || !existsSync(join(SITE, 'index.html'))) {
  console.log('Building the site, about half a minute...');
  // CI=1 keeps Angular's cache out of it: that cache belongs to a running "npm start".
  const built = spawnSync(process.execPath, [join(ROOT, 'node_modules', '@angular', 'cli', 'bin', 'ng.js'), 'build', '--configuration', 'development', '--optimization', '--source-map=false', '--output-path', OUT],
    { cwd: ROOT, env: { ...process.env, CI: '1', NG_CLI_ANALYTICS: 'false' }, stdio: ['ignore', 'ignore', 'inherit'] });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

const address = wifiAddress();
if (!address) {
  console.error('This computer is not on a network. Connect it to Wi-Fi and try again.');
  process.exit(1);
}
const link = `http://${address}:${PORT}/${KEY}`;

const server = http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // The QR page is for this computer only.
  if (path === '/qr' && isLocal(req)) return send(res, 200, 'text/html; charset=utf-8', qrPage());
  if (path === `/${KEY}`) {
    res.writeHead(302, { 'Set-Cookie': `phone=${KEY}; Path=/; HttpOnly; SameSite=Lax`, Location: '/shop' });
    return res.end();
  }
  if (!allowed(req)) return send(res, 403, 'text/html; charset=utf-8', '<meta name="viewport" content="width=device-width"><p style="font:18px system-ui;padding:24px">This link is old or incomplete. Scan the QR code again.</p>');
  if (path === '/phone-report' && req.method === 'POST') return report(req, res);
  if (/^\/(api|uploads|demo|hubs)\//.test(path)) return toApi(req, res);
  return file(req, res, path);
});

// Live chat.
server.on('upgrade', (req, socket, head) => {
  if (!allowed(req) || !req.url.startsWith('/hubs/')) return socket.destroy();
  const api = net.connect(new URL(API).port, 'localhost', () => {
    const headers = { ...req.headers, host: new URL(API).host, origin: 'http://localhost:4200' };
    api.write(`GET ${req.url} HTTP/1.1\r\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
    api.write(head);
    api.pipe(socket).pipe(api);
  });
  api.on('error', () => socket.destroy());
  socket.on('error', () => api.destroy());
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use: the phone preview may already be running.` : e.message);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', async () => {
  writeFileSync(REPORT, '');
  const api = await fetch(`${API}/api/health`).then((r) => r.ok, () => false);
  console.log(`\n${qrText(link)}\nScan this with your phone's camera. Phone and computer must be on the same Wi-Fi.\n\n  ${link}\n\nLarger code on this computer: http://localhost:${PORT}/qr\nOrders you place are real orders in your own database. Press Ctrl+C to stop.`);
  if (!api) console.log('\nThe API is not running yet. Start it with "dotnet run" in Backend/ClothingBrand.API.');
});

// ---------------------------------------------------------------- serving

function allowed(req) { return (req.headers.cookie ?? '').split(/;\s*/).includes(`phone=${KEY}`); }
function isLocal(req) { return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress); }
function send(res, status, type, body) { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); }

/** A file of the site, or index.html for its pages. The API address inside becomes this computer's. */
function file(req, res, path) {
  let found = normalize(join(SITE, path));
  if (!found.startsWith(SITE) || !existsSync(found) || statSync(found).isDirectory()) {
    if (extname(path)) return send(res, 404, 'text/plain', 'Not found');
    found = join(SITE, 'index.html');
  }
  const type = TYPES[extname(found)] ?? 'application/octet-stream';
  if (extname(found) === '.js') return send(res, 200, type, readFileSync(found, 'utf8').replaceAll(SITE_API, `http://${req.headers.host}`));
  if (found.endsWith('index.html')) return send(res, 200, type, readFileSync(found, 'utf8').replace('<head>', `<head><script>(${watch})()</script>`));
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  createReadStream(found).pipe(res);
}

/** Runs on the phone. A phone has no console to look at, so this sends what happens to the computer. */
function watch() {
  const queue = [];
  const say = (text) => queue.push(`${new Date().toLocaleTimeString('en-GB')} ${location.pathname} ${text}`);
  const send = () => { if (queue.length) fetch('/phone-report', { method: 'POST', body: queue.splice(0).join('\n'), keepalive: true }).catch(() => {}); };
  setInterval(send, 1000);
  addEventListener('pagehide', send);
  say(`OPENED ${navigator.userAgent} ${innerWidth}x${innerHeight} @${devicePixelRatio}`);
  addEventListener('error', (e) => say(`ERROR ${e.message} ${e.filename ?? ''}:${e.lineno ?? ''}`));
  addEventListener('unhandledrejection', (e) => say(`ERROR ${e.reason?.message ?? e.reason}`));
  const loud = console.error;
  console.error = (...a) => { say(`ERROR ${a.map((x) => x?.message ?? String(x)).join(' ').slice(0, 300)}`); loud(...a); };
  addEventListener('webglcontextlost', () => say('3D lost its graphics memory'), true);
  const name = (el) => (el?.closest?.('a, button, input, select, label') ?? el)?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) || el?.tagName;
  addEventListener('touchend', (e) => say(`touch "${name(e.target)}"`), { capture: true, passive: true });
  addEventListener('click', (e) => {
    const what = name(e.target);
    setTimeout(() => say(`tap "${what}" -> ${location.pathname}${document.querySelector('app-bag-panel [role=dialog]') ? ', bag open' : ''}`), 700);
  }, true);
  let last = performance.now();
  const beat = (now) => { if (now - last > 400 && !document.hidden) say(`screen stood still for ${Math.round(now - last)} ms`); last = now; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
}

function report(req, res) {
  const parts = [];
  req.on('data', (c) => parts.push(c)).on('end', () => {
    const text = Buffer.concat(parts).toString('utf8').slice(0, 20000);
    console.log(text);
    appendFileSync(REPORT, text + '\n');
    res.writeHead(204).end();
  });
}

/**
 * Passes a request on. Picture addresses in the data say localhost, which on a phone is the phone,
 * so they are changed on the way out and changed back on the way in.
 */
function toApi(req, res) {
  const here = `http://${req.headers.host}`;
  const chunks = [];
  req.on('data', (c) => chunks.push(c)).on('end', () => {
    let body = Buffer.concat(chunks);
    if (/json/.test(req.headers['content-type'] ?? '')) body = Buffer.from(body.toString('utf8').replaceAll(here, SITE_API));
    const headers = { ...req.headers, host: new URL(API).host, 'accept-encoding': 'identity', 'content-length': body.length };
    delete headers.cookie;
    if (headers.origin) headers.origin = 'http://localhost:4200';
    const call = http.request(`${API}${req.url}`, { method: req.method, headers }, (answer) => {
      const out = { ...answer.headers };
      if (!/json/.test(out['content-type'] ?? '')) {
        res.writeHead(answer.statusCode, out);
        return answer.pipe(res);
      }
      const parts = [];
      answer.on('data', (c) => parts.push(c)).on('end', () => {
        const text = Buffer.from(Buffer.concat(parts).toString('utf8').replaceAll(SITE_API, here));
        delete out['transfer-encoding'];
        res.writeHead(answer.statusCode, { ...out, 'content-length': text.length });
        res.end(text);
      });
    });
    call.on('error', () => send(res, 502, 'application/json', '{"success":false,"message":"The API is not running on the computer."}'));
    call.end(body);
  });
}

/** The address other devices reach this computer at: a home network first, then anything else. */
function wifiAddress() {
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) => list.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, ip: a.address })));
  const real = all.filter((a) => !/vEthernet|WSL|VirtualBox|VMware|Docker|Hyper-V|Tailscale|ZeroTier/i.test(a.name) && !a.ip.startsWith('169.254.'));
  return (real.find((a) => /wi-?fi|wlan|wireless/i.test(a.name)) ?? real.find((a) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.ip)) ?? real[0])?.ip;
}

// ---------------------------------------------------------------- QR code
// Version 3, error correction L, mask 0: holds 53 characters, plenty for this link.

function qr(text) {
  const SIZE = 29, DATA = 55, EC = 15;
  const bytes = [...Buffer.from(text)];
  if (bytes.length > 53) throw new Error('The link is too long for the code.');
  const bits = [0, 1, 0, 0];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1); };
  push(bytes.length, 8);
  bytes.forEach((b) => push(b, 8));
  bits.push(0, 0, 0, 0);
  const words = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join('').padEnd(8, '0'), 2));
  for (let pad = 0xec; words.length < DATA; pad ^= 0xec ^ 0x11) words.push(pad);

  // Reed-Solomon over GF(256).
  const exp = [], log = [];
  for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x = x & 128 ? (x << 1) ^ 0x11d : x << 1; }
  const times = (a, b) => (a && b ? exp[(log[a] + log[b]) % 255] : 0);
  let generator = [1];
  for (let i = 0; i < EC; i++) generator = [...generator, 0].map((g, j) => g ^ times(j ? generator[j - 1] : 0, exp[i]));
  const rest = [...words, ...Array(EC).fill(0)];
  for (let i = 0; i < DATA; i++) { const f = rest[i]; if (f) generator.forEach((g, j) => (rest[i + j] ^= times(g, f))); }
  const stream = [...words, ...rest.slice(DATA)].flatMap((w) => Array.from({ length: 8 }, (_, i) => (w >> (7 - i)) & 1));

  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < SIZE && c < SIZE) grid[r][c] = v ? 1 : 0; };
  for (const [r, c] of [[0, 0], [0, SIZE - 7], [SIZE - 7, 0]])
    for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++)
      set(r + i, c + j, i >= 0 && j >= 0 && i <= 6 && j <= 6 && (i % 6 === 0 || j % 6 === 0 || (i > 1 && i < 5 && j > 1 && j < 5)));
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) set(22 + i, 22 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (let i = 8; i < SIZE - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const format = [...'111011111000100'].map(Number);
  for (let i = 0; i < 15; i++) {
    set(...(i < 6 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8]), format[i]);
    set(...(i < 7 ? [SIZE - 1 - i, 8] : [8, SIZE - 15 + i]), format[i]);
  }
  set(SIZE - 8, 8, 1);

  let at = 0;
  for (let right = SIZE - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let n = 0; n < SIZE; n++) for (const c of [right, right - 1]) {
      const r = up ? SIZE - 1 - n : n;
      if (grid[r][c] === null) grid[r][c] = (stream[at++] ?? 0) ^ ((r + c) % 2 === 0 ? 1 : 0);
    }
  }
  return grid;
}

function qrText(text) {
  const grid = qr(text), dark = (r, c) => grid[r]?.[c] === 1, lines = [];
  // Two rows per line, light on dark, with the quiet border scanners need.
  for (let r = -2; r < grid.length + 2; r += 2) {
    let line = '  ';
    for (let c = -2; c < grid.length + 2; c++) line += dark(r, c) ? (dark(r + 1, c) ? ' ' : '▄') : dark(r + 1, c) ? '▀' : '█';
    lines.push(line);
  }
  return lines.join('\n');
}

function qrPage() {
  const grid = qr(link), n = grid.length;
  const path = grid.flatMap((row, r) => row.map((v, c) => (v ? `M${c + 4} ${r + 4}h1v1h-1z` : ''))).join('');
  return `<!doctype html><meta charset="utf-8"><title>Shop on your phone</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:18px;background:#10060b;color:#fff4ec;font:18px system-ui;text-align:center">
<h1 style="margin:0">Scan with your phone</h1><svg viewBox="0 0 ${n + 8} ${n + 8}" width="380" style="background:#fff;border-radius:20px" shape-rendering="crispEdges"><path d="${path}"/></svg>
<p style="margin:0">Your phone must be on the same Wi-Fi as this computer.</p><code style="font-size:20px">${link}</code>`;
}
