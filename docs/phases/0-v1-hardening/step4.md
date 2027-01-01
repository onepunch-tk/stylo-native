# Step 4: publish-prep

## Files to Read

First read the files below to understand the project's architecture and design intent:

- [docs/PRD.md](/docs/PRD.md)
- [docs/ARCHITECTURE.md](/docs/ARCHITECTURE.md)
- [docs/adr/ADR-010.md](/docs/adr/ADR-010.md)
- [docs/adr/ADR-016.md](/docs/adr/ADR-016.md)
- [packages/stylo-native/package.json](/packages/stylo-native/package.json)
- [packages/stylo-native/README.md](/packages/stylo-native/README.md)
- [packages/stylo-native/README.ko.md](/packages/stylo-native/README.ko.md)
- [docs/conventions/typescript.md](/docs/conventions/typescript.md)

Read the code produced in previous steps carefully, understand the design intent, then work.

## Task

Goal: finish npm publishing preparation (do not run publish itself — manual, ADR-010).

1. LICENSE: write the full MIT text (`Copyright (c) 2026 TaekyungHa`) in `packages/stylo-native/LICENSE` and copy the same content to repository root `LICENSE`.
2. `packages/stylo-native/package.json`: derive from `git remote get-url origin` (e.g., `https://github.com/<owner>/<repo>.git`) and add `repository: { type: 'git', url: 'git+https://github.com/<owner>/<repo>.git', directory: 'packages/stylo-native' }`, `homepage: 'https://github.com/<owner>/<repo>#readme'`, `bugs: { url: 'https://github.com/<owner>/<repo>/issues' }`, `keywords` (react-native, expo, stylesheet, styles, theme, theming, variants, typescript, hermes, new-architecture, etc.). Keep `version` at `0.1.0`. In `files`, list only `src`·`lib` (keep test exclusion patterns)·`README.ko.md`; the tarball must contain no files other than `src`·`lib`·`README.md`·`README.ko.md`·`LICENSE`·`package.json`.
3. `packages/stylo-native/CHANGELOG.md`: Keep a Changelog format, under `## 0.1.0 - <today's date>` list the initial public scope (static/themed sheet, variants, theme store·Provider, dynamic themes, dev diagnostics, CJS+ESM dual, `/core` entry) without performance numbers. Do not add it to `files` (for repository only).
4. Write root `scripts/verify-install.mjs` (Node ESM). Behavior: (a) create a tarball with `corepack yarn workspace stylo-native pack --out <tmp>/stylo-native.tgz` → (b) create 3 temp directories and install the tarball in each with `npm`, `bun`, `npx pnpm` (peer auto-install off: npm `--legacy-peer-deps`, bun `--omit=peer` or equivalent option, pnpm `--config.auto-install-peers=false`; in each PM directory `package.json` is `{ "name": "probe", "private": true }`) → (c) in each directory use `node -e` to check that `require.resolve('stylo-native')` resolves to `lib/commonjs/index.js`, `require.resolve('stylo-native/core')` resolves to `lib/commonjs/core/index.js`, and under `node --conditions=react-native -e "..."` both resolve to `lib/module/...` (peers are not installed, so use `require.resolve` only and do not import) → (d) if any fails, exit 1; if all pass, print one line per PM and exit 0. If bun or pnpm is not on the host, mark that PM `skipped`, but npm is mandatory. Signature: `node scripts/verify-install.mjs [--keep]` (`--keep` keeps the temp directories).
5. Optional check (not AC): in `fixtures/jest-expo`, check that `npm uninstall stylo-native && npx expo install ../stylo-native.tgz && npm test` passes, and record the result in the step summary.
6. Run AC: `npm publish --dry-run` output must not contain `docs/`, `.claude`, `apps/`, `fixtures/`, `__tests__`, `__typetests__`, and must contain `LICENSE`·`README.ko.md`.

Add one line `node scripts/verify-install.mjs` (tarball PM compatibility verification) to the command table in root `AGENTS.md`.

## Must-Handle Edges

The implementation must handle the edges/failure modes below, and Acceptance Criteria must be written to verify them:

- Since `prepack: bob build` runs at pack time, `lib/` must be up to date, and prepack may also run during `npm publish --dry-run`.
- Verification runs without peers (`react`, `react-native`) installed, so do not import modules; use `require.resolve` only.
- Check both that under `--conditions=react-native`, `exports` resolves to `lib/module` (ESM), and that without conditions the `require` condition resolves to CJS.
- In environments where bun/pnpm are absent or network is blocked, report that PM as skipped and do not fail on npm alone (npm failure exits 1).
- Create temp directories under system temp and delete them when done (except with `--keep`).

## Acceptance Criteria

```bash
cd packages/stylo-native && OUT=$(mktemp) && npm publish --dry-run >"$OUT" 2>&1; ! grep -E "docs/|\.claude|apps/|fixtures/|__tests__|__typetests__" "$OUT" && grep -q LICENSE "$OUT" && grep -q README.ko.md "$OUT" && cd ../.. && node scripts/verify-install.mjs
```

## Verification Procedure

1. Run the AC commands above.
2. Based on the result, directly update this step's status in `index.json`:
   - AC passes → `"status": "completed"`, and in `"summary"` record an artifact summary needed for the next step (key files/modules created or modified, main interfaces/signatures exposed, design decisions/constraints the next step must follow). Keep it concise and artifact-focused, omitting process narration.
   - Still fails after 3 fix attempts → `"status": "error"`, with a concrete error in `"error_message"`.
   - User intervention needed (API key, auth, manual setup, etc.) → `"status": "blocked"`, record `"blocked_reason"` and stop immediately.

Note: status/summary/error_message/blocked_reason are recorded by the work session. Timestamps (started_at/completed_at/failed_at/blocked_at) are recorded by the runner, so do not set them yourself.

## Prohibitions

- Do not add operations or allocations to the hot path (themed `useStyles` entry, `resolveStyles`, variant calls). Reason: priority 1 runtime perf and 2 allocation, plus the release hot path operation budget in ADR-007.
- Do not put performance numbers (ms/ns/bytes/multipliers) in docs, comments, README, or commit messages. Reason: the no-numbers discipline in ADR-013. Numbers go only in `apps/benchmark/results/` JSON and summary.md together with a regime tag.
- Do not re-discuss or change decisions D1~D83 / ADR-001~ADR-016. Reason: decisions that must not change. If a new decision is needed, set this step's status to `blocked`, write the question in `blocked_reason`, and hand it to the user.
- Do not run `npm publish` (the non-dry-run one). Reason: publish is a manual decision (ADR-010) and there is no npm login.
- Do not bump `version` or change `peerDependencies`·`exports`. Reason: keep 0.1.0, 1.0.0 is manual by the user after real-device judgment (ADR-010), and the exports order is a settled decision.
- Do not break existing tests.
