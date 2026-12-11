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
import { COMMON_INCI } from './commonInci';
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

const KNOWN_SET = new Set<string>([
  ...Object.keys(ACTIVE_INGREDIENTS),
  ...Object.values(ALIASES),
  ...SILICONE_TRIGGERS,
  ...OIL_TRIGGERS,
  ...FILM_FORMERS,
  ...ORGANIC_UV_FILTERS,
  ...SURFACTANTS,
  ...WATER_NAMES,
  ...COMMON_INCI,
  'niacinamide',
  'zinc oxide',
  'titanium dioxide',
]);
const KNOWN_NAMES = [...KNOWN_SET];

/** True if a normalized name is a recognized INCI name (dictionary hit). */
export const isKnownIngredient = (name: string) => KNOWN_SET.has(name) || name in ALIASES;

/**
 * Split on commas/semicolons/bullets that are NOT inside parentheses, and not
 * between digits ("1,2-Hexanediol").
 */
function splitTopLevel(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(' || ch === '[') depth++;
    if ((ch === ')' || ch === ']') && depth > 0) depth--;
    const digitComma = ch === ',' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '');
    if (depth === 0 && !digitComma && (ch === ',' || ch === ';' || ch === '•' || ch === '·' || ch === '|')) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function levenshtein(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return 99;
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

/** Snap OCR typos ("avodenzone", "homosaiate") to a known INCI name. */
function fuzzyCorrect(name: string): string {
  if (name.length < 6 || KNOWN_SET.has(name)) return name;
  const maxDist = name.length >= 16 ? 3 : name.length >= 9 ? 2 : 1;
  let best = name;
  let bestDist = maxDist + 1;
  for (const known of KNOWN_NAMES) {
    const d = levenshtein(name, known, maxDist);
    if (d < bestDist) {
      best = known;
      bestDist = d;
      if (d === 0) break;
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
    .replace(/^[^a-z0-9(]+/, '') // leading OCR noise: "— water", ". glycerin"
    .replace(/[^a-z0-9)\]]+$/, '') // trailing ".", ":", "—"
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

  if (fuzzy) {
    // Common OCR letter/digit swaps inside words: "silic0ne", "g1ycerin"
    s = s.replace(/(?<=[a-z])0(?=[a-z])/g, 'o').replace(/(?<=[a-z])1(?=[a-z])/g, 'l');
  }
  s = ALIASES[s] ?? s;
  if (fuzzy) s = ALIASES[fuzzyCorrect(s)] ?? fuzzyCorrect(s);
  return s;
}

/** Where the ingredient list ends on a package: warnings, directions, address… */
const STOP_MARKERS =
  /\b(may contain|peut contenir|warnings?|directions|how to use|other information|questions\b|distributed by|dist\.? by|manufactured (by|for)|mfd\.? (by|for)|made in|product of|keep out of reach|for external use|caution|net wt|net\.? wt|best before|exp(iry|iration)?\b|lot\b|batch\b|www\.|https?:)|\+\/-|\[\+\/-\]/i;

/** Lines like "Avobenzone 3% ....... Sunscreen" in a US Drug Facts panel. */
function extractDrugFactsActives(section: string, fuzzy: boolean): string[] {
  const out: string[] = [];
  for (const line of section.split(/\n/)) {
    const m = line.match(/([a-z][a-z0-9 ,\-/()]*?)\s*\(?\s*\d+(?:[.,]\d+)?\s*%/i);
    if (!m) continue;
    const name = normalizeIngredient(m[1], fuzzy);
    if (name.length >= 3) out.push(name);
  }
  return out;
}

/** Gibberish from dot leaders / glare: "wvverrvrminnsinssnmnssn". */
const isJunkWord = (w: string) => /(.)\1{3,}/.test(w) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(w) || /^[^a-z]*$/.test(w) && !/^\d/.test(w);

function cleanSegment(seg: string): string {
  return seg
    .replace(/[.…·_~-]{3,}/g, ' ') // dot leaders
    .split(/\s+/)
    .filter((w) => w && !isJunkWord(w.toLowerCase()))
    .join(' ');
}

const PACKAGE_WORDS = /\b(usa|u\.s\.a|korea|france|japan|china|canada|inc|ltd|llc|co|corp|seoul|tel|ml|fl\.? ?oz|oz|ingredients?)\b/;

/**
 * OCR frequently drops the comma at the end of a line ("1,2-Hexanediol\nCentella
 * Asiatica Extract") or between words. If a chunk isn't a known ingredient but
 * splits cleanly into known ones, split it. Wrapped names ("Butylene\nGlycol")
 * stay together because the joined form is known.
 */
function repairMissingCommas(seg: string, fuzzy: boolean): string[] {
  const joined = seg.replace(/\s*\n\s*/g, ' ');
  const known = (x: string) => isKnownIngredient(normalizeIngredient(cleanSegment(x), fuzzy));
  if (known(joined)) return [joined];
  const lines = seg.split(/\s*\n\s*/).filter((l) => l.trim());
  if (lines.length > 1 && lines.some(known)) return lines.flatMap((l) => repairMissingCommas(l, fuzzy));
  const words = joined.trim().split(/\s+/);
  if (words.length >= 2 && words.length <= 8) {
    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i).join(' ');
      const right = words.slice(i).join(' ');
      if (known(left) && known(right)) return [left, right];
    }
  }
  return [joined];
}

/**
 * Order-preserving union of ingredient lists read from several camera frames.
 * New items from later frames are inserted after their nearest preceding item
 * that is already present. Only dictionary-recognized items are merged in, so
 * OCR noise from individual frames doesn't accumulate.
 */
export function mergeIngredientLists(base: string[], next: string[]): string[] {
  const out = [...base];
  next.forEach((item, idx) => {
    if (out.includes(item) || !isKnownIngredient(item)) return;
    let anchor = -1;
    for (let j = idx - 1; j >= 0; j--) {
      const at = out.indexOf(next[j]);
      if (at !== -1) {
        anchor = at;
        break;
      }
    }
    out.splice(anchor + 1, 0, item);
  });
  return out;
}

/** Too long to be one ingredient: OCR lost the commas. */
const isOverlong = (seg: string) => seg.length > 90 || seg.trim().split(/\s+/).length > 8;

/**
 * Parse a raw label/website/OCR ingredient string into a normalized INCI array.
 * Handles "Ingredients:" headers, US "Drug Facts" panels (active + inactive),
 * line-wrapped OCR text, misread commas and trailing package text.
 */
export function parseIngredientList(text: string, opts: { fuzzy?: boolean } = {}): string[] {
  const fuzzy = !!opts.fuzzy;
  const t = text.replace(/\r/g, '').replace(/([a-z])-\s*\n\s*([a-z])/gi, '$1$2'); // "Dimethi-\ncone"

  let actives: string[] = [];
  let body = t;

  const inactive = t.match(/\binactive\s+ingredients?\b\s*[:.\-]?/i);
  if (inactive && inactive.index !== undefined) {
    // US Drug Facts: actives (with %) come before "Inactive ingredients".
    const head = t.slice(0, inactive.index);
    const activeStart = head.search(/\bactive\s+ingredients?\b/i);
    const activeSection = activeStart >= 0 ? head.slice(activeStart).split(/\b(uses|warnings?)\b/i)[0] : '';
    actives = extractDrugFactsActives(activeSection, fuzzy);
    body = t.slice(inactive.index + inactive[0].length);
  } else {
    // Tolerates OCR misreads: "NGREDIENTS", "INGREDlENTS", "lngredients".
    const header = t.match(/\b([il1|]?n?gr[eéc]d[il1|!]?[eé]nts?|ingrédients|inci|composition)\b\s*[:.\-]?/i);
    if (header && header.index !== undefined) body = t.slice(header.index + header[0].length);
  }

  const stop = body.search(STOP_MARKERS);
  if (stop > 0) body = body.slice(0, stop);

  let segments = splitTopLevel(body);
  // OCR often reads commas as periods or drops them: fall back to periods / line breaks.
  if (segments.length <= 2 || segments.some((x) => isOverlong(x.replace(/\n/g, ' ')))) {
    segments = splitTopLevel(segments.length <= 2 ? body.replace(/\.\s+/g, ', ').replace(/\n/g, ', ') : body.replace(/\.\s+/g, ', '));
  }
  segments = segments.flatMap((seg) => repairMissingCommas(seg, fuzzy));

  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of actives) {
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  for (const piece of segments) {
    const cleaned = cleanSegment(piece);
    if (!cleaned || isOverlong(cleaned)) continue;
    const name = normalizeIngredient(cleaned, fuzzy);
    if (!name || name.length < 2 || !/[a-z]{2}/.test(name) || seen.has(name)) continue;
    // Package text that slipped past the stop markers ("m usa", "co. ltd").
    if (!isKnownIngredient(name) && PACKAGE_WORDS.test(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/** How convincing a parsed list is (used by the auto label scanner). */
export function scoreIngredientList(list: string[]): { total: number; known: number; good: boolean } {
  const known = list.filter(isKnownIngredient).length;
  const good = known >= 5 || (known >= 3 && list.length >= 4 && known / list.length >= 0.5);
  return { total: list.length, known, good };
}

// ---------------------------------------------------------------------------
// 2. Rule Set 1 — base type, actives, pilling score
// ---------------------------------------------------------------------------

export function classifyBaseType(all: string[]): BaseType {
  // UV filters are actives, not the vehicle. US Drug Facts labels also list them
  // first regardless of amount, which would hide the real base (water/silicone).
  const ings = all.filter((i) => !ORGANIC_UV_FILTERS.has(i) && i !== 'zinc oxide' && i !== 'titanium dioxide');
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
