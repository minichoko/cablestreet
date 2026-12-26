# Cable Street Raiders — item-specific Pidgeon Points (v2)

The existing lore site is preserved. `raiders.html` is linked from the lore site, and Raiders links back.

## Points rule

Balances are **per raid + character + item**, not per character or raid alone:

- A reservation import gives **+5** to each distinct character/item pair in that week's batch.
- If a character reserves the same item twice in one CSV, it is counted once.
- A character reserving two different items in the same week gains +5 on each item.
- A loot award zeros *only the recipient's balance for the awarded item in that raid*.
- The other items belonging to that character, all other characters, and other raids retain their points.
- Awards and reservations are replayed by date; on a shared date reservations are processed before awards (as no event time is available).
- Item and character names are matched case-insensitively (Unicode normalized) after trimming spaces. Ensure consistent naming between both exports; no item ID crosswalk is implemented.
- Each raid can receive one reservation batch per date. Import history can be removed and recalculated.

For example, Onyxia / Pidgeon / Headpiece = 15, Onyxia / Pidgeon / Ring = 10. Awarding Pidgeon the Headpiece sets Headpiece to 0; Ring remains 10 and other raids are unchanged.

## CSV files

Reservations: `Character,Item` (one row per soft-reserved item). Loot: `Character,Item,Date`, Date optional if a date is selected during import.

The importer also recognizes several aliases for these column names, including `Player`, `Name`, `Reserved Item`. The precise current Softres.it export column layout has **not** been verified; if the export has different structure/fields, transform it to the example format or send a sample for an adapter. If Softres.it provides a list of multiple items in one cell, that needs a deliberate splitting/matching rule and isn't assumed here.

## Shared Firestore database setup (required before shared syncing works)

This ZIP includes working Firebase client integration, but **no Firebase project credentials**: this means by default it runs in browser-local mode. No live database has been connected or deployed.

1. In https://console.firebase.google.com/ create or select a Firebase project and register a **Web app**.
2. Turn on **Cloud Firestore** and **Authentication > Sign-in method > Email/Password**.
3. Paste the web app configuration object into `firebase-config.js` (replace `null`). Web configuration keys are public identifiers; **never paste service account or private admin keys**.
4. Copy the complete contents of `firestore.rules` to the project's Firestore **Rules** tab and publish. **IMPORTANT:** These rules intentionally allow the public to read `raiders_batches`, while only enabled Raiders admins may write. If the project has unrelated collections and custom rules, merge these collection-specific rules carefully rather than replacing your existing policy indiscriminately.
5. Create an Authentication user for each admin using Firebase Console (do not create public sign-ups). Find each user's **UID** in Authentication > Users. In Firestore console, manually create the document `raiders_admins/<UID>` containing boolean `enabled: true`. That is how the admin allowlist works; browsers cannot grant admin roles to themselves.
6. Add your actual GitHub Pages or hosting domain to Authentication's **Authorized domains** list. Host via HTTPS. Upload the updated files and refresh.
7. On Raiders, public visitors can read standings; authorized admins can sign in to upload weekly CSV batches and loot, remove batches, and export a JSON backup. Listeners update visitor standings automatically.

There is no need to change the existing lore admin authentication to test the Raiders admin first. Integration with the lore admin is a separate task.

## Cautions and limitations

- Previous local v1 backups **cannot be upgraded automatically**. They contain reservations without item names. This version uses a new localStorage key so the older data is not deleted. Reimport reservations from item-level source CSVs.
- Local mode records stay on one browser and are not shared. Once Firebase is configured, the page uses **only** the Firestore collection, not the local records. Export local JSON and reimport original source CSVs if you want to migrate.
- Shared restore is intentionally not offered, because bulk re-upload could duplicate awards/points. Deleting and re-importing records is protected by Firebase rules.
- Firestore has a per-document size limit. CSV files are capped at 350 KB and imports at 1,000 rows, but large imported documents may still exceed the Firestore limit. Split those imports (loot is straightforward; reservation imports need different dates or a future batch ID mechanism).
- Reservations use the selected weekly date and loot awards use the CSV date or selected default. A loot import earlier than a reservation import will be processed earlier regardless of upload time.
- Reservation imports now use a fixed Firestore document ID per raid/week, and identical loot imports use a content fingerprint. Firestore creation-only rules prevent duplicate document IDs from being overwritten. This does not prevent altered or overlapping loot files from being imported twice, or tampering by a permitted administrator; use admin coordination and consider a server-side transaction gateway before production loot decisions.
- Firestore documents containing exported character and item names are **publicly readable** by design. Do not upload private roster notes, passwords, or other sensitive fields.
- Firebase SDK loads from Google’s hosted CDN; internet access and correct Firebase configuration are required in shared mode.

## Files

- `raiders.html`: public dashboard plus administrator login and import interface
- `raiders.js`: point ledger calculation, CSV import, backup, and Firebase adapter
- `firebase-config.js`: empty config to fill with Firebase web app settings
- `firestore.rules`: sample collection security rules
- `examples/softreserve-example.csv`, `examples/loot-example.csv`: import templates

## Audit notes (December 2026)

- Item points are computed from dated events, not stored as editable balances.
- Identical loot-import files (regardless of record order and case/spacing) get a deterministic ID; duplicate uploads are rejected in shared mode. Different files with overlapping awards may still double-count loot events, so verify imports.
- Invalid loot dates now fail loudly rather than silently using the default date.
- Public Firestore reads intentionally expose guild character names and their awarded items. Do not upload personal information.
- A real Softres.it export is needed to validate automatic parsing; the sample importer currently expects one character/item per CSV row.
- Firestore rules validate the document envelope, not every nested entry. A trusted server-side import endpoint and stricter data validation are recommended before authoritative use.