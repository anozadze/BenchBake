// Post-build fix for the Pages deploy base path.
//
// Some build environments bake an absolute filesystem path as the asset base
// (observed: "C:/Program Files/Git/BenchBake/...", URL-encoded variant, and
// an extra v2/ or v3/ segment) into the built HTML/JS instead of the --base
// we passed. That makes every asset URL 404 on GitHub Pages (white screen).
// This script rewrites those to the target base (argv[2] / PAGES_BASE,
// default /BenchBake/). No-op when the build is already clean.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const BASE = process.argv[2] || process.env.PAGES_BASE || "/BenchBake/";
const PREFIXES = [
  "C:/Program Files/Git/BenchBake/",
  "/Program Files/Git/BenchBake/",
  "C:/Program%20Files/Git/BenchBake/",
  "/Program%20Files/Git/BenchBake/",
];

function fixText(s) {
  for (const marker of ["Program Files/Git/BenchBake/", "Program%20Files/Git/BenchBake/"]) {
    let i = s.indexOf(marker);
    while (i !== -1) {
      let start = i;
      while (start > 0 && /[A-Za-z:/]/.test(s[start - 1])) start--; // swallow any "C:"/"C:/" prefix
      let j = i + marker.length;
      const m = /^v\d+\//.exec(s.slice(j)); // strip a stray v2/ or v3/ segment
      if (m) j += m[0].length;
      s = s.slice(0, start) + BASE + s.slice(j);
      i = s.indexOf(marker, start + BASE.length);
    }
  }
  return s;
}

const DIRS = [join(ROOT, ".output/public"), join(ROOT, "dist")].filter((d) => statSync(d, { throwIfNoEntry: false })?.isDirectory());
let fixed = 0;
for (const dir of DIRS) {
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(html|js|css|json|webmanifest)$/.test(p)) {
        const src = readFileSync(p, "utf8");
        const out = fixText(src);
        if (out !== src) {
          writeFileSync(p, out);
          fixed++;
          console.log("fixed base in", relative(ROOT, p));
        }
      }
    }
  };
  walk(dir);
}
console.log(fixed === 0 ? "base already correct, nothing to do" : `fixed base in ${fixed} file(s)`);
