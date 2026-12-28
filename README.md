# Walk Pack

Walk Pack is a browser-local React prototype for exploring group step reports.

1. Open the Pace Setters sample menu and select **Create team**.
2. Choose **Import CSV**, check new and matched names, then confirm the import.
   You can also use **Members** to add people, edit names and set daily goals.
3. Use **Step log** to edit one or more dates and save them together.
   Clear a field to remove a record. Enter zero to record a day with no steps.
4. Switch between days, Monday–Sunday weeks, calendar months and years. The dashboard
   opens at the latest recorded day. Pick a date or use the arrows to explore.
   Choose **By member** to compare walkers. Select a bar or leaderboard row to see
   personal metrics. Day view opens the member comparison automatically.
5. Use the moon or sun in the header to switch themes. Your browser remembers this preference.

The app stores names, goals and daily counts in localStorage on the current browser
and origin. Anyone using that browser profile can access them. There are no accounts,
cloud sync or backups. Keep original exports and avoid shared devices.

See the [architecture and rollout plan](docs/architecture.md) for current storage, shared access and migration.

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

Use comma-separated UTF-8 with a First Name column and at least one YYYY-MM-DD
column. Last Name and Daily Step Goal are optional. Summary columns are ignored.
Imports support files up to 1 MiB, 1,000 people and 50,000 daily cells.

Full names match within the selected team after whitespace and case normalization.
Use consistent, distinct names for different people. Blank cells preserve previous
entries. Overlapping values replace previous counts after confirmation. Existing
goals are retained. New members without a positive goal default to 10,000 steps.

Choose **Set daily goal** on the dashboard to update one walker or all current members.
The leaderboard shows the daily target and misses for the selected period. Each logged
day below the target counts once, including zero. A dash means there are no entries.

Daily average and goal hit rate use recorded member-days. Goal changes apply
retroactively. The chart average uses buckets with data. Period comparisons use
available records even when a period is incomplete. Estimated distance uses
0.75 m per step and compares approximate straight-line distances across India.

## Working with Codex

Open this repository as a trusted project in a Codex version supporting custom agents.
Start a fresh session to load the [nine roles](.codex/agents/) and use the
[workflow in AGENTS.md](AGENTS.md#agent-workflow). The coordinator selects relevant
roles for a task. GitHub Actions runs the project checks independently of Codex.

Describe the outcome and any constraints. The coordinator handles role selection,
implementation, review, fixes and checks within the [delivery guidelines](AGENTS.md#hands-off-delivery).
