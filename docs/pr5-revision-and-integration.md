# PR #5: revision and integration contract

## Save requests

`loadCurrentSchoolSnapshot()` returns `snapshot` and the same row's `revision`.
The rendered form carries that revision through `SnapshotSaveRequest`:

- `{ operation: 'replace_school', expectedRevision: number | null, snapshot }`
- `{ operation: 'update_personal', expectedRevision: number, patch: { certification } | { thesis } }`

`null` means the form read no row; it is not a wildcard. The server derives user ID from
`auth.getUser()`, validates the request, compares the submitted version with the row,
and repeats that version in the UPDATE's `user_id` + `revision` predicate. Initial
INSERT's primary-key conflict is also a conflict result. No DB schema/RLS changes.

School replacement updates only `snapshot`; persisted personal requirements survive.
Personal updates merge one validated field with the current personal JSON and update
only `personal_requirements`. Both increment the existing graduation row revision
and update its timestamp. The unrelated course/activity tables use their own contract.

Success returns the normalized saved record and new revision. Conflict re-reads the
same authenticated user's latest row. The cards update, but editing state is retained:
re-import requires explicit confirmation before resubmitting at the latest revision;
personal fields retain their selection with explicit retry/cancel. A failed write
never clears clipboard text, preview edits, or the stored cards.

## UI

No row: first import. Saved row: cards and top-right '다시 가져오기'.
Cancel returns to cards; successful import closes the editor. The import editor pins
its opening revision despite Server Action revalidation. Existing card order/modal
components and common school evaluator remain intact.

## B/D integration

- Keep `src/app/(workspace)/graduation/page.tsx` server load, authenticated user key,
  and `initialRevision` prop when combining layouts.
- `src/lib/graduation/server.ts` remains the graduation persistence boundary.
- The home and graduation pages both use `loadCurrentSchoolSnapshot()` and the same
  school evaluator. Keep the home `snapshot`/`snapshotStatus` props.
- B CourseProvider and D ActivityProvider may wrap the shared workspace layout,
  but must preserve route auth protection, profile load and account isolation.
- B manual course totals and D personal HEXA records are separate from the school
  snapshot baseline; do not sum them blindly or replace its source/date.
- Keep the real account's missing-data state; demo offers/records belong only in /demo.
- Current provider APIs are per-user data providers, not a replacement for the
  graduation save action's operation + expectedRevision contract.

## Validation scope

Regression suite covers sequential stale tabs, overlapping writes and competing first
inserts, single-field personal updates, preservation on replacement, failure/conflict
input retention and first/re-import/cancel/success transitions. Repository tests use a
CAS-capable fake; React integration tests use jsdom and stub Server Actions.
Real signed-in JWT/HTTP, two physical browser tabs and logout/relogin E2E remain
unverified in this cloud checkout (no test credentials or local .env.local copied).
The migrations and existing RLS were not changed or reapplied.
