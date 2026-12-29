// Post-build fix for the Pages deploy base path.
//
// Some build environments bake an absolute filesystem path as the asset base
// (observed: "C:/Program Files/Git/BenchBake/" and its URL-encoded form
// "/Program%20Files/Git/BenchBake/") into the built HTML/JS instead of the
// --base we passed. That makes every asset URL 404 on GitHub Pages (white
// screen). This script rewrites those to the Pages project base /BenchBake/.
// Safe no-op when the build is already correct.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const BASE = process.argv[2] || process.env.PAGES_BASE || "/BenchBake/";
const BAD = [/C:\/Program Files\/Git\/BenchBake\//g, /\/Program%20Files\/Git\/BenchBake\//g, /\/Program Files\/Git\/BenchBake\//g];
const DIRS = [join(ROOT, ".output/public"), join(ROOT, "dist")].filter((d) => statSync(d, { throwIfNoEntry: false })?.isDirectory());

let fixed = 0;
for (const dir of DIRS) {
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(html|js|css|json|webmanifest)$/.test(p)) {
        const src = readFileSync(p, "utf8");
        let out = src;
        for (const re of BAD) out = out.replace(re, BASE);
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
