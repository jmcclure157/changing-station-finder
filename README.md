# Changing Station Finder 🚼

A mobile-friendly web app that helps parents find a clean baby changing station nearby, check whether a restaurant has one before booking, and read or leave cleanliness reviews.

## What it does (v0.1)

- **Map + list of nearby stations**, sorted by distance once you share your location.
- **Search and filters**: by name (check a restaurant before you reserve), place type, which restroom it's in (women's, men's, family), and minimum cleanliness rating.
- **Station pages**: average cleanliness, a warning if visitors found the table broken, what's stocked (liners, wipes, trash, sink), tips, and directions.
- **Reviews**: 1–5 star cleanliness rating, "was it working?" and an optional comment.
- **Add a station**: tap **+**, tap the map where it is, fill in the details.

> **Note:** this first version stores everything in your browser (`localStorage`), so reviews aren't shared between people or devices yet. The five places it starts with are made-up samples labelled "(sample)". All storage goes through the `DataStore` interface in `src/data/store.ts`, so a shared backend (e.g. Supabase) can be swapped in without UI changes.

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

React 19 + TypeScript + Vite, Leaflet with OpenStreetMap tiles (no API key needed), Vitest + Testing Library.

## Ideas for next steps

- Shared backend and accounts so reviews are public
- Pull existing changing-table data from OpenStreetMap (`changing_table=yes`)
- Photos with reviews, "last checked" freshness, and reporting broken tables
- Installable PWA for quick access on the go
