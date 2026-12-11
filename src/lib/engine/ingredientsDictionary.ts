import type { ActiveGroup } from './types';

/**
 * Deterministic lookup tables. Keys are normalized INCI names
 * (lowercase, single spaces, no parenthetical synonyms).
 */

/** Synonyms → canonical INCI name. Applied after normalization. */
export const ALIASES: Record<string, string> = {
  aqua: 'water',
  eau: 'water',
  'aqua/water': 'water',
  'water/aqua': 'water',
  'water/aqua/eau': 'water',
  'aqua/water/eau': 'water',
  'purified water': 'water',
  'deionized water': 'water',
  'vitamin c': 'ascorbic acid',
  'l-ascorbic acid': 'ascorbic acid',
  'vitamin b3': 'niacinamide',
  nicotinamide: 'niacinamide',
  'hyaluronic acid': 'sodium hyaluronate',
  'retinaldehyde': 'retinal',
  'all-trans retinoic acid': 'tretinoin',
  'paraffinum liquidum': 'mineral oil',
  'ci 77891': 'titanium dioxide',
  'ci 77947': 'zinc oxide',
  'ethylhexyl methoxycinnamate': 'octinoxate',
  'butyl methoxydibenzoylmethane': 'avobenzone',
  'ghk-cu': 'copper tripeptide-1',
};

export const ACTIVE_INGREDIENTS: Record<string, ActiveGroup> = {
  retinol: 'retinoid',
  retinal: 'retinoid',
  tretinoin: 'retinoid',
  'hydroxypinacolone retinoate': 'retinoid',
  'retinyl retinoate': 'retinoid',
  adapalene: 'adapalene',
  'glycolic acid': 'aha',
  'lactic acid': 'aha',
  'mandelic acid': 'aha',
  'malic acid': 'aha',
  'tartaric acid': 'aha',
  'salicylic acid': 'bha',
  'betaine salicylate': 'bha',
  gluconolactone: 'pha',
  'lactobionic acid': 'pha',
  'ascorbic acid': 'vitamin_c_laa',
  'sodium ascorbyl phosphate': 'vitamin_c_derivative',
  'magnesium ascorbyl phosphate': 'vitamin_c_derivative',
  'ascorbyl glucoside': 'vitamin_c_derivative',
  'tetrahexyldecyl ascorbate': 'vitamin_c_derivative',
  'ascorbyl tetraisopalmitate': 'vitamin_c_derivative',
  '3-o-ethyl ascorbic acid': 'vitamin_c_derivative',
  'ethyl ascorbic acid': 'vitamin_c_derivative',
  'benzoyl peroxide': 'benzoyl_peroxide',
  'copper tripeptide-1': 'copper_peptide',
  'copper peptide': 'copper_peptide',
  'azelaic acid': 'azelaic_acid',
  'potassium azeloyl diglycinate': 'azelaic_acid',
  'zinc oxide': 'mineral_uv_filter',
  'titanium dioxide': 'mineral_uv_filter',
};

/**
 * Acids like lactic/citric are often used in tiny amounts as pH adjusters.
 * They only count as an "active" exfoliant when this high in the list.
 */
export const ACTIVE_MAX_INDEX: Partial<Record<ActiveGroup, number>> = {
  aha: 10,
  pha: 10,
  niacinamide_high: 5,
};

export const SILICONE_TRIGGERS = new Set([
  'dimethicone',
  'cyclopentasiloxane',
  'cyclohexasiloxane',
  'phenyl trimethicone',
  'trisiloxane',
  'peg-10 dimethicone',
  'dimethiconol',
  'polysilicone-11',
  'dimethicone crosspolymer',
  'dimethicone/vinyl dimethicone crosspolymer',
  'cetyl peg/ppg-10/1 dimethicone',
  'caprylyl methicone',
  'methyl trimethicone',
]);

export const OIL_TRIGGERS = new Set([
  'squalane',
  'caprylic/capric triglyceride',
  'mineral oil',
  'isononyl isononanoate',
  'isopropyl myristate',
  'isopropyl palmitate',
  'coco-caprylate/caprate',
  'c12-15 alkyl benzoate',
  'ethylhexyl palmitate',
  'diisopropyl adipate',
  'cetyl ethylhexanoate',
  'petrolatum',
]);

/** Plant oils / butters: "...seed oil", "...kernel oil", "...butter". */
export const isOilLike = (name: string) =>
  OIL_TRIGGERS.has(name) ||
  (/\b(oil|butter)\b/.test(name) && !/\b(peg|ppg|hydrogenated castor oil\/|oil extract)\b/.test(name));

export const FILM_FORMERS = new Set([
  'sodium hyaluronate',
  'hydrolyzed hyaluronic acid',
  'sodium acetylated hyaluronate',
  'xanthan gum',
  'carbomer',
  'acrylates/c10-30 alkyl acrylate crosspolymer',
  'ammonium acryloyldimethyltaurate/vp copolymer',
  'polyvinyl alcohol',
  'vp/va copolymer',
  'sclerotium gum',
  'hydroxyethylcellulose',
]);

export const WATER_NAMES = new Set(['water']);

// ---- Category hints (used to *guess* a category for scanned/pasted products) ----

export const ORGANIC_UV_FILTERS = new Set([
  'avobenzone',
  'homosalate',
  'octocrylene',
  'octisalate',
  'ethylhexyl salicylate',
  'octinoxate',
  'oxybenzone',
  'benzophenone-3',
  'bis-ethylhexyloxyphenol methoxyphenyl triazine',
  'ethylhexyl triazone',
  'diethylamino hydroxybenzoyl hexyl benzoate',
  'methylene bis-benzotriazolyl tetramethylbutylphenol',
  'drometrizole trisiloxane',
  'terephthalylidene dicamphor sulfonic acid',
  'polysilicone-15',
  'tris-biphenyl triazine',
]);

export const SURFACTANTS = new Set([
  'sodium laureth sulfate',
  'sodium lauryl sulfate',
  'cocamidopropyl betaine',
  'sodium cocoyl isethionate',
  'sodium lauroyl sarcosinate',
  'decyl glucoside',
  'coco-glucoside',
  'lauryl glucoside',
  'sodium cocoyl glycinate',
  'disodium laureth sulfosuccinate',
  'potassium cocoyl glycinate',
  'sodium methyl cocoyl taurate',
  'peg-20 glyceryl triisostearate',
]);

export const PIGMENTS = new Set(['ci 77491', 'ci 77492', 'ci 77499', 'iron oxides']);
