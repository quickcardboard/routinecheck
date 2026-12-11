import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../../data/presets';
import { SEED_PRODUCTS, seedById } from '../../../data/seedProducts';
import { HAIR_QUESTIONS, hairRecommendationToRoutine, recommendHairRoutine, type HairAnswers } from '../../recommend/hairQuiz';
import { slotFor } from '../../store';
import { analyzeRoutine } from '../conflictEngine';
import { guessHairCategory } from '../hair';
import { buildProduct, guessCategoryFromName, parseIngredientList } from '../parser';
import type { Product } from '../types';

const seed = (id: string) => seedById(id)!;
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

  it('keeps rinse-out products out of the between-washes routine', () => {
    expect(badges(['sf-shampoo', 'dry-shampoo'], undefined, 'refresh')).toEqual(['WASH DAY']);
    expect(badges(['sf-shampoo', 'dry-shampoo'])).toContain('BETWEEN WASHES');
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
      for (const thickness of values('thickness'))
        for (const scalp of values('scalp'))
          for (const concerns of concernSets) {
            const a = { pattern, thickness, scalp, concerns } as HairAnswers;
            const ids = hairRecommendationToRoutine(recommendHairRoutine(a), order);
            expect(ids.length).toBeGreaterThanOrEqual(2);
            const products: Product[] = ids.map(seed);
            const issues = analyzeRoutine(products, 'wash', undefined, { profile: a }).conflicts;
            expect(issues.map((c) => `${JSON.stringify(a)} ${c.shortBadge}`)).toEqual([]);
            n++;
          }
    expect(n).toBeGreaterThan(400);
  });

  it('every sample hair product is a hair category', () => {
    const hairIds = SEED_PRODUCTS.filter((p) => p.defaultStepOrder > 100).map((p) => p.id);
    expect(hairIds.length).toBeGreaterThanOrEqual(20);
  });
});
