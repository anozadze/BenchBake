---
name: benchbake-release
description: BenchBake deploy & release recipe. Load before deploying to the live URL, refreshing gh-pages, pushing branches, or recording a deploy — covers the standing-approval rules and verification steps.
---

# BenchBake Release & Deploy

## Authorization matrix (binding — see docs/agents/ORGANIZATION.md §protocols)
- **gh-pages redeploy: standing approval.** No need to ask the owner; log every deploy in DECISIONS.md.
- **Push to `main`: coordinator only, with owner approval.** A milestone or auxiliary session never pushes main — report readiness instead.
- Never force-push; never rewrite history on shared branches.
- Deploy ONLY verified, coherent builds (tests + build green). Never deploy intermediate states.

## Deploy recipe
1. `npm test` and `npm run build` green on the exact tree being deployed.
2. Build output is `dist/`. Refresh the `gh-pages` branch with the new build (the established method: commit `dist/` to gh-pages — see prior deploy commits for the exact sequence) and push `gh-pages`.
3. Verify: `curl` the live URL (https://anozadze.github.io/BenchBake/) → HTTP 200, and confirm the served bundle hash matches the fresh `dist/assets/index-*.js`.
4. Append a DECISIONS.md row: `(Mxx) DEPLOYED: rebuilt + pushed gh-pages (<hash>); live URL verified serving <bundle-hash>`.
5. If the live site would REGRESS (your branch is behind main's deployed features): abort, do not push, log the skip in DECISIONS.md, and let the coordinator integrate first.

## Merge etiquette toward a deploy
- Before deploying from a worktree line: merge `origin/main` into the line, resolve DECISIONS.md conflicts by keeping BOTH sides' rows, re-run tests + build.
- Shared files (ROADMAP.md, DECISIONS.md, STYLE.md) are append-only in commits.
