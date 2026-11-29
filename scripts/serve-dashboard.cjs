// Minimal static server for the BenchBake progress dashboard.
// Serves the repo root so the dashboard can fetch /ROADMAP.md and /docs/roadmap/*.md live.
// Usage: node scripts/serve-dashboard.cjs [port]   (default 4573)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2]) || 4573;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath === '/api/progress') {
    // Live milestone activity: recent commit subjects + timestamps from git
    execFile('git', ['-C', root, 'log', '--pretty=%s|%cI', '-n', '40'], (err, stdout) => {
      if (err) { res.writeHead(500); return res.end('{"commits":[]}'); }
      const commits = stdout.trim().split('\n').filter(Boolean).map(line => {
        const i = line.lastIndexOf('|');
        return { subject: line.slice(0, i), time: line.slice(i + 1) };
      });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ commits }));
    });
    return;
  }
  // Convenience: serve the dashboard at "/" and "/progress-dashboard.html"
  const effective = (urlPath === '/' || urlPath === '/progress-dashboard.html')
    ? '/docs/progress-dashboard.html' : urlPath;
  let filePath = path.normalize(path.join(root, effective));
  if (!filePath.startsWith(root)) { res.writeHead(403); return res.end('Forbidden'); }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found: ' + urlPath); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  });
}).listen(port, () => {
  console.log(`BenchBake dashboard: http://localhost:${port}/progress-dashboard.html`);
});
