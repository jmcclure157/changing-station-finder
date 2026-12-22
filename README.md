# changy · Changing Station Finder

A mobile-friendly web app that helps parents find a clean baby changing station nearby, check whether a restaurant has one before booking, and read or leave cleanliness reviews.

## What it does

- **Accounts, no email needed**: first visit asks only for your kid's name and home zip code ("Where can I change Rocky?", and the map starts at your zip when location is off). The first time you add a place or review, an account is made quietly for your phone (Supabase anonymous sign-in). In Settings you can optionally add an email (no password, just a link) to keep the account across phones, and sign back in later with an emailed link.
- **Privacy**: your kid's name stays on your phone only; it is never sent to the database (accounts keep just the zip). A plain-language privacy page lives at `public/privacy.html` (linked from the welcome screen and Settings).
- **Real nearby stations**: places tagged with a baby changing table in [OpenStreetMap](https://wiki.openstreetmap.org/wiki/Key:changing_table). In the US (plus Alaska, Hawaii and the edges of Canada and Mexico) they come from our own copy saved with the site, refreshed every Monday and on every deploy by `npm run osm:snapshot`, so phones never wait on the busy public Overpass servers. Elsewhere, or if the copy is missing, the app asks Overpass live: it tries backup servers if one is slow and remembers the last results for each area. Drag the map and tap **Search this area** to look elsewhere.
- **Open now**: places show "Open now · Today 11am–10pm" and the full week in their details, and the **Open now** filter hides places that are closed or whose hours we don't know. Hours come free from OpenStreetMap's `opening_hours`: for OpenStreetMap places directly, for a business picked while adding a place (saved with it), and for built-in and older parent-added places through `osm/hours.json`, found by the weekly snapshot. Google Places has more complete hours but needs a billing account; it's the upgrade path if coverage is thin.
- **Likely spots and no restroom blocks**: stores of big chains that nearly always have a changing table (Target, Walmart, Chick-fil-A, Costco, Whole Foods and others in `LIKELY_BRANDS`, `src/data/osm.ts`) show as **Likely has one** until a parent reviews them. Standalone public restrooms (park or roadside toilet buildings) are left out; restrooms mapped indoors are kept.
- **One-tap confirm**: every place asks "Is there a changing table here?" Yes / No. Each parent's latest answer counts once (`checks` table, totals in the `check_totals` view). A yes majority shows **Confirmed by N parents**; a no majority marks the place as having no table.
- **Found online**: `src/data/seeds.ts` lists DFW places whose changing tables are published (venue pages, DFWChild guides), each with its source link and date. `npm run seeds:geocode` (run at deploy) finds their coordinates with Photon and saves `osm/seeds.json`.
- **Business search**: type a restaurant or store name in the search box. Places already in the app are filtered in the list; below it, **More places** shows matching businesses from [Photon](https://photon.komoot.io) (free OpenStreetMap search, no key). Tap one to add what you know about it, already filled in.
- **Map**: smooth vector map from [OpenFreeMap](https://openfreemap.org) (free, no key), drawn with MapLibre and recolored to match the app in `src/lib/mapStyle.ts`. Browsers without WebGL fall back to plain OpenStreetMap tiles.
- **Known places list** (`src/data/known.ts`): spots we've confirmed, shown to everyone. Includes places confirmed to have **no** changing table, which only appear when you search for them by name, so you can check a restaurant before booking.
- **Search and filters**: by name, place type, which restroom it's in (women's, men's, family), and minimum cleanliness rating.
- **Station pages**: baby friendliness and cleanliness in diapers, a warning if visitors found the table broken, what's stocked, tips, where the info came from, and directions.
- **Diaper ratings**: each review rates the place's **baby friendliness** (high chairs, room for a stroller, welcoming staff) and the changing table's **cleanliness**, each from 1 to 5 diapers, plus "was it working?" and an optional comment.
- **Add a place**: tap **+**, tap the map where it is, and say whether it has a changing table.
- **Install it like an app**: changy. can live on your home screen and opens even with no signal (see below).
- **Send feedback**: Settings → **Send feedback**. No account needed; an email or phone number is optional.
- **Report a problem**: on any place, tap **Report a problem** (table gone or broken, wrong info, duplicate, inappropriate, something else) with an optional note, or tap **Report** on a single review. Reports go to the `reports` table and can't be read through the app; Josh sees them in the Supabase dashboard → Table editor → `reports`.

## Put it on your phone's home screen

No app store needed. Open https://jmcclure157.github.io/changing-station-finder/ and:

- **iPhone / iPad (Safari)**: tap **Share** (the square with an arrow), then **Add to Home Screen**. Settings shows the same steps.
- **Android (Chrome)** or **desktop Chrome/Edge**: open Settings and tap **Install app**, or use the browser menu → **Install app** / **Add to Home screen**.

It opens full screen with the changy. icon. The app itself is kept on the phone by a small service worker (`pwa/sw.js`, built into `dist/sw.js` by the plugin in `vite.config.ts`), so it opens without signal; map tiles, nearby places and reviews still need a connection and are never cached by it. Page loads always try the network first, so a new deploy shows up on the next visit. The icons in `public/` are drawn by `node pwa/render-icons.cjs` (needs Playwright).

## Reading feedback

Feedback from Settings goes into the `feedback` table in Supabase (`supabase/migrations/20261221192600_feedback.sql`). Anyone can send it, but nobody can read it through the app's API. To read it: Supabase dashboard → **Table editor** → **feedback** (sort by `created_at` to see the newest). Each row has the message, the optional contact, and the page it was sent from. In offline mode (no Supabase) it is saved in the browser under `csf.feedback.v1`.

## Backend (Supabase)

Accounts, profiles, parent-added places and reviews live in a Supabase project (see `src/config.ts`). The schema and row-level security rules are in `supabase/migrations/`: everyone can read places and reviews, only signed-in parents can add them, and people can only edit their own. The publishable key in `src/config.ts` is meant to be public.

To run fully offline with browser storage instead (no accounts), start with `VITE_SUPABASE_URL= VITE_SUPABASE_PUBLISHABLE_KEY= npm run dev`.

**Supabase dashboard settings:**
- Authentication → Sign In / Providers: turn on **Allow anonymous sign-ins** and **Allow manual linking** (lets a parent add an email to their phone's account later).
- Authentication → URL Configuration: Site URL `https://jmcclure157.github.io/changing-station-finder/`, plus `http://localhost:5173/**` under Redirect URLs for local development, so emailed links come back to the app.

### Spam protection (optional, off until you set it up)

Since parents never give an email, a bot could make lots of throwaway accounts. The app can run an invisible [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) check before it makes an account or sends a sign-in link; real parents normally see nothing. It is **off** while the site key in `src/config.ts` is empty. To turn it on, **in this order**:

1. Make a free Cloudflare account → **Turnstile** → **Add widget**. Hostnames: `jmcclure157.github.io` (and `localhost` for local testing). Widget mode: **Invisible**. You get a **site key** and a **secret key**.
2. Put the **site key** in `TURNSTILE_SITE_KEY` in `src/config.ts` (or set `VITE_TURNSTILE_SITE_KEY` at build time) and deploy. The site key is public, so it is fine in the repo.
3. Only **after** that deploy is live: Supabase → Authentication → **Attack Protection** → enable **CAPTCHA protection**, provider **Turnstile**, and paste the **secret key** there. Never put the secret key in the repo.

Order matters: if Supabase starts requiring a CAPTCHA before the app sends one, new accounts and sign-in links stop working.

### Adding a known place

Add an entry to `KNOWN_STATIONS` in `src/data/known.ts` with a stable `id`, name, address and coordinates. Set `hasTable: false` for a place that does **not** have one.

## Link preview

When the link is shared (iMessage, WhatsApp, Facebook, Slack), the preview uses the title, description and Open Graph tags in `index.html` and the image `public/og-image.png` (1200x630). To change the picture, replace that file with another 1200x630 PNG of the same name (keep it under ~300 KB); apps cache previews, so a new image can take a while to show up.

## Use it online

Every push to `main` runs the tests and deploys to GitHub Pages: https://jmcclure157.github.io/changing-station-finder/

## Run it locally

Requires Node 20+.

```bash
npm install
npm run dev        # open the printed http://localhost:5173 link
```

To try it on your phone on the same Wi-Fi: `npm run dev -- --host` and open the "Network" URL. (Browsers only share location over HTTPS or localhost, so "Near me" may not work over the LAN address.)

## Other commands

```bash
npm test           # unit + component tests (Vitest)
npm run build      # type-check and production build into dist/
npm run lint       # oxlint
```

## Stack

React 19 + TypeScript + Vite, Leaflet + MapLibre with OpenFreeMap vector tiles (no API key needed), Vitest + Testing Library.

## Ideas for next steps

- Shared backend and accounts so reviews are public
- Photos with reviews, "last checked" freshness, and reporting broken tables
