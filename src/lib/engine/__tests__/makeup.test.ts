import { describe, expect, it } from 'vitest';
import { analyzeRoutine, autoSortRoutine } from '../conflictEngine';
import { guessCategoryFromName, guessSkinCategoryFromName } from '../parser';
import { seedById } from '../../../data/seedProducts';
import { PRESETS } from '../../../data/presets';
import type { Product } from '../types';

const p = (id: string): Product => {
  const prod = seedById(id);
  if (!prod) throw new Error(`missing seed ${id}`);
  return prod;
};
const run = (ids: string[]) => analyzeRoutine(ids.map(p), 'am').conflicts;
const titles = (ids: string[]) => run(ids).map((c) => c.title);

describe('makeup base layers', () => {
  it('flags a silicone primer under a water-based foundation', () => {
    expect(titles(['silicone-spf', 'silicone-primer', 'water-foundation'])).toContain('Silicone primer under water-based foundation');
  });

  it('matched primer and foundation bases are fine', () => {
    expect(run(['silicone-spf', 'silicone-primer', 'silicone-foundation'])).toEqual([]);
  });

  it('flags face oil as the last layer under foundation', () => {
    const c = run(['chemical-spf', 'squalane-oil', 'water-foundation']);
    expect(c.map((x) => x.shortBadge)).toContain('MAKEUP SLIDE');
  });
});

describe('makeup order', () => {
  it('flags powder applied before foundation', () => {
    expect(titles(['silicone-spf', 'silicone-primer', 'loose-powder', 'silicone-foundation'])).toContain('Foundation / Concealer over setting powder');
  });

  it('flags anything face-makeup after setting spray', () => {
    expect(titles(['silicone-spf', 'silicone-foundation', 'setting-spray', 'powder-blush'])).toContain('Blush / Bronzer after setting spray');
  });

  it('eye and lip makeup can go anywhere after skincare', () => {
    expect(run(['silicone-spf', 'mascara', 'lipstick', 'silicone-primer', 'silicone-foundation', 'powder-blush', 'loose-powder', 'setting-spray'])).toEqual([]);
    expect(run(['silicone-spf', 'silicone-foundation', 'setting-spray', 'lipstick', 'mascara'])).toEqual([]);
  });

  it('powder blush and powder may go in either order', () => {
    expect(run(['silicone-spf', 'silicone-foundation', 'loose-powder', 'powder-blush'])).toEqual([]);
    expect(run(['silicone-spf', 'silicone-foundation', 'powder-blush', 'loose-powder'])).toEqual([]);
  });

  it('cream blush goes on before powder', () => {
    expect(run(['silicone-spf', 'silicone-foundation', 'cream-blush', 'loose-powder'])).toEqual([]);
    expect(run(['silicone-spf', 'silicone-foundation', 'loose-powder', 'cream-blush']).map((c) => c.title)).toEqual(['Cream blush or bronzer over powder']);
  });

  it('flags skincare over eye or lip makeup', () => {
    expect(run(['mascara', 'gel-cream']).map((c) => c.shortBadge)).toContain('WRONG ORDER');
  });

  it('auto-fix produces a clean full-face routine', () => {
    const ids = ['setting-spray', 'lipstick', 'water-foundation', 'loose-powder', 'water-primer', 'gel-cream', 'mascara', 'chemical-spf', 'gel-cleanser', 'powder-blush'];
    const sorted = autoSortRoutine(ids.map(p));
    expect(sorted.map((x) => x.category)).toEqual([
      'cleanser', 'moisturizer', 'sunscreen', 'primer', 'foundation_concealer', 'blush_bronzer', 'powder', 'eye_makeup', 'lip_makeup', 'setting_spray',
    ]);
    expect(analyzeRoutine(sorted, 'am').conflicts.filter((c) => c.severity === 'order_error')).toEqual([]);
  });

  it('the makeup demo preset has pilling and order issues to find', () => {
    const preset = PRESETS.find((x) => x.id === 'makeup-mixup')!;
    const c = run(preset.productIds);
    expect(c.some((x) => x.severity === 'pilling_warning')).toBe(true);
    expect(c.filter((x) => x.severity === 'order_error').length).toBeGreaterThanOrEqual(2);
  });
});

describe('category from product name', () => {
  it.each([
    ['Lash Sensational Mascara', 'eye_makeup'],
    ['Brow Wiz Pencil', 'eye_makeup'],
    ['Eye Primer Potion', 'eye_makeup'],
    ['Matte Revolution Lipstick', 'lip_makeup'],
    ['Juicy Lasting Tint 립 틴트', 'lip_makeup'],
    ['Water Lip Tint', 'lip_makeup'],
    ['Skin Tint SPF 20', 'foundation_concealer'],
    ['Double Wear Foundation', 'foundation_concealer'],
    ['Powder Foundation', 'foundation_concealer'],
    ['Blurring Primer', 'primer'],
    ['메이크업 베이스', 'primer'],
    ['Soft Pinch Liquid Blush', 'blush_bronzer'],
    ['Translucent Loose Setting Powder', 'powder'],
    ['All Nighter Setting Spray', 'setting_spray'],
    ['마스카라', 'eye_makeup'],
    ['化粧下地', 'primer'],
    ['チーク', 'blush_bronzer'],
  ])('%s → %s', (name, cat) => {
    expect(guessCategoryFromName(name)).toBe(cat);
  });

  it('reads skin care steps from the name', () => {
    expect(guessSkinCategoryFromName('Hydrating Facial Cleanser')).toBe('cleanser');
    expect(guessSkinCategoryFromName('UV Clear Face Sunscreen SPF 46')).toBe('sunscreen');
    expect(guessSkinCategoryFromName('Hyaluronic Acid 2% + B5 Serum')).toBe('serum_water');
    expect(guessSkinCategoryFromName('Moisturizing Cream')).toBe('moisturizer');
    expect(guessSkinCategoryFromName('Gokujyun Hydrating Toner')).toBe('toner_essence');
    expect(guessSkinCategoryFromName('Argan Face Oil')).toBe('serum_oil_anhydrous');
    expect(guessSkinCategoryFromName('Mystery Product')).toBeUndefined();
  });

  it('leaves skincare names alone', () => {
    for (const n of ['Eye Cream', 'Hyaluronic Serum', 'Gentle Gel Cleanser', 'Barrier Cream', 'Sunscreen SPF 50']) {
      expect(guessCategoryFromName(n)).toBeUndefined();
    }
  });
});
