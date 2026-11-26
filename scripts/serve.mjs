// Dependency-free loopback preview server with byte ranges for video seeking.
import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const root = path.resolve(option('--root', fileURLToPath(new URL('../', import.meta.url))));
const port = Number(option('--port', '8030'));
const base = '/' + option('--base', '').replace(/^\/+|\/+$/g, '') + '/';
const prefix = base === '//' ? '/' : base;
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.mp4':'video/mp4','.pdf':'application/pdf','.ico':'image/x-icon'};
const server = http.createServer(async (req, res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405, {Allow:'GET, HEAD'}).end(); return; }
    const url = new URL(req.url, 'http://localhost');
    if (prefix !== '/' && url.pathname === prefix.slice(0, -1)) { res.writeHead(302, {Location:prefix}).end(); return; }
    if (!url.pathname.startsWith(prefix)) { res.writeHead(404).end('Not found'); return; }
    let relative = decodeURIComponent(url.pathname.slice(prefix.length));
    if (relative.includes('\\') || relative.split('/').some(s => s.startsWith('.'))) { res.writeHead(403).end(); return; }
    if (!relative || relative.endsWith('/')) relative += 'index.html';
    // Serve only website assets, never task notes, test artifacts or local scripts.
    if (!['index.html','404.html','style.css','script.js','data.js'].includes(relative) && !/^assets\//.test(relative)) { res.writeHead(404).end('Not found'); return; }
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const s = await stat(file); if (!s.isFile()) throw new Error('Not a file');
    const headers = {'Content-Type':mime[path.extname(file)] || 'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'};
    let start = 0, end = s.size - 1, status = 200;
    if (req.headers.range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if (!m || (!m[1] && !m[2])) { res.writeHead(416, {'Content-Range':`bytes */${s.size}`}).end(); return; }
      start = m[1] ? Number(m[1]) : Math.max(0, s.size - Number(m[2]));
      end = m[1] && m[2] ? Math.min(Number(m[2]), s.size - 1) : s.size - 1;
      if (start > end || start >= s.size) { res.writeHead(416, {'Content-Range':`bytes */${s.size}`}).end(); return; }
      status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${s.size}`;
    }
    headers['Content-Length'] = end - start + 1; res.writeHead(status, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(file, {start, end});
    stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); stream.pipe(res);
  } catch { if (!res.headersSent) res.writeHead(404).end('Not found'); else res.destroy(); }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Choose another with --port 8031.` : e.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`Local preview: http://127.0.0.1:${server.address().port}${prefix}\nCtrl+C to stop. Only this computer can access the server.`));
