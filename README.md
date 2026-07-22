# Zanidatamab mBC HEOR Programme — Live Tracker

A single-page, static programme tracker for the Zanidatamab mBC HEOR programme,
built by **Pharmacoevidence (PCE)** as a capability demonstrator. It is a
companion to the PCE utility report, survival report and Total Cost of Care
applet, and shares their look, passphrase gate and file structure.

> **All figures are simulated.** Every status, budget, date, owner and risk in
> this tracker is illustrative dummy data. Nothing here is real client,
> contract or trial information.

## Run it locally

No build step. Either open `index.html` directly in a browser, or serve the
folder (recommended, mirrors GitHub Pages exactly):

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. Repository **Settings → Pages → Build and deployment**: set *Source* to
   **Deploy from a branch**, choose `main` and `/ (root)`, and save.
3. The tracker publishes at `https://<user>.github.io/<repo>/` within a minute
   or two. All paths are relative, so no configuration is needed.

The only runtime network call is the Chart.js CDN (jsDelivr) for the burn
chart. If that CDN is unreachable, the page, KPIs and Gantt still render and a
simplified built-in burn chart is shown instead.

## Passphrase

- **Default passphrase:** `zani-tracker-2026`
- The passphrase itself is never stored in the code — only its SHA-256 hash,
  in the `CONFIG` object at the top of `assets/app.js`. A successful entry
  sets a `sessionStorage` flag, so the gate is remembered for the browser
  session.

### Change the passphrase

Compute the SHA-256 of your new passphrase and paste it into
`CONFIG.passHashSHA256` in `assets/app.js`:

```bash
printf '%s' 'your-new-passphrase' | shasum -a 256
```

(or in a browser console:
`crypto.subtle.digest('SHA-256', new TextEncoder().encode('your-new-passphrase')).then(b => console.log([...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')))`)

### Security disclaimer — read this

The gate is **obfuscation, not security**. This is a static site: the full
HTML, data and hash are delivered to every visitor, and a determined person
can bypass a client-side check. It keeps casual eyes out; it does not protect
confidential data. For real access control put the site behind an
authenticating layer, e.g.:

**Cloudflare Access (recommended)**
1. Add your domain (or a `*.pages.dev` / custom subdomain fronting the site) to Cloudflare.
2. In **Zero Trust → Access → Applications**, add a self-hosted application
   for the tracker's hostname/path.
3. Create an Access policy (e.g. *Allow → Emails ending in `@yourclient.com`*,
   or named email addresses with one-time PIN).
4. Cloudflare then challenges every visitor **before** any page bytes are
   served — the content never reaches unauthenticated users.

Alternatives: Netlify password protection (paid tier), or a private repository
with GitHub Enterprise Cloud Pages access control.

## Updating status each reporting cycle

All programme data lives in **`assets/data.js`** (`window.PCE_DATA`) — the
schema is documented in a comment at the top of that file. Each reporting
cycle is one self-contained snapshot under `cycles` (the demo ships with
`current`, Week 14, and `previous`, Week 10). To publish a new cycle:

1. Copy the latest snapshot, update `week`, `lastUpdated`, block `complete` /
   `spentK`, deliverable statuses, milestone `done` flags, risks and the
   `burn.actual` series.
2. Commit and push — GitHub Pages redeploys automatically.

RAG statuses are **computed, not hand-set**: schedule variance (elapsed% vs
complete%), budget variance (spent% vs complete%) and dependency flags roll up
per block and to the programme headline. The thresholds are in
`CONFIG.thresholds` in `assets/app.js`.

## File structure

```
index.html          — page shell (gate + dashboard)
assets/styles.css   — PCE suite styling tokens
assets/app.js       — CONFIG, gate, RAG engine, SVG Gantt, renderers
assets/data.js      — simulated programme data (edit this each cycle)
assets/logo.svg     — PCE wordmark placeholder
```

---

*Illustrative preview — simulated status data — Pharmacoevidence.*
