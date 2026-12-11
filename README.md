# RoutineCheck

A mobile-first web app that checks a skincare and makeup routine for:

- **Chemical clashes**, e.g. retinoid + exfoliating acids, Vitamin C + copper peptides
- **Makeup pilling and sliding**, e.g. water-based makeup over silicone sunscreen, a silicone primer under a water-based foundation, face oil under foundation, gel-heavy serums under mineral SPF
- **Layering order mistakes**, e.g. skincare over sunscreen, oil before a water serum, cleanser not first, powder before foundation, anything after setting spray. Includes a one-tap **Auto-Fix Order** button.

Steps cover skincare (cleanser, toner/essence, serums, oils, moisturizer, sunscreen) and a full face of makeup: primer, foundation/concealer, blush/bronzer, setting powder, eye makeup, lip and setting spray. Eye and lip makeup may go anywhere after skincare, and blush and powder in either order; the step type is guessed from the product name (English, Korean, Japanese) and ingredients.

It also has **skin and hair questionnaires** that recommend routines. Every recommended skin routine is checked by the same engine, and a test runs every answer combination.

No AI and no backend: all analysis is deterministic TypeScript running on the phone.

## Adding products

| Method | How it works |
| --- | --- |
| **Scan** (default) | One automatic camera view. A barcode is decoded and looked up in [Open Beauty Facts](https://world.openbeautyfacts.org). At the same time the ingredient list is read continuously with on-device OCR (Tesseract.js, alternating two reading modes and merging frames). It finishes by itself once the list looks real. A barcode that isn't in the database is remembered with its scanned ingredients, so the next scan is instant. Reads **English, Korean (전성분) and Japanese (全成分)** labels: Auto mode tries each language, Korean/Japanese barcodes (880 / 45, 49) pick the language directly, and Korean/Japanese names are translated to standard English INCI (`src/lib/engine/cjkInci.ts`, ~570 names) before anything is saved. |
| Upload photo | Same OCR on a saved photo |
| Search | Built-in library of generic **sample formulas** (`src/data/seedProducts.ts`) |
| Paste | Paste any INCI list from a retailer or brand site |

The label parser handles US "Drug Facts" panels (active + inactive ingredients), `1,2-Hexanediol`, commas the camera misread or dropped, dot leaders and trailing package text, and corrects typos against ~400 known INCI names. Photos never leave the phone. The OCR engine and English model are served from the app itself (`npm run ocr-assets` copies them to `public/ocr/`).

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
