import { describe, expect, it } from 'vitest';
import { analyzeRoutine } from '../conflictEngine';
import { buildProduct } from '../parser';
import { INTERACTIONS, PRODUCT_TIPS, tagsOf } from '../interactions';
import type { Product, ProductCategory } from '../types';

let n = 0;
const make = (name: string, category: ProductCategory, ingredients: string) =>
  buildProduct({ id: `t${n++}`, brand: 'Test', name, category, ingredients, source: 'catalog' });

const bpGel = make('Acne Gel', 'serum_water', 'Water, Benzoyl Peroxide, Carbomer, Glycerin');
const bpWash = make('Acne Wash', 'cleanser', 'Water, Sodium Cocoyl Isethionate, Benzoyl Peroxide, Glycerin');
const retinol = make('Retinol Serum', 'serum_water', 'Water, Glycerin, Retinol, Squalane');
const tretinoin = make('Tretinoin Cream', 'moisturizer', 'Water, Tretinoin, Cetearyl Alcohol, Glycerin');
const adapalene = make('Adapalene Gel', 'serum_water', 'Water, Adapalene, Carbomer, Propylene Glycol');
const hq = make('Hydroquinone 4%', 'serum_water', 'Water, Hydroquinone, Glycerin, Sodium Metabisulfite');
const dapsone = make('Dapsone Gel', 'serum_water', 'Water, Dapsone, Diethylene Glycol Monoethyl Ether, Carbomer');
const vitC = make('Vitamin C Serum', 'serum_water', 'Water, Ascorbic Acid, Glycerin, Tocopherol, Ferulic Acid');
const nia = make('Niacinamide Serum', 'serum_water', 'Water, Niacinamide, Zinc PCA, Glycerin');
const scrub = make('Walnut Scrub', 'cleanser', 'Water, Juglans Regia Shell Powder, Glycerin, Cocamidopropyl Betaine');
const spf = make('Daily Sunscreen', 'sunscreen', 'Water, Zinc Oxide, Caprylic/Capric Triglyceride, Glycerin');
const spfFoundation = make('Skin Tint SPF 30', 'foundation_concealer', 'Water, Titanium Dioxide, Glycerin, Iron Oxides');

const run = (ps: ReturnType<typeof make>[], slot: 'am' | 'pm' = 'pm') => analyzeRoutine(ps, slot);
const find = (ps: ReturnType<typeof make>[], badge: string, slot: 'am' | 'pm' = 'pm') => run(ps, slot).conflicts.find((c) => c.shortBadge === badge);

describe('ingredient pairs in a routine', () => {
  it('flags benzoyl peroxide with tretinoin or retinol, not with adapalene', () => {
    expect(find([bpGel, tretinoin], 'OXIDIZES')?.severity).toBe('danger');
    expect(find([bpGel, retinol], 'OXIDIZES')?.severity).toBe('danger');
    expect(find([bpGel, adapalene], 'OXIDIZES')).toBeUndefined();
  });

  it('softens a pair when one of them rinses off', () => {
    const c = find([bpWash, retinol], 'OXIDIZES');
    expect(c?.severity).toBe('caution');
    expect(c?.explanation).toMatch(/rinses off/);
  });

  it('flags staining pairs', () => {
    expect(find([bpGel, hq], 'STAINS')?.severity).toBe('danger');
    expect(find([bpGel, dapsone], 'STAINS')?.severity).toBe('danger');
  });

  it('flags two retinoids', () => {
    expect(find([retinol, adapalene], 'DOUBLED UP')?.severity).toBe('caution');
  });

  it('leaves myths and good pairs alone', () => {
    // Only the pair checks: the routine-level ones (no SPF, missing steps) aren't about the pair.
    const pairs = (ps: ReturnType<typeof make>[], slot: 'am' | 'pm') => run(ps, slot).conflicts.filter((c) => c.productBId);
    expect(pairs([vitC, nia], 'am')).toEqual([]);
    expect(pairs([nia, retinol], 'pm')).toEqual([]);
  });

  it('counts a scrub only in a rinse-off product, and still flags it with a retinoid', () => {
    expect(tagsOf(scrub).has('scrub')).toBe(true);
    expect(tagsOf(make('Cream', 'moisturizer', 'Water, Juglans Regia Shell Powder, Glycerin')).has('scrub')).toBe(false);
    expect(find([scrub, retinol], 'OVER-EXFOLIATION')).toBeDefined();
  });

  it('shows usage tips without lowering the score', () => {
    const r = run([spf, spfFoundation], 'am');
    const tip = r.conflicts.find((c) => c.title === 'Sunscreen + SPF makeup');
    expect(tip?.info).toBe(true);
    expect(r.compatibilityScore).toBe(100);
    const bleach = run([bpGel]).conflicts.find((c) => c.shortBadge === 'BLEACHES');
    expect(bleach?.info).toBe(true);
    expect(run([bpWash]).conflicts.find((c) => c.shortBadge === 'BLEACHES')).toBeUndefined();
  });
});

describe('the interaction table', () => {
  it('is well formed', () => {
    const ids = new Set<string>();
    for (const r of [...INTERACTIONS, ...PRODUCT_TIPS]) {
      expect(ids.has(r.id), r.id).toBe(false);
      ids.add(r.id);
      expect(r.why.length).toBeGreaterThan(20);
      expect(r.fix.length).toBeGreaterThan(10);
      for (const s of r.sources) expect(s).toMatch(/^https:\/\//);
    }
    for (const r of INTERACTIONS) expect(r.a.length && r.b.length).toBeTruthy();
  });

  it('backs every "avoid" with strong evidence and a source', () => {
    for (const r of INTERACTIONS.filter((x) => x.verdict === 'avoid')) {
      expect(r.evidence, r.id).toBe('strong');
      expect(r.sources.length, r.id).toBeGreaterThan(0);
    }
  });
});

describe('sensitive-skin fragrance note', () => {
  const mk = (id: string, category: Product['category'], rawIngredients: string[]) =>
    ({ id, brand: 'T', name: id, category, baseType: 'water', activeGroups: [], rawIngredients, pillingRiskScore: 0 }) as unknown as Product;
  const skin = { skinType: 'normal', sensitive: true, concerns: [], experience: 'some', wearsMakeup: true, minimal: false } as never;
  const notes = (ps: Product[], slot: 'am' | 'wash', s = skin) =>
    analyzeRoutine(ps, slot, undefined, { skin: s }).conflicts.filter((c) => c.shortBadge === 'FRAGRANCE ALLERGEN');

  it('notes a strong allergen in a leave-on product, only for sensitive skin, at no score cost', () => {
    const conc = mk('conc', 'foundation_concealer', ['water', 'dimethicone', 'hydroxycitronellal', 'amyl cinnamal']);
    const n = notes([conc], 'am');
    expect(n).toHaveLength(1);
    expect(n[0].info).toBe(true);
    expect(n[0].explanation).toContain('hydroxycitronellal');
    expect(notes([conc], 'am', { ...(skin as object), sensitive: false } as never)).toHaveLength(0);
  });

  it('skips rinse-off products and ordinary fragrance, and covers hair leave-ins', () => {
    expect(notes([mk('sh', 'shampoo', ['water', 'butylphenyl methylpropional'])], 'wash')).toHaveLength(0);
    expect(notes([mk('m', 'moisturizer', ['water', 'fragrance', 'linalool'])], 'am')).toHaveLength(0);
    const li = notes([mk('li', 'leave_in', ['water', 'isoeugenol'])], 'wash');
    expect(li).toHaveLength(1);
    expect(li[0].explanation).toContain('hairline');
  });
});
