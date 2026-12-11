/**
 * Search suggestions from Open Beauty Facts (ODbL), built into the site as
 * public/obf-index.json by scripts/build-obf-index.py. Only brand, name and
 * barcode are in it: a picked product's ingredients are fetched by barcode.
 */
import type { Area } from '../engine/types';

export interface ObfEntry {
  code: string;
  brand: string;
  name: string;
  /** Countries it's sold in that we label (CA, US, UK, FR, DE, KR, JP). */
  countries: string[];
  hair: boolean;
  /** Lower-case brand + name without accents, for matching. */
  hay: string;
}

/** Lower-case, accents removed, punctuation as spaces. */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}%+]+/gu, ' ').trim();

let loading: Promise<ObfEntry[]> | null = null;

/** Loads the list once (about 350 KB over the network); later calls reuse it. */
export function loadObfIndex(): Promise<ObfEntry[]> {
  loading ??= fetch(`${import.meta.env.BASE_URL}obf-index.json`)
    .then((r) => (r.ok ? r.json() : { products: [] }))
    .then((d: { products: [string, string, string, string][] }) =>
      d.products.map(([code, brand, name, tags]) => {
        const t = tags.split(' ').filter(Boolean);
        return { code, brand, name, countries: t.filter((x) => x !== 'h'), hair: t.includes('h'), hay: fold(`${brand} ${name}`) };
      }),
    )
    .catch(() => {
      loading = null; // try again next time (e.g. was offline)
      return [];
    });
  return loading;
}

/**
 * Products whose brand + name contain every word typed. Ranked: brand starts
 * with the first word, sold in Canada/US, and matches the tab (hair or skin).
 */
export function searchObf(index: ObfEntry[], query: string, area: Area, limit = 25): ObfEntry[] {
  const terms = fold(query).split(' ').filter(Boolean);
  if (!terms.length || terms.join('').length < 2) return [];
  const hits: { e: ObfEntry; score: number }[] = [];
  for (const e of index) {
    if (!terms.every((t) => e.hay.includes(t))) continue;
    const brand = fold(e.brand);
    const score =
      (brand.startsWith(terms[0]) ? 4 : 0) +
      (e.countries.includes('CA') ? 2 : 0) +
      (e.countries.includes('US') ? 1 : 0) +
      ((area === 'hair') === e.hair ? 2 : 0) +
      // Whole-word matches beat matches inside a word.
      terms.filter((t) => ` ${e.hay} `.includes(` ${t} `)).length;
    hits.push({ e, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.e.name.length - b.e.name.length).slice(0, limit).map((h) => h.e);
}
