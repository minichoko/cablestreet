# Cable Street — GitHub comparison and release review

Review date: 2026-12-26.

## Connected repository

`minichoko/cablestreet`, default branch `main`. The repository currently has only the old `Cable_Street_Installable_Website/` folder containing `index.html`, `sw.js`, `manifest.webmanifest`, `README.md`, and two icons. Its public `index.html` is the earlier dark design with an 11-character heroes listing, no Raiders page, and the original v1 service worker. It is not the current storybook release.

The repository has no root `index.html` in the checked tree. Whether Netlify publishes its nested folder depends on the external Netlify build/publish settings and has NOT been verified here.

## Source package checked

Starting point: `Cable_Street_Prelaunch_Audited.zip`. The present release retains Lore storybook, 12 chapters, and the separate Raiders interface with item-specific Pidgeon Points.

## Changes made in this local follow-up

- Updated the Lore page description so it no longer advertises a removed Hall of Heroes feature.
- Removed unused CSS selectors `.admin-heroes`, `.person`, and `.hero-name` from the Lore page.
- Updated the web manifest theme color to better match the leafy storybook theme.

## Remaining deployment and safety checks

1. Replace the legacy nested site using the correct Netlify publish directory or set the publish directory to the repository root and upload all release files there. Do not retain both competing site roots unintentionally.
2. Do not expose Firestore write access until admin accounts and rules are verified against actual unauthorized users.
3. Test real Softres.it CSV exports: column names, duplicate item reservations, multiple awards, dates and cross-raid separation.
4. Firebase mode requires a real `firebase-config.js` and rules deployment; the config in this release is only a placeholder.
5. Import deduplication is not sufficient against *overlapping but non-identical* loot CSV files. A server-side transaction or normalized award ID would be safer for production.
6. Verify a Netlify staging deployment on desktop/mobile and offline; no live-browser or Firebase end-to-end testing was performed for this follow-up.
7. Code-based HTML templates remain relatively monolithic (Lore index ~80 KB); later refactor into separate content data, CSS, JS and a dedicated story editor. Avoid disruptive refactoring immediately before launch.

## GitHub connection status

Read access succeeded. Creating a branch returned HTTP 403 (Resource not accessible by integration), so **no GitHub commit, pull request or live deployment was created**. Grant the GitHub app write permissions to the repository or upload this ZIP through GitHub manually.