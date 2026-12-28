# Walk Pack

A React and TypeScript starter for exploring team step reports. The current screen
shows the app identity. The dashboard, file upload and team management are future work.

## Local development

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Run `npm run check` for the same checks as CI.

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint, Stylelint and the 300-line source file limit |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Rerun affected tests during development |
| `npm run build` | Type-check and build production assets in dist |
| `npm run preview` | Serve the production build locally |

See [AGENTS.md](AGENTS.md) for feature ownership, styling and testing conventions.

## Step report format

The reference CSV has ten summary fields followed by one column per calendar day.
Some headers start with spaces. The reports feature's getDayColumns utility takes
already parsed headers and finds valid YYYY-MM-DD dates with their original column
positions. It supports variable durations and month boundaries.

The sample has no team column or stable participant identifier. Decide how users
select a team and match returning participants before implementing imports.
Keep real exports outside the repository.
