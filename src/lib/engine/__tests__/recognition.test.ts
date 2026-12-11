import { describe, expect, it } from 'vitest';
import { classifyBaseType, detectActives, guessCategory, guessCategoryFromLabelText, isKnownIngredient, parseIngredientList, pillingScore, trimTrailingJunk } from '../parser';
import { isFilmFormer, isSilicone } from '../ingredientsDictionary';

describe('ingredient recognition', () => {
  it('recognises silicones by name pattern, but not water-soluble or powder ones as a slip base', () => {
    for (const n of ['cetyl dimethicone', 'methicone', 'diphenyl dimethicone', 'cyclomethicone', 'cyclotetrasiloxane', 'dimethicone/peg-10/15 crosspolymer'])
      expect(isSilicone(n), n).toBe(true);
    for (const n of ['peg-12 dimethicone', 'dimethicone peg-7 phosphate', 'bis-aminopropyl dimethicone', 'simethicone', 'drometrizole trisiloxane', 'polymethylsilsesquioxane'])
      expect(isSilicone(n), n).toBe(false);
    expect(isKnownIngredient('polymethylsilsesquioxane')).toBe(true);
  });

  it('a pattern-only silicone sets the base only near the top', () => {
    expect(classifyBaseType(['water', 'cetyl dimethicone', 'glycerin'])).toBe('silicone');
    expect(classifyBaseType(['water', 'isopropyl palmitate', 'octyl stearate', 'glycerin', 'perfluorononyl dimethicone'])).toBe('water');
  });

  it('counts gel thickeners as film-formers, not powders', () => {
    for (const n of ['hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer', 'acacia senegal gum', 'sodium polyacrylate', 'polyacrylate-13'])
      expect(isFilmFormer(n), n).toBe(true);
    for (const n of ['polymethyl methacrylate', 'acrylates/dimethicone copolymer']) expect(isFilmFormer(n), n).toBe(false);
    expect(pillingScore(['water', 'azelaic acid', 'hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer', 'acacia senegal gum', 'xanthan gum'])).toBe(3);
  });

  it('ignores ascorbic acid used as a trace pH adjuster', () => {
    const filler = Array.from({ length: 12 }, (_, i) => `filler ${i}`);
    expect(detectActives(['water', 'ascorbic acid', ...filler])).toContain('vitamin_c_laa');
    expect(detectActives(['water', ...filler, 'ascorbic acid'])).not.toContain('vitamin_c_laa');
  });

  it('knows retinyl propionate, old ceramide numbers and more UV filter names', () => {
    expect(detectActives(['water', 'retinyl propionate'])).toContain('retinoid');
    expect(parseIngredientList('Ingredients: Water, Ceramide 3, Uvasorb HEB, Tinosorb S')).toEqual(['water', 'ceramide np', 'diethylhexyl butamido triazone', 'bis-ethylhexyloxyphenol methoxyphenyl triazine']);
  });

  it('cleans stray brackets and split chemical numbers', () => {
    expect(parseIngredientList('Ingredients: Water, Camellia Sinensis) Green Tea) Extract, Zinc Oxide], Diethylhexyl 2, 6-Naphthalate')).toEqual([
      'water', 'camellia sinensis green tea extract', 'zinc oxide', 'diethylhexyl 2,6-naphthalate',
    ]);
  });
});

import { hasFragrance } from '../../recommend/whyForYou';
import type { Product } from '../types';
const withIngs = (rawIngredients: string[]) => ({ rawIngredients }) as Product;
describe('fragrance detection', () => {
  it('counts masking fragrance and EU-listed allergens, not benzyl alcohol as a preservative', () => {
    expect(hasFragrance(withIngs(['water', 'masking fragrance']))).toBe(true);
    expect(hasFragrance(withIngs(['water', 'hydroxycitronellal']))).toBe(true);
    expect(hasFragrance(withIngs(['water', 'butylphenyl methylpropional']))).toBe(true);
    expect(hasFragrance(withIngs(['water', 'glycerin', 'benzyl alcohol']))).toBe(false);
  });
});

describe('Drug Facts actives', () => {
  it('reads bilingual Canadian actives run together, and no inactive list when it points to a website', () => {
    const t = `Active ingredients (w/w) / Ingrédients actifs (p/p) Homosalate 15%,
Octocrylene 10%, Octisalate 5%, Avobenzone 3%.
Inactive ingredients / Ingrédients inactifs For list of inactive ingredients
complete warnings go to / Liste des ingrédients inactifs et mises en garde
complètes au www.neutrogena.ca/info.
Warnings For external use only`;
    expect(parseIngredientList(t)).toEqual(['homosalate', 'octocrylene', 'octisalate', 'avobenzone']);
  });

  it('still reads US one-per-line actives with flattened purpose columns', () => {
    const t = `Drug Facts
Active ingredients Purpose
Avobenzone 3% Sunscreen Homosalate 10% Sunscreen
Octisalate 5% Sunscreen
Uses helps prevent sunburn
Inactive ingredients water, glycerin, dimethicone`;
    expect(parseIngredientList(t)).toEqual(['avobenzone', 'homosalate', 'octisalate', 'water', 'glycerin', 'dimethicone']);
  });

  it('copes with OCR-mangled headers and a web address instead of the inactive list', () => {
    const t = `et des lunettes de soleil.
Aivei
Octocrlene10%，Octisalate5%Avobenzone3%.
nactiveingredients/Ingreients inactifsFo liof
mmplete warningsgo to/Liste des ingredients inactis
completes au www.neutrogena.calinfo.
Warnings Forexternal use only`;
    expect(parseIngredientList(t, { fuzzy: true })).toEqual(['octocrylene', 'octisalate', 'avobenzone']);
  });
});

describe('Curved-label edge letters', () => {
  it('restores letters lost at line edges and reads C.I. dyes', () => {
    const t = `Ingredients: Aqua (Water), Propylene Glycol, PEG-7 Glyceryl Cocoate, Carbomer,
ydrolyzed Elastin, Pentylene Glycol, Glycerin, Sodium
Benzoate, Tromethamin,
arfum (Fragrance), Benzyl Salicylate, Linalool,
Methylisothiazolinone, C.I. 19140 (Yellow No. 5),
C.I. 42090 (Blue No. 1)`;
    const l = parseIngredientList(t, { fuzzy: true });
    expect(l).toContain('hydrolyzed elastin');
    expect(l).toContain('fragrance');
    expect(l).toContain('ci 19140');
    expect(l).toContain('ci 42090');
    expect(l).not.toContain('ydrolyzed elastin');
    expect(l).not.toContain('arfum');
  });
  it('reads a misread "Aqua (Waten" as water and skips barcode digits', () => {
    const l = parseIngredientList('Ingredients: Aqua (Waten, Glycerin, C.I. 42090 (Blue No. 1)\n4 019954 312226 BINENLAN', { fuzzy: true });
    expect(l[0]).toBe('water');
    expect(l.some((x) => /\d{6}/.test(x))).toBe(false);
  });
  it('does not "repair" ordinary words into other words', () => {
    const l = parseIngredientList('Water, heat styling or uv and regenerates hair radiance, Glycerin', { fuzzy: true });
    expect(l.some((x) => x.startsWith('wheat'))).toBe(false);
  });
});

describe('Runs with lost commas', () => {
  it('keeps the known names inside a garbled run', () => {
    const l = parseIngredientList('Ingredients: Water, haianune ohalorohydrate caprylic/capric triglyceride aloonol parfum kaolin, Glycerin', { fuzzy: true });
    expect(l).toContain('caprylic/capric triglyceride');
    expect(l).toContain('kaolin');
    expect(l).toContain('glycerin');
  });
  it('does not take free-from claims as ingredients', () => {
    const l = parseIngredientList('Ingredients: Water, Glycerin, Dimethicone. sans parfum non comedogene alcohol-free paraben free formula', { fuzzy: true });
    expect(l).not.toContain('fragrance');
    expect(l).not.toContain('parfum');
    expect(l).not.toContain('alcohol');
  });
});

describe('Real bottles from testing', () => {
  const cat = (t: string) => {
    const l = parseIngredientList('Ingredients: ' + t);
    return guessCategory(l, classifyBaseType(l));
  };
  it('a curl gel is a styler, not a water serum', () => {
    expect(cat('Water (Aqua) (Eau), Glycerin, VP/VA Copolymer, Propanediol, Keratin Amino Acids, Oryza Sativa (Rice) Extract, PEG-40 Hydrogenated Castor Oil, Carbomer, PVP, Disodium EDTA, Sodium Hydroxide, Ethylhexylglycerin, Laurtrimonium Chloride, Polyaminopropyl Biguanide, Phenoxyethanol, Fragrance (Parfum), Linalool')).toBe('hair_styler');
  });
  it('a curl mousse is a styler, not a conditioner', () => {
    expect(cat('Water (Aqua) (Eau), Polyquaternium-4, Isobutane, Propane, Tocopherol, Benzophenone-4, Cetrimonium Chloride, Sodium Lauroyl Sarcosinate, Propylene Glycol, Propanediol, Phenylpropanol, Oleth-10, Hexylene Glycol, Ethylhexylglycerin, Caprylyl Glycol, Phenoxyethanol, Fragrance (Parfum)')).toBe('hair_styler');
    // even when OCR garbles the polymer: propellant + hair conditioning agent
    expect(cat('Water, polyouatrnm, Isobutane, Propane, Tocopherol, Cetrimonium Chloride, Propylene Glycol')).toBe('hair_styler');
  });
  it('a styling cream with PVP/DMAPA acrylates is a styler', () => {
    expect(cat('Aqua (Water), PVP/DMAPA Acrylates Copolymer, Polyquaternium-46, Quaternium-80, Hydroxyethylcellulose, PEG-40 Hydrogenated Castor Oil, Fragrance (Parfum), Methylisothiazolinone')).toBe('hair_styler');
  });
  it('a two-phase makeup remover is a cleanser', () => {
    expect(cat('Aqua (Water), Isohexadecane, Cyclomethicone, Propylene Glycol, Dimethicone, Sodium Chloride, Panthenol, Polysorbate 20, Disodium EDTA, Sodium Hydroxide, Methylisothiazolinone, C.I. 61565, C.I. 42090')).toBe('cleanser');
  });
  it('a setting spray with PVP stays makeup', () => {
    expect(cat('Water, Alcohol Denat., Glycerin, PVP, Acrylates Copolymer, Panthenol, Phenoxyethanol')).not.toBe('hair_styler');
  });
  it('reads the product type from the rest of the label', () => {
    expect(guessCategoryFromLabelText('Directions: Scrunch into hair or comb through. Let dry.')).toBe('hair_styler');
    expect(guessCategoryFromLabelText('Desmaquillante en dos fases. Elimina de forma maquillaje')).toBe('cleanser');
    expect(guessCategoryFromLabelText('Ideale per capelli ricci. Un protettore termico')).toBe('heat_protectant');
    expect(guessCategoryFromLabelText('A light moisturising cream for the face')).toBeUndefined();
  });
  it('lists fragrance once when OCR splits "Fragrance (Parfum)"', () => {
    const l = parseIngredientList('Ingredients: Water, Glycerin, Fragrance, Parfum, Linalool', { fuzzy: true });
    expect(l.filter((x) => x === 'fragrance' || x === 'parfum')).toHaveLength(1);
  });
  it('does not take an address line as ingredients', () => {
    const l = parseIngredientList('Ingredients: Water, Glycerin, Benzyl Alcohol\nLAKME COSMETICS S.L. Ref: 44631 Provença, 55. 08029 BARCELONA', { fuzzy: true });
    expect(l).toEqual(['water', 'glycerin', 'benzyl alcohol']);
  });
});

describe('Text after the list', () => {
  it('drops label prose and addresses read past the end of the list', () => {
    expect(trimTrailingJunk(['phenoxyethanol', 'fragrance', 'citronellol', 'limonene', 'linalool', 'warng:flammable. contentsunder', 'scan be', 'cone'])).toEqual(['phenoxyethanol', 'fragrance', 'citronellol', 'limonene', 'linalool']);
    expect(trimTrailingJunk(['hydroxycitronellal', 'citronellol', 'alaide de materiaux americains et importes', 'demert brandsdistr.utz'])).toEqual(['hydroxycitronellal', 'citronellol']);
    expect(trimTrailingJunk(['methylisothiazolinone', 'benzyl alcohol', 'akme'])).toEqual(['methylisothiazolinone', 'benzyl alcohol']);
  });
  it('keeps unrecognised names that look like ingredients', () => {
    expect(trimTrailingJunk(['glycerin', 'tetramethyl acetyloctahydronaphthalenes', 'opuntia ficus-indica stem extract'])).toEqual(['glycerin', 'tetramethyl acetyloctahydronaphthalenes', 'opuntia ficus-indica stem extract']);
  });
});

describe('Misread fragrance', () => {
  const p = (t: string) => parseIngredientList('Ingredients: ' + t, { fuzzy: true });
  it('finds a garbled parfum or perfume', () => {
    expect(p('aqua, behentrimonium pertume, glycerin')).toContain('fragrance');
    expect(p('aqua, acrylate crosspolymerl parfuim soonun quconate')).toContain('parfum');
    expect(p('aqua, ETHYLHEXYLGLYCERIN,\ngrance')).toContain('fragrance');
  });
});
