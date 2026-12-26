# Cable Street — Prelaunch Code Audit (26 December 2026)

## Files reviewed

This audit was carried out against the latest `Cable_Street_Lore_Without_Hall_of_Heroes.zip`. It covers `index.html`, `raiders.html`, `raiders.js`, `firebase-config.js`, `firestore.rules`, `sw.js`, `manifest.webmanifest`, documentation, image/icon assets and example CSVs.

## Corrections made in this release

1. **Duplicate import prevention:** Each reservation week now has a fixed Firestore ID derived from raid and date. Identical loot-import content receives a SHA-256-based ID. Firestore rules allow creation but not replacement of existing batch documents. This closes the obvious multi-admin duplicate reservation race and identical-loot-file repeats. Different files with overlapping loot rows can still bypass this safeguard.
2. **Date validation:** Invalid CSV loot dates raise a visible error instead of silently assigning the default date. The selected import date is also validated.
3. **Input limits:** CSV text is limited to 350 KB, in addition to the existing 1,000-row cap. Very large Firestore documents may still exceed Firebase's size limit.
4. **Safe local deletion:** A failed localStorage save now restores the deleted import in memory rather than pretending the deletion succeeded.
5. **Offline updates:** Reworked the service worker to use network-first strategies for HTML/JS and cache-first for static images. Removed the old behavior of returning homepage HTML in place of unavailable JavaScript or other requests. Firebase configuration is never cached.
6. **Rules:** Firestore create rules now constrain batch identifiers and validate top-level date format and metadata types. They still cannot provide comprehensive nested CSV/entry validation; a server-side import gateway is the stronger production approach.
7. **Docs:** Updated outdated README statements to distinguish local mode from configured shared Firebase mode.

## Tests performed

- Node.js syntax checks on `raiders.js`, `sw.js`, and both inline Lore scripts — passed.
- Direct JavaScript assertions on imported CSV rows, duplicate reservations, character/item isolation, raid isolation, date rejection, date parsing, and deterministic upload IDs — passed.
- Checked both HTML pages for duplicate element IDs and referenced missing local assets — no issues found.
- Confirmed the old `admin.html` is absent, and the public Hall of Heroes/tagging interface is removed.
- ZIP integrity validation — performed on final archive.

## Not yet independently verified

- **Live browser interaction/visual QA:** Headless Chromium is blocked by this environment's administrator policy when opening local or localhost pages; a real browser run after deployment is essential.
- **Firestore live behavior and security rules:** No user's Firebase project is configured here. Rules have not been tested with the Firestore emulator or live admin/public accounts.
- **Softres.it export compatibility:** No real Softres.it export was provided. The importer currently expects one character/item pair per CSV row.
- **Cross-device and offline PWA checks:** Verify after hosting on HTTPS with a connected database.
- **Production security:** Rules authorize trusted admins but don't fully validate every nested item, cannot guard against intentionally altered duplicate awards, and all Raiders records are publicly readable. Use a protected server-side import endpoint and tested backups before relying on this ledger for important loot decisions.
- **Lore administration:** The old tagging admin was intentionally removed. New stories are still updated through website files, not a protected web authoring UI.

## Deployment recommendation

**Ready for staging, not yet approved as an authoritative production loot ledger.** Host the audited ZIP at a test URL, configure Firebase, validate real Softres CSV exports, run the browser checklist and verify admin/public security permissions before inviting the whole guild.