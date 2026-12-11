import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseIngredientList } from '../parser';

describe('English/French shampoo label read by OCR', () => {
  const text = readFileSync(new URL('./fixtures/loreal-shampoo-ocr.txt', import.meta.url), 'utf8');
  const list = parseIngredientList(text, { fuzzy: true });

  it('reads the whole list, splitting names whose commas were lost', () => {
    expect(list).toEqual([
      'water', 'sodium laureth sulfate', 'cocamidopropyl betaine', 'fragrance', 'sodium chloride', 'citric acid',
      'cocamide mea', 'sodium benzoate', 'sodium hydroxide', 'hexylene glycol',
      'hydroxypropyl guar hydroxypropyltrimonium chloride', 'limonene', 'sodium hyaluronate', 'salicylic acid',
    ]);
  });

  it('ignores "contains no silicones, mineral oil" claims above the list', () => {
    expect(list).not.toContain('mineral oil');
    expect(list.some((x) => /silicone/.test(x))).toBe(false);
  });
});

describe('names read without spaces or commas', () => {
  it('splits "SODIUMHYALURONATESALICYLICACID" into its ingredients', () => {
    const list = parseIngredientList('INGREDIENTS: AQUA, HEXENE GLYCOL LIMONENE SODIUMHYALURONATESALICYLICACID.F..L#T70032019/\nI Where fadlities are available', { fuzzy: true });
    expect(list).toEqual(['water', 'hexylene glycol', 'limonene', 'sodium hyaluronate', 'salicylic acid']);
  });
});
