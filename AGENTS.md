# WalkAbulous development guidelines

Use React, strict TypeScript and npm. Read the relevant feature and tests before making changes.

## Ownership

- Put each capability under `src/features/<feature>/` using kebab-case feature names.
  Keep all feature-specific code, assets, styles and tests there.
- Organize each feature into `components/`, `hooks/` and `utils/`. Add `types/`, `services/` or `assets/` as needed.
  Expose its public API through `index.ts`. Never reach into another feature's internals.
- Put reusable UI in `src/shared/components/`, reusable hooks in `src/shared/hooks/`
  and reusable pure functions in `src/shared/utils/`. Shared modules cannot import features or app code.
- Keep `src/app/` focused on composition, providers, routing and global defaults.
  Use the app to coordinate separate features.
- Keep every source file at or below 300 physical lines, including tests, CSS, comments and blank lines.
  Extract cohesive responsibilities early. Do not compress code or suppress checks to meet the limit.

## Components and logic

- Use named exports and PascalCase component folders. Keep each component in its own TSX file.
  For example, place ReportCard.tsx, ReportCard.module.css and ReportCard.test.tsx together in components/ReportCard/.
- Write component styles in a dedicated CSS Module. Put feature-wide rules in a separate feature CSS Module.
  Reserve global CSS for resets, shared tokens and document defaults.
  Never use inline styles, style props (including spreads), style tags, or CSS-in-JS.
- Keep components focused on rendering and event wiring. Put calculations, validation and parsing
  in pure utility files. Put React state and effects in use-prefixed hooks when logic is nontrivial.
- Use semantic HTML, accessible names, keyboard controls, responsive layouts and visible focus states.
- Treat CSV content as untrusted data. Never commit real reports or log participant data.
  Preserve the distinction between missing counts and recorded zeroes.

## Verification

- Colocate Vitest tests with each unit. Use synthetic fixtures. Cover edge cases and error paths.
  For UI tests use Testing Library and query by accessible role or visible text.
- Run `npm run check` before handoff. Report any failures or skipped checks.
  Keep package-lock.json in sync with package.json using npm.

## Hands-off delivery

- Start from the requested outcome. Inspect the current state, establish acceptance criteria
  and select the relevant roles yourself. Continue through the requested scope without
  waiting for approval of plans, assignments, ordinary implementation choices or fixes.
- Prefer existing conventions and reversible defaults. Record consequential assumptions in
  the handoff. Keep progress updates short and focused on decisions, results and blockers.
- Ask only when a material product decision has no safe default, access is missing or an
  action needs authorization. Check existing permissions first. Bundle related questions,
  recommend a path and continue independent work while waiting. Never request secrets in chat.
- Diagnose failures and retest after a meaningful change. Preserve existing work and test
  coverage. If blocked, report the evidence, what remains and the smallest action needed.
- For implementation tasks, review the final diff, check for private data and commit only
  task-owned changes after verification. Honor local-only requests. Within authorized Git
  scope, publish to a task branch by default, verify the remote commit and check CI when
  available. Fix failures caused by the change. Distinguish local results from remote CI.
- For routine WalkAbulous delivery within the user's authorized scope, merge the reviewed
  task branch into `main` without another prompt once tests, independent review, security
  checks and required CI pass. Respect narrower requests and all repository protections.
  Stop for significant risk or unresolved blockers. Never bypass checks or force-push.
  Verify the merged revision on the remote. Releases, deployments, destructive operations
  and new costs still require separate authorization.

## Agent workflow

The main Codex session coordinates delivery. Use the project agents in `.codex/agents/`
for substantive changes. Choose roles relevant to the request and respect the requested
stopping point. A design-only request ends with a design. Handle small edits directly.

1. Ask `planner` for acceptance criteria and a work breakdown. Consult `architect` for
   contracts or structural changes and `designer` for user-facing flows.
2. Give each implementer a scope, owned files, acceptance criteria and test expectations.
   Assign UI to `frontend_engineer`, server work to `backend_engineer` and domain logic,
   integrations or tooling to `sde`. Parallelize only independent work with disjoint writes.
3. Integrate the changes. Give `qa` the acceptance criteria and test ownership.
   Ask `reviewer` to independently inspect the integrated diff against the starting revision.
   Include `security` for changes affecting user data, imports, access, dependencies or CI.
4. Evaluate findings against evidence. Return confirmed defects to the owner, add regression
   coverage, then repeat affected checks and review the fixes. Keep unresolved blockers visible.
5. Run `npm run check` on the final tree and verify affected user flows. Report results,
   outstanding issues and checks that could not run. Only claim independent review when
   it took place. The coordinator owns final delivery and any authorized Git operations.

If custom agents are unavailable, follow the relevant role instructions directly and disclose
which independent checks were unavailable. Agents should return their work to the coordinator
without delegating further.
