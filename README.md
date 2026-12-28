# WalkAbulous

WalkAbulous is a React app for exploring group step reports. The dashboard at `/` uses
browser storage. The Node server also provides private, account-based dashboards and team management
at `/account`. These two sets of teams remain separate.

## Local dashboard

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
6. Choose **Export PDF** to download the selected period. The first page includes the team
   overview and leaderboard, followed by one page per member in rank order. A member filter
   still exports the whole team. The browser generates the PDF locally.

The dashboard stores names, goals and daily counts in localStorage on the current browser
and origin. Anyone using that browser profile can access them. Local teams have no
account sync or backups. Keep original exports and avoid shared devices.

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

## Account teams

Run `npm run dev:account` as a non-root user. Open http://127.0.0.1:3100/account,
choose **Sign in** and select demo A or B. Create and rename teams, add walkers and
edit their names and individual goals. Use **Step log** to record or correct multiple
days in one save (up to 1,000 changes). Zero counts as a recorded day. Clearing a
previous entry removes it. The dashboard shows day, week, month and year results.
Filter by member or select a missed-day count for dates and shortfalls. Setting a goal
for one person or all current members recalculates historical results.

If another tab has saved changes, compare the latest values with your edits before
retrying. Sign out and switch accounts to check isolation. No local names or steps transfer automatically.
The development server uses a temporary PostgreSQL cluster and synthetic identities.
Use sample data only. Stopping it discards all demo rosters. This command builds once.
The standard Vite development server runs the local dashboard alone.

`npm run test:api` runs PostgreSQL integration tests and simulates the OpenID provider
with temporary signing keys. No external database or provider credentials are needed.
`npm run test:ui` runs the browser unit tests.

### Try an account import

1. In a new account team, choose **Import CSV** and **Download sample CSV**. Select
   the downloaded file with **Choose a CSV report**. The browser reads it locally.
2. Choose **Preview online** to send names, goals and daily counts. Review new and
   matched walkers, goals and any replacements. Only the preview metadata is stored
   before confirmation. Cancel to leave the team unchanged.
3. Check the new names for duplicates and choose **Confirm import**. The sample has
   two walkers, five entries and 23,000 steps for the week of 2 February 2026.
   Click Mira Rao’s two misses to see a total shortfall of 8,000 steps.
4. Preview the same file again. Expect five unchanged entries. Change a saved count
   in **Step log** and preview again to see the proposed replacement. Cancel to keep
   your correction. If a response is lost, use **Retry import** in the same dialog.
   If you already reloaded, check the latest team and preview the file again.

To copy an existing team, open **Import CSV → Copy a local team** from the destination
account team. Select a source, review the details, preview online and confirm. This
requires the same browser profile, scheme, host and port. For a demo, first create a
local team at http://127.0.0.1:3100/ and use the account page on that same server.
The standalone HTML and Vite server use different storage. Import the source CSV directly
if your account cannot see those teams. Built-in sample walkers stay local even if edited.
For large teams, review and confirm each numbered part separately. Keep the local team
unchanged between parts. Original data stays in the browser. Matched online goals win.

### Configuring the account service

Use Node 24 behind an HTTPS proxy on the same host. Provide settings through the
environment. Keep client secrets and database credentials out of the repository.

| Variable | Value |
| --- | --- |
| DATABASE_URL | PostgreSQL URL including credentials and database, without query parameters. Use verified TLS for remote hosts. Only 127.0.0.1 uses plaintext. |
| APP_ORIGIN | Exact public HTTPS origin without path or trailing slash |
| OIDC_ISSUER | HTTPS issuer with discovery and signed ID tokens |
| OIDC_CLIENT_ID, OIDC_CLIENT_SECRET | Confidential client with client_secret_basic, authorization code flow and S256 PKCE |
| PORT | Loopback port, defaults to 3100 |

Register `${APP_ORIGIN}/api/v1/callback` as the exact redirect URI. Run `npm run build`,
then `npm run migrate` with schema privileges. Use a limited runtime database role for
`npm start`. Production startup has no demo sign-in. Sign-out ends the WalkAbulous session
only. The identity provider may keep its own session.

Before live use restrict provider access, rate-limit login, callback and writes, exclude
cookies, query strings and bodies from logs, and verify encrypted backups and restore.
See the architecture plan for remaining privacy and deployment decisions.

## Step report format

Use comma-separated UTF-8 with a First Name column and at least one YYYY-MM-DD
column. Last Name and Daily Step Goal are optional. Summary columns are ignored.
Imports support files up to 1 MiB, 1,000 people and 50,000 daily cells.

Full names match within the selected team after whitespace and case normalization.
Use consistent, distinct names for different people. Blank cells preserve previous
entries. Overlapping values replace previous counts after confirmation. Existing
goals are retained. New members without a positive goal default to 10,000 steps.

Choose **Set daily goal** on the dashboard to update one walker or all current members.
The leaderboard ranks walkers by fewest misses, then highest total steps. Exact ties share a rank. Walkers without entries are unranked. Each logged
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
