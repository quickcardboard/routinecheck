import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildProduct, parseIngredientList, scoreIngredientList } from '../parser';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('real-world label text (OCR)', () => {
  it('parses a US Drug Facts panel: actives with %, then inactive ingredients', () => {
    // Real Tesseract output of a rendered Drug Facts label, typos and dot leaders included.
    const list = parseIngredientList(fixture('ocr-drug-facts.txt'), { fuzzy: true });
    expect(list.slice(0, 5)).toEqual(['avobenzone', 'homosalate', 'octisalate', 'octocrylene', 'water']);
    expect(list).toContain('tocopherol');
    expect(list.some((i) => /warning|sunburn|questions|heat/.test(i))).toBe(false);
    const p = buildProduct({ brand: 'x', name: 'y', ingredients: list });
    expect(p.category).toBe('sunscreen');
    expect(p.baseType).toBe('silicone'); // UV filters skipped: water, butyloctyl salicylate, glycerin, dimethicone…
  });

  it('keeps 1,2-Hexanediol together', () => {
    expect(parseIngredientList('Water, Glycerin, 1,2-Hexanediol, Panthenol')).toEqual(['water', 'glycerin', '1,2-hexanediol', 'panthenol']);
  });

  it('recovers when OCR reads commas as periods', () => {
    const list = parseIngredientList('Ingredients: Water. Glycerin. Niacinamide. Butylene Glycol. Panthenol. Phenoxyethanol', { fuzzy: true });
    expect(list).toEqual(['water', 'glycerin', 'niacinamide', 'butylene glycol', 'panthenol', 'phenoxyethanol']);
  });

  it('recovers when OCR drops commas entirely (one item per line)', () => {
    const list = parseIngredientList('INGREDIENTS\nWater\nGlycerin\nSqualane\nCetearyl Alcohol\nPhenoxyethanol', { fuzzy: true });
    expect(list).toEqual(['water', 'glycerin', 'squalane', 'cetearyl alcohol', 'phenoxyethanol']);
  });

  it('stops at package text', () => {
    const list = parseIngredientList('INGREDIENTS: WATER, GLYCERIN, DIMETHICONE. MADE IN KOREA. DIST. BY SAMPLE CO. 50 ML', { fuzzy: true });
    expect(list).toEqual(['water', 'glycerin', 'dimethicone']);
  });

  it('fixes OCR digit/letter swaps', () => {
    expect(parseIngredientList('Water, G1ycerin, Dimethic0ne', { fuzzy: true })).toEqual(['water', 'glycerin', 'dimethicone']);
  });

  it('scores a real list as good and random text as not', () => {
    expect(scoreIngredientList(parseIngredientList('Water, Glycerin, Niacinamide, Panthenol, Allantoin', { fuzzy: true })).good).toBe(true);
    expect(scoreIngredientList(parseIngredientList('Hydrating gel cream for all skin types, 50 ml', { fuzzy: true })).good).toBe(false);
  });
});

describe('multi-frame merging & comma repair', () => {
  it('repairs commas OCR dropped at line ends', () => {
    const t = 'NGREDIENTS: Water, Glycerin, 1,2-Hexanedio\nCentella Asiatica Extract, Allantoin\nMadecassoside, Butylene\nGlycol';
    expect(parseIngredientList(t, { fuzzy: true })).toEqual([
      'water', 'glycerin', '1,2-hexanediol', 'centella asiatica extract', 'allantoin', 'madecassoside', 'butylene glycol',
    ]);
  });

  it('merges ingredients different frames caught, keeping label order', async () => {
    const { mergeIngredientLists } = await import('../parser');
    const a = ['homosalate', 'octisalate', 'water', 'glycerin'];
    const b = ['avobenzone', 'homosalate', 'octisalate', 'octocrylene', 'water', 'ocr junk', 'glycerin', 'tocopherol'];
    expect(mergeIngredientLists(a, b)).toEqual(['avobenzone', 'homosalate', 'octisalate', 'octocrylene', 'water', 'glycerin', 'tocopherol']);
  });
});
