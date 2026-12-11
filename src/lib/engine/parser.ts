import {
  ACTIVE_INGREDIENTS,
  ACTIVE_MAX_INDEX,
  ALIASES,
  FILM_FORMERS,
  OIL_TRIGGERS,
  ORGANIC_UV_FILTERS,
  PIGMENTS,
  SILICONE_TRIGGERS,
  SURFACTANTS,
  WATER_NAMES,
  isOilLike,
} from './ingredientsDictionary';
import {
  CATEGORY_ORDER,
  type ActiveGroup,
  type BaseType,
  type Product,
  type ProductCategory,
} from './types';

// ---------------------------------------------------------------------------
// 1. Text → normalized ingredient array
// ---------------------------------------------------------------------------

const KNOWN_NAMES: string[] = Array.from(
  new Set([
    ...Object.keys(ACTIVE_INGREDIENTS),
    ...Object.values(ALIASES),
    ...SILICONE_TRIGGERS,
    ...OIL_TRIGGERS,
    ...FILM_FORMERS,
    ...ORGANIC_UV_FILTERS,
    ...SURFACTANTS,
    ...WATER_NAMES,
    'glycerin',
    'butylene glycol',
    'propanediol',
    'phenoxyethanol',
    'ethylhexylglycerin',
    'cetearyl alcohol',
    'niacinamide',
  ]),
);

/** Split on commas/semicolons/bullets that are NOT inside parentheses or brackets. */
function splitTopLevel(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if ((ch === ')' || ch === ']') && depth > 0) depth--;
    if (depth === 0 && (ch === ',' || ch === ';' || ch === '•' || ch === '·')) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function levenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Snap OCR typos (e.g. "dimethicane") to a known name. Conservative: long names only. */
function fuzzyCorrect(name: string): string {
  if (name.length < 7 || KNOWN_NAMES.includes(name)) return name;
  const maxDist = name.length >= 12 ? 2 : 1;
  let best = name;
  let bestDist = maxDist + 1;
  for (const known of KNOWN_NAMES) {
    const d = levenshtein(name, known);
    if (d < bestDist) {
      best = known;
      bestDist = d;
    }
  }
  return bestDist <= maxDist ? best : name;
}

export function normalizeIngredient(raw: string, fuzzy = false): string {
  let s = raw
    .toLowerCase()
    .replace(/[*†‡®™]/g, '')
    .replace(/\d+(\.\d+)?\s*%/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.:]+$/, '')
    .trim();

  // "Titanium Dioxide (CI 77891)" → "titanium dioxide"; "(Water)" alone → "water"
  const withoutParens = s.replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').trim();
  if (withoutParens) s = withoutParens;
  else s = s.replace(/[()[\]]/g, '').trim();

  // "Water/Aqua/Eau", "Aqua\Water"
  if (/[/\\]/.test(s)) {
    const parts = s.split(/\s*[/\\]\s*/);
    if (parts.some((p) => p === 'water' || p === 'aqua' || p === 'eau')) s = 'water';
  }

  s = ALIASES[s] ?? s;
  if (fuzzy) s = ALIASES[fuzzyCorrect(s)] ?? fuzzyCorrect(s);
  return s;
}

/**
 * Parse a raw label/website ingredient string into a normalized INCI array.
 * Handles "Ingredients:" prefixes, line-wrapped OCR text and "May contain" tails.
 */
export function parseIngredientList(text: string, opts: { fuzzy?: boolean } = {}): string[] {
  let t = text
    .replace(/-\s*\n\s*/g, '') // hyphenated line breaks from OCR: "Dimethi-\ncone"
    .replace(/\r?\n/g, ' ');

  t = t.replace(/^.*?\b(ingredients|inci|ingrédients)\s*[:\-]\s*/i, '');
  t = t.split(/\b(may contain|peut contenir|\+\/-|\[\+\/-\])/i)[0];

  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of splitTopLevel(t)) {
    const name = normalizeIngredient(piece, opts.fuzzy);
    if (!name || name.length < 2 || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Rule Set 1 — base type, actives, pilling score
// ---------------------------------------------------------------------------

export function classifyBaseType(ings: string[]): BaseType {
  const top = (n: number) => ings.slice(0, n);
  const waterIdx = ings.findIndex((i) => WATER_NAMES.has(i));

  if (top(5).some((i) => SILICONE_TRIGGERS.has(i))) return 'silicone';

  const waterInTop2 = waterIdx === 0 || waterIdx === 1;
  if (!waterInTop2 && top(4).filter(isOilLike).length >= 2) return 'oil';

  // Spec: water at index 0/1 and no silicones in top 7. A silicone at #6–7
  // with water first is still a water-dominant formula, so we keep 'water'.
  if (waterInTop2) return 'water';

  if (waterIdx === -1 && ings.length > 0) return 'anhydrous';
  return 'unknown';
}

export function detectActives(ings: string[]): ActiveGroup[] {
  const groups = new Set<ActiveGroup>();
  ings.forEach((name, idx) => {
    if (name === 'niacinamide' && idx < (ACTIVE_MAX_INDEX.niacinamide_high ?? 5)) {
      groups.add('niacinamide_high');
      return;
    }
    const g = ACTIVE_INGREDIENTS[name];
    if (!g) return;
    const max = ACTIVE_MAX_INDEX[g];
    if (max !== undefined && idx >= max) return;
    groups.add(g);
  });
  return [...groups];
}

export function pillingScore(ings: string[]): 0 | 1 | 2 | 3 {
  const n = ings.slice(0, 10).filter((i) => FILM_FORMERS.has(i)).length;
  return Math.min(3, n) as 0 | 1 | 2 | 3;
}

/** Best-effort category guess for scanned/pasted products. The user confirms it. */
export function guessCategory(ings: string[], base: BaseType): ProductCategory {
  if (ings.slice(0, 6).some((i) => SURFACTANTS.has(i))) return 'cleanser';
  if (ings.some((i) => PIGMENTS.has(i))) return 'foundation_concealer';
  const hasOrganicFilter = ings.slice(0, 12).some((i) => ORGANIC_UV_FILTERS.has(i));
  const hasMineralHigh = ings.slice(0, 5).some((i) => i === 'zinc oxide' || i === 'titanium dioxide');
  if (hasOrganicFilter || hasMineralHigh) return 'sunscreen';
  if (base === 'oil' || base === 'anhydrous') return 'serum_oil_anhydrous';
  return 'serum_water';
}

export interface Classification {
  baseType: BaseType;
  activeGroups: ActiveGroup[];
  pillingRiskScore: 0 | 1 | 2 | 3;
  guessedCategory: ProductCategory;
}

export function classifyIngredients(ings: string[]): Classification {
  const baseType = classifyBaseType(ings);
  return {
    baseType,
    activeGroups: detectActives(ings),
    pillingRiskScore: pillingScore(ings),
    guessedCategory: guessCategory(ings, baseType),
  };
}

let counter = 0;
export function buildProduct(input: {
  id?: string;
  brand: string;
  name: string;
  category?: ProductCategory;
  ingredients: string | string[];
  source?: Product['source'];
  barcode?: string;
  imageUrl?: string;
  fuzzy?: boolean;
}): Product {
  const ings = Array.isArray(input.ingredients)
    ? input.ingredients.map((i) => normalizeIngredient(i))
    : parseIngredientList(input.ingredients, { fuzzy: input.fuzzy });
  const c = classifyIngredients(ings);
  const category = input.category ?? c.guessedCategory;
  return {
    id: input.id ?? `custom-${Date.now().toString(36)}-${(counter++).toString(36)}`,
    brand: input.brand.trim() || 'Unknown brand',
    name: input.name.trim() || 'Untitled product',
    category,
    defaultStepOrder: CATEGORY_ORDER[category],
    baseType: c.baseType,
    pillingRiskScore: c.pillingRiskScore,
    activeGroups: c.activeGroups,
    rawIngredients: ings,
    source: input.source,
    barcode: input.barcode,
    imageUrl: input.imageUrl,
  };
}
