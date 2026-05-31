# Site Pulse — `.app` website

Marketing landing page for **Site Pulse**, an uptime, performance, and SSL
monitoring product. Built as a fast, dependency-free static site that's ready to
deploy to any host (or a `sitepulse.app` domain).

## Contents

| File          | Purpose                                              |
| ------------- | ---------------------------------------------------- |
| `index.html`  | Single-page site: hero, features, how-it-works, stats, pricing, FAQ, footer |
| `styles.css`  | Design system + responsive layout (dark theme)       |
| `script.js`   | Sticky header, mobile nav, scroll reveals, animated heartbeat chart |
| `favicon.svg` | Pulse-line favicon                                   |

## Run locally

It's plain HTML/CSS/JS — just open the file or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy

Any static host works (Netlify, Vercel, GitHub Pages, Cloudflare Pages, S3).
There's no build step.

> **`.app` note:** the `.app` TLD is on the HSTS preload list, so it is
> **HTTPS-only**. Make sure your host serves the site over TLS — plain `http://`
> will not load in browsers.

## Customising

- Brand colors and spacing live in the `:root` block of `styles.css`.
- Copy, pricing, and FAQ content are all inline in `index.html`.
- No external JS dependencies; only the Google Fonts stylesheet is fetched.
