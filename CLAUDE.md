# Notes for Claude Code

Wadadli.shop: the clothing store for Wadadli Studio New York (a sub-label of Wadadli, the Antiguan restaurant at 419 Putnam Ave, Brooklyn). The owner is Jaire. Read README.md for setup and how payments work.

## Ground rules
- **$0 a month.** No Shopify or paid services. Stack: Cloudflare Pages + Pages Functions + D1, Email Routing/Worker, optional Resend, Shippo, R2.
- **Payment is Zelle only**, auto-matched from forwarded Chase alert emails by order code (`WAD-1001`) in the memo plus exact amount. No card processing.
- **The repo is public.** Never commit secrets, `.dev.vars`, customer data, or the licensed Cochin font (the prototype uses EB Garamond until Jaire adds Cochin; plan is a self-hosted licensed file kept out of git, e.g. uploaded to R2).
- Jaire reviews before anything goes out: don't send emails or post anything on their behalf without asking.
- Go one step at a time and explain changes in plain language; Jaire is not a developer.

## Design
- Kith.com mobile layout (header transparent over the hero with white logo; menu left; account + bag right; logo centered and never crowded).
- Original design prototype: Claude artifact "Wadadli.shop — Kith-style redesign" (public). `public/index.html` + `public/js/app.js` were ported from it; keep them in sync with what Jaire approved there.
- Template syntax in `index.html`: `{{holes}}`, `<sc-if value>`, `<sc-for list as>`, `onClick="{{ fn }}"`. Every value comes from `App.renderVals()` in `public/js/app.js`. The runtime is `public/js/dc.js` (Preact). Inputs with `onChange` fire on every keystroke for text-like inputs (including `type="{{…}}"`).
- Routes are clean paths (`/shop/tees`, `/product/mango`, `/order/WAD-1001/<token>`, `/checkout`, `/diary`, `/community`), no `#/` (Jaire's wish). Cloudflare Pages serves index.html for any unknown path because there is no 404.html: don't add one. Old `#/…` links are still read and tidied on load. Browser back / swipe-back must return to the previous page.
- When replacing a picture, save it under a NEW file name (e.g. `-2.jpg`) and update the product's image path in D1: browsers keep `/img/*` for 7 days, so a Cloudflare purge alone doesn't reach visitors who already saw the old one.
- Product shots: `fit: contain, blend: multiply` (white background). Lifestyle photos: `fit: cover` with a `pos` focus point.

## Code map
- `functions/api/[[path]].js` — all API routes (storefront, auth codes, orders, Zelle ingest, admin).
- `lib/pricing.js` — server-side totals (the client `quote()` is only a preview). Points: `w_per_dollar` points = $1 off, whole dollars only.
- `lib/zelle.js` — Chase alert parser + matching rules. `email-worker/worker.js` only trusts DKIM-signed mail from `ALLOWED_DOMAINS` (chase.com).
- `lib/store.js` — DB helpers, settings defaults (`ship_from`/`parcel` are private, never sent to the storefront), order expiry, markPaid (credits points once).
- `public/admin.html` + `public/admin/*.js` — vanilla JS admin portal at `/admin` (no trailing slash; `_redirects` keeps `/admin/` working). `admin.js` = shell, Home, shop pages; `partners.js` = the three partner lists; `util.js` = dates, messages. Pages have `#/…` addresses (`#/makers/12`), so refresh and Back work. `state.dirty` = unsaved typing (never redraw over it). Home's updates feed = `/api/admin/activity` + dated partner notes.
- Admin → Stockists / Manufacturers / Models & Influencers (`public/admin/partners.js`, `/api/admin/partners`): private outreach lists in the D1 `partners` table (created on first use). Contacts and notes stay in D1 only, never in this public repo.
- Manufacturer orders have a type (Production / Sample / Labels / trims), an order number, and items one per line: `25 x Ginger T-Shirt (S 8, M 12, L 5)`. `madeItems()` in partners.js reads those lines for the “What we’ve made” page (`#/makers/made`), so keep that format and use the shop's product names.
- Product `fit` picks the size chart: `over`, `reg`, or `loose` (jeans, `size-jeans.jpg`; size 36 is still missing from the manufacturer's chart).
- Colours: products named `Name, Colour` that share the same `Name` show as colour choices on the product page (e.g. Manifest hoodie: `manifest` = Washed Olive Oil, `manifest-white` = Vintage White).
- Favorites (hearts) are saved in the visitor's browser (`wad:favs` in localStorage), shown at `/favorites`; not tied to accounts yet.
- Desktop hero and hoodie panel show two portrait photos side by side (`.dual1`/`.dual2` in site.css); phones show one.
- Tests: `npm test` (uses Node's built-in SQLite as a D1 stand-in). Run them after every backend change.

## Setup progress (Dec 20, 2026)
- Done: D1 database `wadadli-shop` created and loaded; Pages project live at https://wadadli-shop.pages.dev with the `DB` binding; secrets ADMIN_PASSWORD, SESSION_SECRET, ZELLE_INGEST_SECRET added.
- Done Dec 20: wadadli.shop moved to Cloudflare DNS (still registered at GoDaddy); wadadli.shop and www.wadadli.shop are custom domains on the Pages project. Old GoDaddy site and DNS records removed; only the ENS TXT record kept.
- Deferred until the site is fully ready: README step 3 (shop settings), steps 4–7 (Zelle forwarding, Resend, Shippo, R2).
- Square card payments: Jaire wants to wait; possible later option for international buyers.

## Pre-launch checklist (do when the website is finished, before going public)
Remind Jaire of this list when the site is ready to launch.
- [ ] /admin → Settings: Zelle email or phone (currently blank, so checkout has no Zelle details).
- [ ] Shipping price (placeholder $8) and free-shipping threshold (currently none).
- [ ] Sales tax (placeholder 0%; confirm with accountant).
- [ ] Pickup at 419 Putnam on or off, and the pickup note.
- [ ] Ship-from address (private; used for Shippo labels).
- [ ] Check Admin shows Zelle ingest as ready (confirms ZELLE_INGEST_SECRET).
- [ ] Shipping for posters: $8 flat likely doesn't cover an 18x24 poster tube.
- [ ] Posters: art is 2:3 but sold as 18"x24" (3:4); web files ~75 dpi at that size (print needs ~300). English Harbour poster says Saint John Parish (it's Saint Paul); Jolly Harbour says St. John's (it's Saint Mary). Jaire to confirm.

## Open items (as of Dec 20, 2026)
- Jaire to confirm: Zelle email/phone, flat shipping price (placeholder $8), free-shipping threshold, sales tax (placeholder 0%, check with accountant), whether to offer pickup.
- Jaire creates the Cloudflare setup and Shippo account themselves; secrets are entered in the Cloudflare dashboard.
- Denim product uses `public/img/photos/denim.jpg` (the file uploaded as "Denim.JPG", bridge photo). Confirm with Jaire.
- Cochin font: the CSS uses `Cochin` first, so Apple devices show their built-in Cochin; others get EB Garamond. Jaire's Cochin files (macOS system font and a free-font-site download, both © Linotype/Adobe) are NOT licensed for the web: never add them to the repo or serve them. Serving Cochin to everyone needs a bought web license.
- Prices show in the visitor's currency (lib/currency.js + /api/locale), but payment is Zelle in USD, which needs a US bank account: international buyers can't pay yet.
- Wadadli Points sign-in needs email sending (Resend) before it works.
