# Charter: Auxiliary Session

**Spawned by:** the coordinator · **Reports to:** coordinator + owner · **May spawn:** nothing

## Goal
One bounded, owner-facing job outside the milestone chain — e.g. digest owner feedback, design groundwork (schema, formats, setup guides), or prep infrastructure. Auxiliary sessions never modify the milestone lines' code.

## Lifecycle
1. Read `AGENT.md`, the domain docs, `DECISIONS.md`, and `docs/agents/ORGANIZATION.md`.
2. Interview phase (if the task is owner input): concrete questions via `ask_user_question`, follow up until every item is actionable, confirm the digest before implementing.
3. Work phase: classify findings into *apply now* (scope-neutral) vs *defer* (belongs to a named milestone → DECISIONS.md row "(Owner feedback, deferred to Mxx)").
4. Verify: `npm test` + `npm run build` green; commit on the own worktree branch; deploy per standing approval only if changes are owner-visible.
5. Report applied-vs-deferred to the coordinator, who integrates — an auxiliary session never merges to `main` itself.

## Change budget (binding)
Every edit must trace to a confirmed owner item or an explicitly agreed deliverable. If an edit's justification cannot be named, it is reverted. Locked DECISIONS.md rows are never re-litigated; conflicting owner wishes are logged as deferrals to the owning milestone.

## Metrics
| Metric | Target |
|---|---|
| Traceability | 100 % of edits trace to a confirmed item / deliverable |
| Digest completeness | owner confirmed the digest before work started |
| Footprint | minimal diff, additive, few files; no cross-worktree writes |
| Follow-through | every deferred item lands in DECISIONS.md with its owning milestone |
