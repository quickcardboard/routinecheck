import { describe, expect, it } from 'vitest';
import { replaceInList, suggestKeyIngredients } from '../keyCheck';
import { parseIngredientList } from '../parser';

describe('key ingredient check', () => {
  it('asks about a misread sunscreen filter or active', () => {
    const list = parseIngredientList('Ingredients: aqua, zncoxide, glycerin, wethoxydibenzoylmethane, phenoxyethanol', { fuzzy: true });
    const s = suggestKeyIngredients(list);
    expect(s.map((x) => x.name)).toEqual(expect.arrayContaining(['zinc oxide', 'avobenzone']));
  });
  it('does not ask about names it already knows or ordinary misreads', () => {
    expect(suggestKeyIngredients(['water', 'glycerin', 'niacinamide', 'sodium citrat'])).toEqual([]);
  });
  it('does not ask for a name already in the list', () => {
    expect(suggestKeyIngredients(['niacinamide', 'niacinamde'])).toEqual([]);
  });
  it('puts the confirmed name into the raw label text', () => {
    expect(replaceInList('AQUA, ZNC OXIDE,\nGLYCERIN', 'znc oxide', 'zinc oxide')).toBe('AQUA, zinc oxide,\nGLYCERIN');
    expect(replaceInList('AQUA, WETHOXYDIBENZOYL-\nMETHANE, X', 'wethoxydibenzoylmethane', 'avobenzone')).toBe('AQUA, avobenzone, X');
    expect(replaceInList('aqua, glycerin', 'nothere', 'x')).toBe('aqua, glycerin');
  });
});

describe('key ingredient check, ordinary look-alikes', () => {
  it('does not ask when an ordinary ingredient fits as well', () => {
    expect(suggestKeyIngredients(['potassiurn cochoylglycinate'])).toEqual([]);
  });
});
