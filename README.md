# RoutineCheck

A mobile-first web app that checks a skincare and makeup routine for:

- **Chemical clashes**, e.g. retinoid + exfoliating acids, Vitamin C + copper peptides
- **Makeup pilling risk**, e.g. water-based makeup over silicone sunscreen, gel-heavy serums under mineral SPF
- **Layering order mistakes**, e.g. skincare over sunscreen, oil before a water serum, cleanser not first. Includes a one-tap **Auto-Fix Order** button.

It also has **skin and hair questionnaires** that recommend routines. Every recommended skin routine is checked by the same engine, and a test runs every answer combination.

No AI and no backend: all analysis is deterministic TypeScript running on the phone.

## Adding products

| Method | How it works |
| --- | --- |
| Search | Built-in library of generic **sample formulas** (`src/data/seedProducts.ts`) |
| Barcode | Camera scanning (ZXing) → [Open Beauty Facts](https://world.openbeautyfacts.org) lookup, called from the user's browser |
| Label photo | On-device OCR (Tesseract.js, WebAssembly). Photos are never uploaded. A fuzzy matcher fixes common scan typos. |
| Paste | Paste any INCI list from a retailer or brand site |

The user always confirms the step type and can edit the scanned text before adding.

## Run it

```bash
npm install
npm run dev      # open the printed "Network" URL on your phone (same Wi-Fi)
npm test         # engine + questionnaire tests
npm run build    # static site in dist/ — host on Netlify, Vercel, Cloudflare Pages, etc.
```

The camera (barcode and label scanning) only works over **HTTPS** or on `localhost`, so test scanning on a deployed URL.

## Project layout

```
src/lib/engine/        parser, ingredient dictionary, conflict + order engine (pure TS)
src/lib/recommend/     skin & hair questionnaires
src/lib/scan/          barcode lookup, OCR
src/data/              sample products, viral presets
src/components/        mobile UI
```

## Important caveats

- **Not medical advice.** The rules are conservative general guidance and **should be reviewed by a licensed esthetician or dermatologist** before launch.
- The library contains generic sample formulas, not real branded products. A real product catalog needs sourced, dated ingredient lists.
- Open Beauty Facts coverage is patchy. Label scanning is the fallback.
