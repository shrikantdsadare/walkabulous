# WalkAbulous architecture

**Approved design baseline** [64288d0](https://github.com/shrikantdsadare/walkabulous/commit/64288d0d9cf690a0e0572ff7c9caebad55ae7114)

## Running today

The dashboard at `/` runs in one browser. Vite builds the app. Data stays on the current
origin and browser profile. Anyone with that profile can see all teams. This mode has no account boundary,
synchronization or backup. Use the local version for a single organizer.

```mermaid
flowchart LR
  App[App and useTeams] --> Teams[Members and step log]
  App --> Reports[CSV validation and preview]
  App --> Dashboard[Metrics, charts and missed days]
  App --> Local[localTeams adapter]
  Local --> Browser[(walk-pack.v1)]
```

- Each feature exposes its UI through its own index. Features receive data and callbacks
  from the app. Shared types, name normalization and modal UI live in `src/shared`.
- [useTeams](../src/app/hooks/useTeams.ts) coordinates navigation, edits and save results.
  [localTeams](../src/app/storage/localTeams.ts) owns decoding, validation and writes.
  A missing store opens a synthetic sample. Invalid data fails closed. A write compares
  the last raw snapshot with storage and returns saved, conflict or unavailable.
  Simultaneous tabs can still race between the comparison and write.
- The [report calculation](../src/shared/utils/metrics.ts) derives the leaderboard,
  daily shortfalls and chart buckets from the same records. The app stores only the inputs.
  Theme preference is local and independent of the team snapshot.

## Account teams today

The Node service also serves `/account`. Its React feature uses the private team API.
Copying a browser team requires an explicit account import. The two modes share theme
preference. An account can own many teams and each team has exactly one owner.

- Fastify handles OpenID Connect authorization code flow with PKCE, nonce, state and signed
  ID tokens. Login attempts expire after ten minutes. PostgreSQL stores hashed session
  identifiers with an eight-hour lifetime. The production cookie is Secure and HttpOnly.
- Read `GET /api/v1/session` first. Send its non-credential `sessionTag` as `X-Session-Tag`
  for roster requests and logout. This prevents an old tab writing under a replacement
  session. Mutations also require the configured origin and `X-Walk-Pack: 1`.
- The [initial migration](../server/migrations/001_roster.sql) and [routes](../server/teams/index.ts)
  cover team list, creation, detail, rename and walker creation and updates with goals.
  The [daily entries migration](../server/migrations/002_entries.sql) adds manual logging.
  The [import migration](../server/migrations/003_imports.sql) adds preview metadata and receipts.
  Existing installations must rerun `npm run migrate` before starting the new version.
  Revisions protect existing teams. [Setup instructions](../README.md#account-teams) cover
  the temporary demo and production configuration.

### Account reporting

The React dashboard and [report API](../server/reports/index.ts) use the same
[calendar and metrics code](../src/shared/utils/metrics.ts). React works from the
authenticated team snapshots held in memory, so changing a filter or opening a missed-day
dialog reads the same revision as the chart. Refresh to see edits from other sessions.
List and save responses include the full history for the returned teams. Measure response
size and switch to paginated history before onboarding large accounts.

Under `/api/v1/teams/{teamId}` the current API supports these operations.

| Request | Fields and response |
| --- | --- |
| PATCH /entries | Send revision and 1–1,000 unique entries with walkerId, date and steps. Null clears a cell. The request limit is 128 KiB. |
| PATCH /goals | Send revision, goal and walkerId. An explicit null walkerId updates all current members. |
| GET /report | Send day (YYYY-MM-DD), period (Day, Week, Month, Year) and optional walkerId as query parameters. Returns current, previous, standings and revision. |
| GET /walkers/{walkerId}/misses | Send day and period. Returns logged misses newest first, individual and total shortfalls, and revision. |

Report queries load only the corresponding date ranges, including the previous period for
comparison. Miss detail queries also restrict the walker. Writes return the updated team
after a single revision increment. A stale revision returns 412 and the UI preserves the
draft for comparison. Invalid batches fail as a whole.

## Target shared version

Use this design when organizers need access on multiple devices or want to invite others.
Keep the approved React screens. Add one same-origin Node.js TypeScript API and one PostgreSQL
database. A single transaction can protect an entire import, including roster updates.
Keep synchronous requests at the existing import limits. Revisit background jobs only if
measured processing times exceed the hosting request budget.

```mermaid
flowchart LR
  Browser[React app] -->|HTTPS and session cookie| API[WalkAbulous API]
  API -->|Sign in| ID[Identity provider]
  API --> Access[Team authorization]
  Access --> Commands[Teams, goals, entries and imports]
  Access --> Queries[Period reports and missed days]
  Commands --> DB[(PostgreSQL)]
  Queries --> DB
```

### Access and privacy

Future collaboration keeps the creator as owner. Only an owner may invite or
remove users. Editors can manage walkers, steps, goals and imports. Viewers can read
the team dashboard including names and individual daily results. Keep invitations off
until the organizer confirms that level of visibility. A CSV row never grants access.

Use an established identity provider and server-side sessions with Secure, HttpOnly,
SameSite cookies. Check request origin and CSRF protections on mutations. Authorize each
request against the requested team and scope every database operation to that team.
Keep reports out of shared caches, logs and analytics. Log operation IDs, outcomes and
counts. Require encrypted transport, encrypted backups and a tested restore before live use.
Decide retention, deletion and hosting region before collecting real data on a server.

### Data model

| Table | Key and constraints | Purpose |
| --- | --- | --- |
| accounts | id, unique (issuer, subject) | Login identity |
| teams | id, name, revision | Team and concurrency boundary |
| team_access | (team_id, account_id), role | Explicit owner, editor or viewer grant |
| walkers | (team_id, id), unique (team_id, normalized_name) | Display name and current daily goal from 1 to 999999 |
| daily_entries | (team_id, walker_id, day), composite foreign key to walkers | Calendar DATE, integer steps from 0 to 999999, source, editor and update time |
| import_receipts | (team_id, operation_id) | Request digest, actor, applied revision and counts for retries |

Use server-issued IDs. Keep account IDs separate from walker IDs. Distinguish people
with identical names using an agreed qualifier before import. Retain IDs when renaming.
A previously used name needs explicit confirmation if it no longer matches a walker.

Calendar dates represent the report's day, independent of device timezone. Weeks start
Monday. A missing row is unreported. A zero is recorded. Goal changes recalculate all
historical periods using the current goal. Updating everyone affects current walkers only.
A miss is a recorded count strictly below the goal. Sum positive daily shortfalls without
offsetting them against surplus steps. Average and hit rate use logged walker-days.

### API boundary

Base path `/api/v1`. List accessible teams or create one at `/teams`. Scope the following
operations under `/teams/{teamId}`. Keep selected team, theme and filters on the device.

| Operation | Contract |
| --- | --- |
| GET /report | Accept ISO day, period and optional walker ID. Return current and previous metrics, chart buckets, whole-team standings and revision. |
| GET /walkers/{id}/misses | Same day and period. Return date, walked steps and shortfall, newest first, plus total deficit. |
| POST /walkers, PATCH /walkers/{id} | Create or edit a walker with team-scoped name validation. |
| PATCH /goals | Apply a validated goal to one walker or explicitly to all current walkers. |
| PATCH /entries | Atomically save a batch of walker IDs, dates and counts. Null removes a record. Zero is valid. |
| POST /imports/preview, POST /imports/commit | Validate normalized data, confirm affected walkers and apply the approved changes. |

Return a team revision with reads. For existing teams require the expected revision on writes.
Lock the team row, recheck authorization and revision, validate all edits, apply the batch
and increment the revision in one transaction. On stale input return 412, retain the draft
and require refresh and review. Re-fetch a report when its detail view has a newer revision.
Return 422 with field or row errors for invalid input. No partial writes.

### Import and migration

The [import endpoints](../server/imports/index.ts) accept normalized JSON up to 2 MiB.
The browser enforces the original 1 MiB CSV limit. See the [request types](../src/shared/imports.ts)
for the payload. The preview token doubles as the operation ID. PostgreSQL stores its
digest, the owner, team, payload digest and expiry. Unconfirmed previews expire in 15
minutes and a later preview prunes expired rows. Committed retries return the original
receipt and the current team. A fully unchanged import preserves the team revision and
manual edit metadata. A stale preview requires a refresh and new review.

Local copies can include people without recorded days. The browser separates added
members from built-in sample IDs and splits large teams into independent batches.
The client reconciles the receipt, each submitted cell and effective goals against
the returned team. It never deletes local data. Retry state lives in the open tab.

The [restore test](../server/imports/restore.integration.test.ts) exercises a logical
round trip of synthetic rows into a fresh migrated cluster, excluding sessions and
pending previews. A deployment still needs an encrypted backup and recovery drill
with the hosting provider. Rate-limit bulk operations before public access.


1. Parse the file in the browser. Accept up to 1 MiB, 1,000 people and 50,000 daily cells.
   Ignore summary columns. Send only names, goals and dated values to the authorized API.
   Independently enforce payload, count and schema limits on the server.
2. Match normalized names within one team. Reject duplicate names and invalid dates.
   Preview new walkers, existing IDs and changes to existing values, including manual edits.
   Blank cells preserve entries. Existing goals stay unchanged. The current fallback for new
   walkers without a positive goal is 10,000.
3. Bind preview to actor, team, revision, payload and expiry using a server-issued token.
   Revalidate the resubmitted data on confirmation. Save entries and receipt atomically.
   A retry with the same operation ID and payload returns the receipt after authorization.
   Reject reuse with a different payload. Discard file contents after processing.
4. Offer explicit opt-in migration from the existing browser. Exclude synthetic records.
   Review any real data mixed into the sample team separately. Reconcile walker counts,
   dated entries, goals and totals before offering local cleanup. Preserve originals on failure.

## Delivery sequence

1. **Complete** — Isolate browser persistence and protect the approved behavior with tests.
2. **Complete** — Implement a private owner-only team and roster with sign-in, migrations,
   revision checks and cross-team access tests. Keep the local prototype available separately.
3. **Complete** — Add manual entries, bulk goal changes and read-only reports. Move the pure calculation code to a
   shared domain module and run the same synthetic fixtures against both implementations.
4. **Complete** — Add preview and commit, opt-in migration and restore tests. Exercise concurrent edits,
   duplicate submissions, rollback, missing days and mismatched team IDs before inviting users.
