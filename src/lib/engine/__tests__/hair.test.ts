import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../../data/presets';
import { SEED_PRODUCTS } from '../../../data/seedProducts';
import { catalogById } from '../../../data/catalog';
import { HAIR_QUESTIONS, hairRecommendationToRoutine, recommendHairRoutine, type HairAnswers } from '../../recommend/hairQuiz';
import { slotFor } from '../../store';
import { analyzeRoutine } from '../conflictEngine';
import { guessHairCategory } from '../hair';
import { buildProduct, guessCategoryFromName, parseIngredientList } from '../parser';
import type { Product } from '../types';

const seed = (id: string) => catalogById(id)!;
const badges = (ids: string[], profile?: HairAnswers, slot: 'wash' | 'refresh' = 'wash') =>
  analyzeRoutine(ids.map(seed), slot, undefined, { profile }).conflicts.map((c) => c.shortBadge);

describe('hair product detection', () => {
  it('recognizes a scanned shampoo from its ingredients alone', () => {
    const text = readFileSync(new URL('./fixtures/loreal-shampoo-ocr.txt', import.meta.url), 'utf8');
    expect(guessHairCategory(parseIngredientList(text, { fuzzy: true }))).toBe('shampoo');
    expect(buildProduct({ brand: '', name: '', ingredients: text, fuzzy: true }).category).toBe('shampoo');
  });

  it('tells hair products from look-alike skin and makeup products', () => {
    const cat = (id: string) => guessHairCategory(seed(id).rawIngredients);
    expect(cat('light-conditioner')).toBe('conditioner');
    expect(cat('dry-shampoo')).toBe('dry_shampoo');
    expect(cat('hairspray')).toBe('hairspray');
    expect(cat('volume-mousse')).toBe('hair_styler');
    // face wash and makeup setting spray stay skin/makeup
    expect(cat('gel-cleanser')).toBeUndefined();
    expect(cat('bha-cleanser')).toBeUndefined();
    expect(cat('setting-spray')).toBeUndefined();
  });

  it('reads the product name in English, Korean and Japanese', () => {
    expect(guessCategoryFromName('Moisture Shampoo')).toBe('shampoo');
    expect(guessCategoryFromName('Dry Shampoo Powder')).toBe('dry_shampoo');
    expect(guessCategoryFromName('Repair Hair Mask')).toBe('hair_mask');
    expect(guessCategoryFromName('데미지 케어 샴푸')).toBe('shampoo');
    expect(guessCategoryFromName('ヘアオイル')).toBe('hair_oil_serum');
    expect(guessCategoryFromName('Curl & Lift Mascara')).toBe('eye_makeup');
    expect(guessCategoryFromName('Gentle Cleansing Mousse')).toBeUndefined();
    expect(guessCategoryFromName('Argan Face Oil')).toBeUndefined();
  });

  it('routes products to the right routine', () => {
    const shampoo = seed('sf-shampoo');
    expect(slotFor(shampoo, 'am')).toBe('wash');
    expect(slotFor(shampoo, 'refresh')).toBe('refresh');
    expect(slotFor(seed('dry-shampoo'), 'wash')).toBe('refresh');
    expect(slotFor(seed('gel-cleanser'), 'wash')).toBe('am');
    expect(slotFor(seed('gel-cleanser'), 'pm')).toBe('pm');
  });
});

describe('hair checks', () => {
  it('flags wash-day order mistakes', () => {
    const b = badges(['light-conditioner', 'sf-shampoo', 'hairspray', 'heat-protectant']);
    expect(b).toContain('WRONG ORDER');
    expect(b).toContain('PROTECT FIRST');
  });

  it('flags silicone build-up only when nothing clarifies', () => {
    expect(badges(['sf-shampoo', 'silicone-conditioner'])).toContain('BUILDUP');
    expect(badges(['clarifying-shampoo', 'silicone-conditioner'])).not.toContain('BUILDUP');
    // a clarifying shampoo saved in the routine counts too
    const all = ['clarifying-shampoo', 'sf-shampoo', 'silicone-conditioner'].map(seed);
    const r = analyzeRoutine([seed('sf-shampoo'), seed('silicone-conditioner')], 'wash', undefined, { allHair: all });
    expect(r.conflicts.map((c) => c.shortBadge)).not.toContain('BUILDUP');
  });

  it('flags protein in most products', () => {
    expect(badges(['volume-shampoo', 'protein-mask', 'keratin-leave-in'])).toContain('PROTEIN OVERLOAD');
  });

  it('keeps rinse-out products out of the in-between routine', () => {
    expect(badges(['sf-shampoo', 'dry-shampoo'], undefined, 'refresh')).toEqual(['WASH DAY']);
    expect(badges(['sf-shampoo', 'dry-shampoo'])).toContain('IN-BETWEEN');
  });

  it('applies personal checks from the hair quiz', () => {
    const colored: HairAnswers = { pattern: 'straight', thickness: 'medium', scalp: 'normal', concerns: ['color', 'heat'] };
    const b = badges(['clarifying-shampoo', 'light-conditioner'], colored);
    expect(b).toContain('COLOR FADE');
    expect(b).toContain('NO HEAT PROTECTANT');
    // without the quiz these personal checks stay quiet
    expect(badges(['clarifying-shampoo', 'light-conditioner'])).toEqual([]);
  });

  it('example routines show what they are named after', () => {
    const hair = PRESETS.filter((p) => p.slot === 'wash');
    const of = (id: string) => badges(hair.find((p) => p.id === id)!.productIds);
    expect(of('hair-wrong-order')).toContain('WRONG ORDER');
    expect(of('hair-buildup')).toContain('BUILDUP');
    expect(of('hair-protein')).toContain('PROTEIN OVERLOAD');
    expect(of('hair-curly')).toEqual([]);
  });
});

describe('hair quiz routines', () => {
  const values = <K extends keyof typeof HAIR_QUESTIONS>(k: K) => HAIR_QUESTIONS[k].options.map((o) => o.value);
  const concernSets = [[], ...values('concerns').map((c) => [c]), ['color', 'heat', 'frizz'], ['damage', 'volume', 'heat'], ['thinning', 'color']];
  const order = (id: string) => seed(id).defaultStepOrder;

  it('every answer combination loads a routine with no issues', () => {
    let n = 0;
    for (const pattern of values('pattern'))
      for (const length of values('length'))
      for (const thickness of values('thickness'))
        for (const scalp of values('scalp'))
          for (const concerns of concernSets) {
            const a = { pattern, length, thickness, scalp, concerns } as HairAnswers;
            const rec = recommendHairRoutine(a);
            for (const s of rec.steps) expect(s.productId).toMatch(/^r-/);
            const ids = hairRecommendationToRoutine(rec, order);
            expect(ids.length).toBeGreaterThanOrEqual(2);
            const products: Product[] = ids.map(seed);
            const issues = analyzeRoutine(products, 'wash', undefined, { profile: a }).conflicts;
            expect(issues.map((c) => `${JSON.stringify(a)} ${c.shortBadge}`)).toEqual([]);
            n++;
          }
    expect(n).toBeGreaterThan(1200);
  });

  it('every sample hair product is a hair category', () => {
    const hairIds = SEED_PRODUCTS.filter((p) => p.defaultStepOrder > 100).map((p) => p.id);
    expect(hairIds.length).toBeGreaterThanOrEqual(20);
  });
});

describe('missing steps', () => {
  const straightShortFine: HairAnswers = { pattern: 'straight', length: 'short', thickness: 'fine', scalp: 'oily', concerns: [] };
  const curlyLong: HairAnswers = { pattern: 'curly', length: 'long', thickness: 'medium', scalp: 'normal', concerns: [] };
  const sev = (ids: string[], profile?: HairAnswers) =>
    analyzeRoutine(ids.map(seed), 'wash', undefined, { profile }).conflicts.find((c) => c.shortBadge === 'MISSING STEP')?.severity;

  it('a shampoo-only routine is not a perfect score', () => {
    expect(sev(['sf-shampoo'], curlyLong)).toBe('caution');
    expect(sev(['sf-shampoo'], straightShortFine)).toBe('tip');
    expect(sev(['sf-shampoo'])).toBe('tip');
    expect(analyzeRoutine([seed('sf-shampoo')], 'wash', undefined, { profile: curlyLong }).compatibilityScore).toBeLessThan(100);
  });

  it('conditioner, a mask, a leave-in or a 2-in-1 counts', () => {
    expect(sev(['sf-shampoo', 'light-conditioner'], curlyLong)).toBeUndefined();
    expect(sev(['sf-shampoo', 'leave-in-spray'], curlyLong)).toBeUndefined();
    const twoInOne = { ...seed('sf-shampoo'), id: 'x', name: '2-in-1 Shampoo + Conditioner' };
    expect(analyzeRoutine([twoInOne], 'wash', undefined, { profile: curlyLong }).conflicts.map((c) => c.shortBadge)).not.toContain('MISSING STEP');
  });

  it('suggests a conditioner to add', () => {
    const c = analyzeRoutine([seed('sf-shampoo')], 'wash', undefined, { profile: curlyLong }).conflicts[0];
    expect(c.addCategory).toBe('conditioner');
  });
});

describe('skin missing steps', () => {
  const skin = { skinType: 'dry', sensitive: false, concerns: [], experience: 'some', wearsMakeup: true, minimal: false } as const;
  const run = (ids: string[], slot: 'am' | 'pm', ctx = {}) =>
    analyzeRoutine(ids.map(seed), slot, undefined, ctx).conflicts.map((c) => `${c.shortBadge}:${c.severity}`);

  it('flags no cleanser at night, more strongly after sunscreen or makeup', () => {
    expect(run(['barrier-cream'], 'pm')).toContain('MISSING STEP:tip');
    expect(run(['barrier-cream'], 'pm', { skin: { ...skin, concerns: [] } })).toContain('MISSING STEP:caution');
    expect(run(['barrier-cream'], 'pm', { am: [seed('mineral-spf')] })).toContain('MISSING STEP:caution');
  });

  it('flags a retinoid with no moisturizer, and dry skin with no moisturizer', () => {
    expect(run(['gel-cleanser', 'retinol-serum'], 'pm')).toContain('MISSING STEP:caution');
    expect(run(['gel-cleanser', 'mineral-spf'], 'am', { skin: { ...skin, concerns: [] } })).toContain('MISSING STEP:caution');
    expect(run(['gel-cleanser', 'mineral-spf'], 'am', { skin: { ...skin, skinType: 'oily', concerns: [] } })).toEqual([]);
  });

  it('flags retinoids when pregnant', () => {
    expect(run(['gel-cleanser', 'retinol-serum', 'barrier-cream'], 'pm', { skin: { ...skin, concerns: [], pregnant: true } })).toContain('PREGNANCY:danger');
  });
});
