import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

import { defineConfig, type Plugin } from 'vite';

import react from '@vitejs/plugin-react';

// GitHub Pages project site (repo "BenchBake") — served under /BenchBake/.
// Change `base` here (one line) if the host or repo name ever changes.

/**
 * Build stamp (cache-busting follow-up): 8 hex chars of the current git SHA,
 * injected into the bundle via `define` and emitted as dist/version.json so
 * the running app can detect a stale cached SPA shell (mobile browsers cache
 * the shell aggressively). Falls back to a fixed dev marker when git is
 * unavailable — the fallback never matches a real deploy, which just means
 * the version toast never fires in that environment.
 */
function buildStamp(): string {
  try {
    const sha = execSync('git rev-parse --short=8 HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    if (/^[0-9a-f]{8}$/.test(sha)) return sha;
  } catch {
    // no git in this environment (exported tarball, some CI sandboxes)
  }
  return 'dev00000';
}

const BUILD_STAMP = buildStamp();

/** Emits dist/version.json (same stamp as the bundle) after every build. */
function versionJsonPlugin(stamp: string): Plugin {
  return {
    name: 'benchbake-version-json',
    apply: 'build',
    closeBundle() {
      writeFileSync(
        'dist/version.json',
        `${JSON.stringify({ build: stamp, builtAt: new Date().toISOString() })}\n`,
      );
    },
  };
}

export default defineConfig({
  base: '/BenchBake/',
  define: {
    __BENCHBAKE_BUILD__: JSON.stringify(BUILD_STAMP),
  },
  plugins: [react(), versionJsonPlugin(BUILD_STAMP)],
});
