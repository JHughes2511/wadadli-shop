# Wadadli.shop

The online shop for **Wadadli Studio New York**. It costs $0 a month to run:

| Part | Service | Free limit |
|---|---|---|
| Website and backend | Cloudflare Pages + Pages Functions | 100,000 backend requests a day; site pages unlimited |
| Database (orders, customers, products) | Cloudflare D1 | 5 GB |
| Payments | Zelle (no fees), matched to orders automatically | — |
| Zelle auto-matching | Cloudflare Email Routing + Email Worker | free |
| Shipping labels (optional) | Shippo | 30 labels a month, then about 7¢ a label, plus postage |
| Sign-in codes and order emails (optional) | Resend | 3,000 emails a month |
| Photo uploads from the admin (optional) | Cloudflare R2 | 10 GB |

## How payment works

1. A customer checks out and gets an order code, like `WAD-1042`, plus your Zelle details.
2. They send the total with Zelle and put the code in the memo.
3. Chase emails you "You received money with Zelle". A Gmail filter forwards it to the shop.
4. The shop reads the alert. If the code and amount match, the order is marked **Paid** and the customer's order page updates on its own.
5. Anything that doesn't match (wrong amount, no code) shows under **Payments → Needs a look** in the admin, where you match it with one click.

Only alerts signed by Chase are trusted, so someone can't fake a payment email. Unpaid orders are held for 48 hours (you can change this), then closed.

## What's where

```
public/            the website (what visitors load)
  index.html       page template (Kith-style layout)
  js/app.js        storefront logic: shop, product pages, bag, checkout, account, Points
  js/dc.js         small runtime that renders the template (uses Preact, vendored)
  admin/           admin portal at /admin
  img/             product shots, photos, logos
  data/            starting catalog, used only if the database isn't connected
functions/api/     the backend (all /api requests)
functions/media/   serves photos uploaded in the admin
lib/               shared code: pricing, Zelle alert reader, database helpers, email, Shippo
db/schema.sql      database tables
db/seed.sql        starting products and content (generated; see below)
email-worker/      Cloudflare Email Worker that reads Zelle alerts
scripts/           catalog.mjs (starting catalog) and build-data.mjs
tests/             automated tests (npm test)
```

## Setup, one step at a time

You need Node.js 20+ on your computer for the commands below (or let Claude Code run them).

```
npm install
npx wrangler login        # opens Cloudflare in your browser
```

### 1. Create the database

```
npx wrangler d1 create wadadli-shop
```

Copy the `database_id` it prints into `wrangler.toml`, then load the tables and starting catalog:

```
npm run db:init
```

### 2. Create the site on Cloudflare Pages

In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git**, pick `JHughes2511/wadadli-shop`.

- Build command: leave empty
- Build output directory: `public`

Every push to `main` then updates the site. The first address is `wadadli-shop.pages.dev`.

In the Pages project, go to **Settings → Bindings** and add a **D1 database** binding named `DB` pointing at `wadadli-shop` (if it isn't picked up from `wrangler.toml`).

### 3. Add the secrets

In the Pages project: **Settings → Variables and Secrets**. Add these as **Secrets**:

| Name | What to put |
|---|---|
| `ADMIN_PASSWORD` | the password you'll use at `/admin` |
| `SESSION_SECRET` | any long random text (e.g. 40 random letters and numbers) |
| `ZELLE_INGEST_SECRET` | another long random text; the email worker uses the same one |

Redeploy, then open `/admin` and sign in. In **Settings**, set your Zelle email or phone, shipping price, pickup and the ship-from address.

### 4. Turn on Zelle auto-matching

Your domain (wadadli.shop) needs to be on Cloudflare for this step (see step 8).

1. Deploy the email worker:
   ```
   cd email-worker && npm install
   npx wrangler secret put ZELLE_INGEST_SECRET     # same value as step 3
   npx wrangler deploy
   ```
   Set `SHOP_URL` in `email-worker/wrangler.toml` to your shop's address first.
2. In Cloudflare: **your domain → Email → Email Routing**. Turn it on, then add a route: `pay@wadadli.shop` → **Send to a Worker** → `wadadli-zelle`.
3. Gmail will send a confirmation email to `pay@wadadli.shop`. To receive it, set `FORWARD_TO` in `email-worker/wrangler.toml` to your own email (add that email under Email Routing → Destination addresses first) and redeploy the worker. You can remove it afterwards.
4. In Gmail: **Settings → Forwarding** → add `pay@wadadli.shop` and confirm with the code.
5. In Gmail, create a filter: **From** `chase.com`, **Subject** `You received money with Zelle` → **Forward to** `pay@wadadli.shop`.
6. Test: send yourself $1 with memo `WAD-TEST`. It should appear under **Payments** in the admin.

If an alert ever doesn't come through, paste its text under **Payments → Paste a bank alert**.

### 5. Turn on sign-in and order emails (optional)

Needed for Wadadli Points sign-in. Create a free account at resend.com, add and verify `wadadli.shop`, create an API key. Add to the Pages project:

- Secret `RESEND_API_KEY`
- Variable `MAIL_FROM` = `Wadadli Studio <hello@wadadli.shop>`
- Variable `ADMIN_EMAIL` = where to get new-order notices (optional)
- Variable `SEND_ORDER_EMAILS` = `true` to email customers when their order is placed, paid, shipped or ready

### 6. Turn on shipping labels (optional)

Create a free Shippo account, add a payment method for postage, copy the **live** API token (or a test token while trying it). Add it to the Pages project as secret `SHIPPO_API_KEY`. In the admin, open a paid order → **Get label rates** → **Buy** → **Print label**. The tracking number is saved and shown to the customer.

Without Shippo you can still type a tracking number when you mark an order shipped.

### 7. Photo uploads from the admin (optional)

```
npx wrangler r2 bucket create wadadli-images
```

Uncomment the `[[r2_buckets]]` lines in `wrangler.toml` (or add an R2 binding named `IMAGES` in the Pages settings). Photos uploaded in the admin are resized and served from `/media/…`.

Without this, add photos to `public/img/` in the repo and type their path in the admin.

### 8. Point wadadli.shop at the new site

Do this when you're ready to switch from GoDaddy:

1. In Cloudflare: **Add a domain** → `wadadli.shop` → Free plan. Cloudflare shows two nameservers.
2. In GoDaddy: **Domains → wadadli.shop → DNS → Nameservers → Change** → enter Cloudflare's two nameservers. The domain stays registered with GoDaddy; only where it points changes.
3. In the Pages project: **Custom domains → Set up a domain** → `wadadli.shop` (and `www.wadadli.shop`).

Before switching, check GoDaddy for any email on the domain (MX records) and copy those records into Cloudflare so email keeps working.

## Day to day

- **Orders**: `/admin` → Orders. Paid orders show a red count. Ship (buy label or type tracking) or mark ready for pickup.
- **Products**: change prices, mark sizes sold out, add photos, add new items, set Coming soon / Hidden.
- **Diary & community**: add diary entries, community photos and Instagram handles.
- **Customers**: points balances and adjustments, email list download, "notify me" requests.

## Working on the code

```
cp .dev.vars.example .dev.vars
npx wrangler d1 execute wadadli-shop --local --file=db/schema.sql
npx wrangler d1 execute wadadli-shop --local --file=db/seed.sql
npm run dev               # http://localhost:8788  (admin password from .dev.vars)
npm test
```

`scripts/catalog.mjs` is only the starting catalog. After launch, products live in the database and are edited in the admin. Run `npm run data` after changing it to regenerate `public/data/*.json` and `db/seed.sql`.

The repo is public: never commit `.dev.vars`, API keys, customer data or the licensed Cochin font files.
