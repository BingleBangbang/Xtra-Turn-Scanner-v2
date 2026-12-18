# Xtra Turn MTG Scanner — navigation fix

This build fixes the iPhone Safari tab navigation by defining navigation in `index.html` itself, using explicit button actions and the native `hidden` attribute. It also bumps the service-worker cache to v3 and uses network-first fetching for the app shell so GitHub Pages updates are not trapped behind stale cached JavaScript/CSS.

## Update your existing GitHub repository

1. Open the repository `binglebangbang/Xtra-Turn-Scanner`.
2. Replace the existing `index.html`, `app.js`, `styles.css`, and `sw.js` with the four files in this folder. Keep `manifest.json` as it is.
3. Commit the changes to `main`.
4. Wait for GitHub Pages to finish deploying.
5. In iPhone Safari, open the website, then reload. If it still shows the old build, open Settings > Safari > Advanced > Website Data, find `github.io`, and remove that site data; then reopen the website. This may clear locally stored collection data, so export any cards first.

The card collection storage key is unchanged (`xtra-turn-mtg-stock-v1`) so existing stock should remain when only the app cache is refreshed. Removing Safari website data can erase that local stock.
