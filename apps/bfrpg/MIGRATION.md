# Data migration

Stored characters and games carry `schemaVersion` (3). A document is migrated when it is opened. `settings.version` stays at 2.6 until the second release described in [AGENTS.md](../../AGENTS.md) "Planned work". To bring everything over at once, without spending the daily Firestore quota (all from `apps/bfrpg`; the live steps use a service account in `./service-account.json`):

1. `npm run backup` reads every character and game once (one read each) into `firestore-backup-<timestamp>.json`.
2. `npm run audit-backup -- <file>` and `npm run rehearse-migration` (`BACKUP=<file>` for the real data) use no production reads or writes. The first works from the file. The second runs in the emulator and also checks that a second run does nothing.
3. `npm run migrate -- --backup <file>` is a dry run. Then `--write --only users/<uid>/characters/<id>` for one document, `--write --limit 200` for batches, then `--write`.

The scripts run directly with `node scripts/x.ts`, like stonetop's. So every `src/` file they reach (through `src/services/migrateDocuments.ts` and the sample data) imports by relative path with its `.ts` extension, and JSON with `with { type: 'json' }`. A `@/` import there breaks `npm run migrate`.

A document already current costs nothing. One that migrates costs 1 read and 1 write (a transaction that skips it if it changed since the backup, then writes only the changed fields). `--verify` adds 1 read to check it. A document that would not fit its schema is refused and left alone. A run can be stopped and resumed: finished documents are remembered next to the backup file.
