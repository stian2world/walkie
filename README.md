# Walkie 走走 — walk + talk

A phone web app for walking around NYC with your saved places:

One screen: **today's plan**.

- Add places from your saves (nearest first, with photos, prices and why they're worth it), by tapping or by voice ("something sweet", "add Lysée").
- Walkie orders the day, tells you which PATH to catch, when you'll be home and about how much it costs.
- The route is drawn on the map: walking legs follow real streets (Mapbox Directions), PATH and subway legs are dashed.
- While you walk, saved places on today's way pop up (Look / + Today / Not now). "Google Maps ↗" on a place opens directions.
- English and Chinese, voice or tap.

## Files

```
index.html            the app (open this)
img/places/           photos for the places near 23rd St
manifest.webmanifest  "Add to Home Screen" name + icon
icons/                app icons
walk/                 app code + styles
data/                 saved places, PATH timetable, subway trips, map shapes
vendor/               MapLibre map library (works offline)
netlify.toml          Netlify settings
settings.js           your Mapbox token goes here
```

## Deploy

Upload **everything in this folder** (keep the sub-folders) to the root of a GitHub repo connected to Netlify. Open the Netlify URL on your phone in Safari (GPS + microphone need https), then Share → Add to Home Screen.

## Photo credits

Photos in `img/places/` were collected from the web (restaurant sites, press and review pages,
Madison Square Park photo by Joe Lengeling / AIA New York, MoMath) for a class demo only.
They are labelled "Photos: web" in the app. Replace them with your own photos before any public or commercial use.

## Mapbox token (for the route lines)

1. Sign up at https://account.mapbox.com/ (free, no credit card).
2. On the account page, copy the **Default public token** (starts with `pk.`).
3. Paste it into `settings.js` → `mapboxToken: 'pk.…'`, then upload again.
   (Quick test without editing files: open `your-site.netlify.app/?mapbox=pk.…` once — the phone remembers it.)
4. Safer: in Mapbox → Tokens, add your Netlify address under "URL restrictions" so the token only works on your site.

Without a token, Walkie uses the free OpenStreetMap walking router instead.

## Font
Walkie title uses **Fredoka** (SIL Open Font License, fonts/Fredoka-OFL.txt), bundled in fonts/.
