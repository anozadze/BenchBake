// Generates docs/progress-dashboard.html from ROADMAP.md + spec checklists.
// Usage: node gen-dashboard.js <repoRoot>
const fs = require('fs');
const path = require('path');

const root = process.argv[2] || process.cwd();
const roadmap = fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8');
const specsDir = path.join(root, 'docs', 'roadmap');

// Parse milestone table rows: | M01 | Name | deps | [link](file) | status |
const rowRe = /\| (M\d+) \| ([^|]+) \| ([^|]+) \| \[[^\]]*\]\(([^)]+)\) \| (☐|◐|☑) \|/g;
const milestones = [];
let m;
while ((m = rowRe.exec(roadmap)) !== null) {
  const [, id, name, deps, specFile, status] = m;
  const specPath = path.join(specsDir, specFile);
  let done = 0, total = 0;
  if (fs.existsSync(specPath)) {
    const spec = fs.readFileSync(specPath, 'utf8');
    total = (spec.match(/^- \[.\]/gm) || []).length;
    done = (spec.match(/^- \[x\]/gm) || []).length;
  }
  milestones.push({ id, name: name.trim(), deps: deps.trim(), specFile, status, done, total });
}

const now = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const overallDone = milestones.filter(x => x.status === '☑').length;
const pct = r => Math.round(r * 100);
const overallPct = pct(overallDone / milestones.length);
const checklistPct = pct(milestones.reduce((s, x) => s + x.done, 0) /
                         Math.max(1, milestones.reduce((s, x) => s + x.total, 0)));

const STATUS_META = {
  '☑': { label: 'Done',        color: '#7aa05a', bg: 'rgba(122,160,90,.14)' },
  '◐': { label: 'In progress', color: '#e8833a', bg: 'rgba(232,131,58,.14)' },
  '☐': { label: 'Not started', color: '#a9825f', bg: 'rgba(169,130,95,.10)' },
};

function bar(done, total, color) {
  const p = total ? done / total : 0;
  return `<div class="bar"><div class="fill" style="width:${pct(p)}%;background:${color}"></div></div>`;
}

const rows = milestones.map(x => {
  const meta = STATUS_META[x.status];
  const progress = x.status === '☑' ? 1 : x.total ? x.done / x.total : 0;
  return `<tr>
  <td class="id">${x.id}</td>
  <td class="name">${x.name}<div class="deps">depends on: ${x.deps === '—' ? 'nothing' : x.deps}</div></td>
  <td class="barcell">${bar(progress, 1, meta.color)}<div class="tick">${x.total ? `${x.done}/${x.total} checklist` : '&nbsp;'}</div></td>
  <td><span class="pill" style="color:${meta.color};background:${meta.bg}">${meta.label}</span></td>
  <td class="spec"><a href="${x.specFile}">spec ↗</a></td>
</tr>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BenchBake — Roadmap Progress</title>
<style>
  :root {
    --bg:#f6e8d2; --panel:#fffaf0; --panel-soft:#f9f0de;
    --choc:#4a2c1a; --cocoa:#6b4a2f; --tan:#a9825f;
    --accent:#e8833a; --accent-dark:#b9612a;
  }
  * { box-sizing:border-box; }
  body { margin:0; padding:24px; background:var(--bg); color:var(--choc);
         font:16px/1.5 'Quicksand','Segoe UI',system-ui,sans-serif; }
  .wrap { max-width:880px; margin:0 auto; }
  h1 { font:800 30px/1.2 'Baloo 2','Segoe UI',system-ui,sans-serif; margin:0 0 2px; }
  .sub { color:var(--cocoa); margin-bottom:20px; }
  .card { background:var(--panel); border-radius:18px; padding:18px 22px; margin-bottom:18px;
          box-shadow:0 6px 0 rgba(107,74,47,.12); }
  .bigbar { height:22px; background:var(--panel-soft); border-radius:11px; overflow:hidden;
            margin:10px 0 6px; }
  .bigbar > div { height:100%; background:var(--accent); border-radius:11px;
                  transition:width .4s; }
  .stats { display:flex; gap:26px; color:var(--cocoa); font-size:14px; flex-wrap:wrap; }
  .stats b { color:var(--choc); font-size:18px; }
  table { width:100%; border-collapse:collapse; }
  td { padding:10px 8px; vertical-align:top; border-bottom:1px solid rgba(107,74,47,.10); }
  tr:last-child td { border-bottom:none; }
  .id { font-weight:700; white-space:nowrap; }
  .name { font-weight:600; }
  .deps { font-size:12px; color:var(--tan); font-weight:400; }
  .barcell { width:34%; }
  .bar { height:10px; background:var(--panel-soft); border-radius:5px; overflow:hidden; margin-top:7px; }
  .fill { height:100%; border-radius:5px; transition:width .4s; }
  .tick { font-size:11.5px; color:var(--tan); margin-top:3px; }
  .pill { font-size:12.5px; font-weight:700; padding:3px 11px; border-radius:999px; white-space:nowrap; }
  .spec a { color:var(--accent-dark); text-decoration:none; font-weight:600; font-size:14px; }
  .updated { text-align:center; color:var(--tan); font-size:12.5px; margin-top:14px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>🧁 BenchBake — Roadmap Progress</h1>
  <div class="sub">From empty repo to the owner's definition of &ldquo;final game&rdquo; &mdash; 13 milestones</div>

  <div class="card">
    <b>Overall</b> &mdash; ${overallDone} of ${milestones.length} milestones complete
    <div class="bigbar"><div style="width:${overallPct}%"></div></div>
    <div class="stats">
      <span><b>${overallPct}%</b> milestones</span>
      <span><b>${checklistPct}%</b> acceptance checklist</span>
    </div>
  </div>

  <div class="card">
    <table>
${rows}
    </table>
  </div>

  <div class="updated">Generated from ROADMAP.md &amp; spec checklists &middot; ${now}</div>
</div>
</body>
</html>
`;
const out = path.join(root, 'docs', 'progress-dashboard.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${out} (${milestones.length} milestones, ${overallDone} done)`);
