# VAULT
Static site, no build step. Open index.html, or deploy the folder to Vercel, Netlify, Render (static) or GitHub Pages.

- projects.js: the published collection. `pinned:true` puts a project on the front page and as a labelled project in the network (first 6); the rest live in the archive book and show as dots
- network.js: the floating network
- glow-cursor.js: React Bits GlowCursor, ported to plain JavaScript (settings at the bottom)
- app.js: behaviour; styles.css: design

## Limits
Edits made in the browser live in localStorage: one browser, one device, roughly 5 MB.
Once you have edited in a browser, that saved copy overrides projects.js there
(use "Back up or restore" > "Reset to original collection" to return to the file).
To publish changes for every device: copy the backup, then set
window.VAULT_PROJECTS = <pasted backup>; in projects.js and redeploy.
There is no authentication: visitors can edit only their own browser's copy.
