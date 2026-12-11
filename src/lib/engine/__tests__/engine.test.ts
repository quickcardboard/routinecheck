import { describe, expect, it } from 'vitest';
import { analyzeRoutine, autoSortRoutine } from '../conflictEngine';
import { buildProduct, classifyBaseType, parseIngredientList, pillingScore } from '../parser';
import { seedById, SEED_PRODUCTS } from '../../../data/seedProducts';
import type { Product } from '../types';

const p = (id: string) => {
  const prod = seedById(id);
  if (!prod) throw new Error(`missing seed ${id}`);
  return prod;
};
const badges = (routine: Product[], slot: 'am' | 'pm' = 'pm') =>
  analyzeRoutine(routine, slot).conflicts.map((c) => c.shortBadge);

describe('parser', () => {
  it('normalizes messy label text', () => {
    const list = parseIngredientList(
      'INGREDIENTS: Aqua/Water/Eau, Titanium Dioxide (CI 77891), Glycerin*, Niacinamide 10%,\nDimethi-\ncone. May contain: CI 77491',
    );
    expect(list).toEqual(['water', 'titanium dioxide', 'glycerin', 'niacinamide', 'dimethicone']);
  });

  it('does not split on commas inside parentheses', () => {
    expect(parseIngredientList('Water, Fragrance (Parfum, Linalool), Glycerin')).toEqual([
      'water',
      'fragrance',
      'glycerin',
    ]);
  });

  it('fixes OCR typos when fuzzy matching is on', () => {
    expect(parseIngredientList('Water, Dimethicane, Cyclopentasil0xane', { fuzzy: true })).toEqual([
      'water',
      'dimethicone',
      'cyclopentasiloxane',
    ]);
  });

  it('does not treat 3-O-ethyl ascorbic acid as pure L-AA', () => {
    const prod = buildProduct({ brand: 'x', name: 'y', ingredients: 'Water, 3-O-Ethyl Ascorbic Acid, Glycerin' });
    expect(prod.activeGroups).toEqual(['vitamin_c_derivative']);
  });

  it('ignores lactic acid used as a trace pH adjuster', () => {
    const ings = 'Water, Glycerin, Butylene Glycol, Propanediol, Panthenol, Allantoin, Betaine, Trehalose, Carbomer, Xanthan Gum, Phenoxyethanol, Lactic Acid';
    expect(buildProduct({ brand: 'x', name: 'y', ingredients: ings }).activeGroups).not.toContain('aha');
  });

  it('classifies base types (Rule Set 1)', () => {
    expect(classifyBaseType(['water', 'glycerin', 'niacinamide'])).toBe('water');
    expect(classifyBaseType(['water', 'cyclopentasiloxane', 'glycerin'])).toBe('silicone');
    expect(classifyBaseType(['squalane', 'jojoba seed oil', 'tocopherol'])).toBe('oil');
    expect(classifyBaseType(['petrolatum', 'mineral oil', 'ceresin'])).toBe('oil');
    expect(classifyBaseType(['silica', 'talc'])).toBe('anhydrous');
  });

  it('scores film-formers (0–3, capped)', () => {
    expect(pillingScore(['water', 'glycerin'])).toBe(0);
    expect(pillingScore(['water', 'sodium hyaluronate', 'carbomer', 'xanthan gum', 'polyvinyl alcohol'])).toBe(3);
  });

  it('guesses categories for scanned products', () => {
    const cat = (s: string) => buildProduct({ brand: 'x', name: 'y', ingredients: s }).category;
    expect(cat('Water, Sodium Laureth Sulfate, Cocamidopropyl Betaine')).toBe('cleanser');
    expect(cat('Water, Homosalate, Avobenzone, Glycerin')).toBe('sunscreen');
    expect(cat('Water, Cyclopentasiloxane, Titanium Dioxide, CI 77491')).toBe('foundation_concealer');
    expect(cat('Squalane, Tocopherol')).toBe('serum_oil_anhydrous');
  });
});

describe('spec test cases', () => {
  it('(a) water primer over silicone sunscreen flags pilling', () => {
    const r = analyzeRoutine([p('silicone-spf'), p('water-primer')], 'am');
    expect(r.conflicts.some((c) => c.severity === 'pilling_warning' && c.title.includes('Silicone under Water'))).toBe(true);
  });

  it('(b) L-Ascorbic Acid + Copper Peptides flags inactivation', () => {
    const r = analyzeRoutine([p('vitc-serum'), p('copper-serum')], 'am');
    const c = r.conflicts.find((x) => x.shortBadge === 'INACTIVATES');
    expect(c?.severity).toBe('caution');
  });

  it('(c) Retinol + Glycolic Acid flags barrier risk', () => {
    expect(badges([p('glycolic-toner'), p('retinol-serum')])).toContain('BARRIER RISK');
  });

  it('(d) auto-sort orders Cleanser → Toner → Water Serum → Oil → Moisturizer → Sunscreen → Primer → Foundation', () => {
    const shuffled = ['water-foundation', 'mineral-spf', 'squalane-oil', 'gel-cleanser', 'silicone-primer', 'barrier-cream', 'hydrating-toner', 'ha-serum'].map(p);
    expect(autoSortRoutine(shuffled).map((x) => x.category)).toEqual([
      'cleanser', 'toner_essence', 'serum_water', 'serum_oil_anhydrous', 'moisturizer', 'sunscreen', 'primer', 'foundation_concealer',
    ]);
  });
});

describe('routine order analyzer', () => {
  it('flags skincare applied over sunscreen as SPF dilution', () => {
    expect(badges([p('gel-cleanser'), p('chemical-spf'), p('gel-cream')], 'am')).toContain('SPF DILUTION');
  });

  it('flags oil before water serum as blocked absorption', () => {
    expect(badges([p('squalane-oil'), p('ha-serum')])).toContain('BLOCKED ABSORPTION');
  });

  it('flags skincare over makeup', () => {
    expect(badges([p('water-foundation'), p('gel-cream')], 'am')).toContain('WRONG ORDER');
  });

  it('flags a cleanser that is not first', () => {
    const r = analyzeRoutine([p('gel-cream'), p('gel-cleanser')], 'pm');
    expect(r.conflicts.some((c) => c.title === 'Cleanser should be first')).toBe(true);
  });

  it('reports at most one order issue per misplaced product (no warning spam)', () => {
    const reversed = autoSortRoutine(['gel-cleanser', 'hydrating-toner', 'ha-serum', 'barrier-cream'].map(p)).reverse();
    const order = analyzeRoutine(reversed, 'pm').conflicts.filter((c) => c.severity === 'order_error');
    expect(order.length).toBe(3);
  });

  it('a correctly ordered, matched routine scores 100', () => {
    const r = analyzeRoutine([p('gel-cleanser'), p('niacinamide-serum'), p('gel-cream'), p('chemical-spf')], 'am');
    expect(r.conflicts).toEqual([]);
    expect(r.compatibilityScore).toBe(100);
  });

  it('warns about a retinoid in the morning and a missing SPF', () => {
    const b = badges([p('gel-cleanser'), p('retinol-serum'), p('gel-cream')], 'am');
    expect(b).toContain('USE AT NIGHT');
    expect(b).toContain('NO SPF');
  });

  it('adapalene does not clash with benzoyl peroxide', () => {
    const adapalene = buildProduct({ brand: 'x', name: 'Adapalene gel', category: 'serum_water', ingredients: 'Water, Carbomer, Adapalene, Propylene Glycol' });
    expect(badges([p('bp-gel'), adapalene])).not.toContain('OXIDIZES');
    expect(badges([p('bp-gel'), p('retinol-serum')])).toContain('OXIDIZES');
  });
});

describe('seed data sanity', () => {
  it('every sample product parses with a known base type', () => {
    for (const s of SEED_PRODUCTS) expect([s.id, s.baseType]).not.toEqual([s.id, 'unknown']);
  });
});
