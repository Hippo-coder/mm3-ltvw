# Sitemate — marketing website

Marketing landing page for **Sitemate**, the AI-powered back office for
Australian residential builders. It turns site chatter (voice or text) into
priced variations, one-tap client approvals, and draft Xero invoices —
with a tribunal-ready audit trail behind every step.

Built as a fast, dependency-free static site, ready to deploy anywhere.

## Contents

| File          | Purpose                                                          |
| ------------- | --------------------------------------------------------------- |
| `index.html`  | Single-page site: hero, pipeline, features, who-it's-for, stats, pricing, FAQ, footer |
| `styles.css`  | Brand design system + responsive layout                          |
| `script.js`   | Sticky header, mobile nav, scroll reveals                        |
| `favicon.svg` | Sitemate mark                                                    |

## Brand

Tokens match the product's design language:

- **Cream** `#f7f4ef` (background) · **Lime** `#c5ef4a` (accent) · **Ink** `#1a1917`
- Fonts: **Fraunces** (serif display), **Figtree** (sans), **DM Mono** (mono)

These live in the `:root` block of `styles.css`.

## Run locally

Plain HTML/CSS/JS — open the file or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy

Any static host works (Vercel, Netlify, Cloudflare Pages, GitHub Pages, S3).
There's no build step.

> **`.app` note:** the `.app` TLD is HSTS-preloaded, so it is **HTTPS-only**.
> Make sure your host serves the site over TLS.

## Customising

- Brand colors, spacing, and fonts: the `:root` block in `styles.css`.
- Copy, pricing, and FAQ content: inline in `index.html`.
- No external JS dependencies; only the Google Fonts stylesheet is fetched.
