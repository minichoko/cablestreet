IMPORTANT: For the current per-item Raiders version and Firebase setup, read README_RAIDERS.md first.

# Cable Street — installable website (PWA)

This folder contains the ready-to-host app. Upload **all files together** to a static HTTPS host, maintaining the folder structure. The hosting URL is the shareable link for your guild.

- `index.html`: complete Lore storybook with 12 chapters
- `manifest.webmanifest`: home-screen app name, colors and icons
- `sw.js`: service worker for offline access
- `icons/`: install icons

## Install on a phone
Android Chrome: open hosted site, then browser menu → Install app (or use the Install Cable Street button when visible).
iPhone Safari: open hosted site, Share → Add to Home Screen.

## Daily stories
The home page cycles through **existing** chapters daily, beginning November 1, 2026. It does not generate new stories or send notifications. Publishing additional chapters requires updating `index.html` and redeploying.

## Important
PWA installation and offline reading require hosting over HTTPS (or localhost for testing). Opening the HTML file from a local file path does not enable those capabilities.
The work is an unofficial Warcraft fan project.

## Stories-only Lore edition
The Hall of Heroes and character tagging were intentionally removed. The former tagging-only `admin.html` no longer ships with the website. Remove it from the hosting repository if it still exists.

## Raiders / Pidgeon Points

`raiders.html` is a separate guild tool linked from the Lore site's top navigation. It includes Onyxia, Barrows Deep, and Mount Hyjal tabs, name/item search, CSV reservations and loot imports, complete character event history, batch removal, and JSON backup/restore. Host `raiders.js` alongside all the other files.

**Points rules:** Balances are tracked separately for each character, item, and raid. A qualifying weekly soft reservation adds +5 to that specific combination; a loot award resets only the recipient's balance for that same item in that raid. See README_RAIDERS.md for the current import conventions and shared-database setup.

**CSV formats:** Reservation export: at least `Name` (or `Character` or `Player`), with optional other columns such as `Class` and `Items`. Loot upload: `Character,Item,Date`; Date is optional and defaults to the chosen date. CSV accepts quoted commas in fields. DD/MM/YYYY dates are supported. Verify column names and characters before confirming.

**IMPORTANT — Firebase is not connected yet:** Raiders supports browser-local testing and a Firestore-backed shared mode, but the live Firebase project must be set up and `firebase-config.js` populated before shared syncing works. Firestore rules must be deployed. A server-side transaction/import gateway is recommended before using points for consequential loot decisions. Do not treat local mode as shared.

**Redeployment:** For existing installs, the cache version has been bumped to v10. The `/_redirects` route maps `/raiders` to `/raiders.html` on Netlify. GitHub Pages supports `/raiders.html` directly but not Netlify `_redirects`.

## Lore update: Stories only
The Hall of Heroes and the full character-tagging system have been removed from the Lore website. The old tagging-only `admin.html` has been removed. This change does not remove any named characters appearing naturally in story text. The Raiders page and data model are unchanged.