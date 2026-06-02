# Handoff — wire the Sitemate marketing site into `site-legend-platform`

This brief is meant to be pasted into a Claude Code session opened on
**`Hippo-coder/site-legend-platform`**. It explains exactly how to drop in the
marketing landing page that was built in the `Hippo-coder/mm3-ltvw` repo.

## Goal

Add the Sitemate marketing landing page to the deployed static site
(`github-repo/`, auto-deployed to Vercel) so it is served at **`/home`**.
The existing full app at `github-repo/index.html` stays exactly where it is
(served at `/`).

## Files to add (4)

Drop these into `github-repo/` — they are already namespaced (`home.*`) so they
will **not** collide with the app's inline CSS/JS:

| New file                    | What it is                                            |
| --------------------------- | ----------------------------------------------------- |
| `github-repo/home.html`     | The marketing landing page (served at `/home`)        |
| `github-repo/home.css`      | Its stylesheet (brand: cream/lime/ink, Fraunces fonts)|
| `github-repo/home.js`       | Sticky header, mobile nav, scroll reveals             |
| `github-repo/favicon.svg`   | Sitemate mark — only add if one isn't already present |

The page already references `home.css` and `home.js` (not `styles.css` /
`script.js`), and its primary CTAs ("Sign in", plan buttons, final
"Book a demo") point to `/` so they hand off into the app.

## Where to get the files

They live in the `mm3-ltvw` repo on branch `claude/site-pulse-app-website-3VgiF`,
under `for-site-legend-platform/github-repo/`. Both repos are owned by the same
account, so from a clone you can grab them with either:

```bash
# Option A — fetch the staged files straight from the other repo
git remote add mm3 <url-of-Hippo-coder/mm3-ltvw>
git fetch mm3 claude/site-pulse-app-website-3VgiF
git checkout mm3/claude/site-pulse-app-website-3VgiF -- for-site-legend-platform/github-repo
mv for-site-legend-platform/github-repo/{home.html,home.css,home.js,favicon.svg} github-repo/
rm -rf for-site-legend-platform
```

```bash
# Option B — just copy the 4 files in by hand if you already have them locally
cp home.html home.css home.js favicon.svg github-repo/
```

(If cross-repo fetch isn't available in the session, copy the file contents in
manually — they're plain static files, no build step.)

## Routing

Vercel serves static `.html` without the extension, so `github-repo/home.html`
is reachable at `/home` automatically — no config change needed. Confirm there's
no existing `vercel.json` rewrite that would shadow `/home`; if there is, add a
clean route to `home.html`.

## Optional cross-link

To send app users to the marketing page, add a link to `/home` somewhere in
`github-repo/index.html` (e.g. footer or about). Not required for deploy.

## Verify, commit, push

```bash
# Quick local check
python3 -m http.server 8000 --directory github-repo
# visit http://localhost:8000/home  -> marketing page
# visit http://localhost:8000/       -> existing app (unchanged)
```

Then commit just the new files and push — pushing to `github-repo/` triggers the
Vercel auto-deploy described in the platform's CLAUDE.md.

## Notes

- `.app` is HSTS-preloaded (HTTPS-only) — Vercel already serves over TLS, so fine.
- Brand name isn't finalised across the bundle ("SiteMate" / "Site Pulse" /
  "Plan and Construct"); this page uses **Sitemate**. Swap if you settle on another.
