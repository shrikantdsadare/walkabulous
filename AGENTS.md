# Walk Pack development guidelines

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
