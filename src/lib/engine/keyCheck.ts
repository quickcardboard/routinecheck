import { ACTIVE_INGREDIENTS, ALIASES, ORGANIC_UV_FILTERS } from './ingredientsDictionary';
import { STRONG_FRAGRANCE_ALLERGENS } from './interactions';
import { isKnownIngredient, KNOWN_NAMES, levenshtein } from './parser';
import { hasCjk } from './cjkInci';

/**
 * The ingredients that change a verdict: actives, strong fragrance
 * allergens, sunscreen filters, fragrance itself. A scan that misses one of
 * these gives wrong advice; a missed "sodium citrate" changes nothing.
 */
export const isKeyIngredient = (n: string) =>
  n in ACTIVE_INGREDIENTS || n in STRONG_FRAGRANCE_ALLERGENS || ORGANIC_UV_FILTERS.has(n) || n === 'fragrance' || n === 'alcohol denat.';

const canon = (n: string) => {
  const c = ALIASES[n] ?? n;
  return c === 'parfum' ? 'fragrance' : c;
};

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

let others: string[] | null = null;
/** True if an ordinary (not key) ingredient is at least as close a match. */
function closerToOther(sq: string, d: number) {
  others ??= KNOWN_NAMES.filter((n) => !isKeyIngredient(canon(n))).map(squash);
  return others.some((o) => Math.abs(o.length - sq.length) <= d && levenshtein(sq, o, d) <= d);
}

let keys: { name: string; sq: string }[] | null = null;
function keyNames() {
  if (!keys) {
    const names = new Set<string>([
      ...Object.keys(ACTIVE_INGREDIENTS),
      ...Object.keys(STRONG_FRAGRANCE_ALLERGENS),
      ...ORGANIC_UV_FILTERS,
      'fragrance',
      'parfum',
      'alcohol denat.',
    ]);
    // Alias spellings of key names too ("vitamin a" is retinol, "aqua" isn't key).
    for (const [alias, to] of Object.entries(ALIASES)) if (isKeyIngredient(to)) names.add(alias);
    keys = [...names].filter((n) => squash(n).length >= 5).map((name) => ({ name, sq: squash(name) }));
  }
  return keys;
}

export interface KeySuggestion {
  /** What the scan read, as it is in the list. */
  read: string;
  /** The key ingredient it probably is. */
  name: string;
}

/**
 * Unrecognised names in a scanned list that are probably a misread key
 * ingredient ("retinyl palmtate", "benzyisalicylate"). Too loose to apply on
 * our own (a wrong active means a wrong warning), so the review screen asks.
 */
export function suggestKeyIngredients(list: string[]): KeySuggestion[] {
  const have = new Set(list);
  const out: KeySuggestion[] = [];
  for (const read of list) {
    if (isKnownIngredient(read) || hasCjk(read)) continue;
    const sq = squash(read);
    if (sq.length < 5) continue;
    let best: string | undefined;
    let bestD = Infinity;
    let tie = false;
    for (const k of keyNames()) {
      const maxD = k.sq.length < 10 ? Math.max(1, Math.floor(k.sq.length * 0.2)) : Math.floor(k.sq.length * 0.3);
      let d = Math.abs(k.sq.length - sq.length) <= maxD ? levenshtein(sq, k.sq, maxD) : 99;
      // The name glued to its neighbour: "benzylsalicylatecitronellol".
      if (d > maxD && k.sq.length >= 8 && sq.includes(k.sq)) d = maxD;
      if (d > maxD) continue;
      if (d < bestD) {
        best = k.name;
        bestD = d;
        tie = false;
      } else if (d === bestD && canon(k.name) !== canon(best!)) tie = true;
    }
    if (!best || tie || closerToOther(sq, bestD)) continue;
    const canonical = canon(best);
    if (have.has(canonical) || out.some((s) => s.name === canonical)) continue;
    out.push({ read, name: canonical });
  }
  return out;
}

/**
 * Put the confirmed name in place of the misread one in the list text,
 * keeping the rest of the text as it was. The text is the raw scan, so the
 * read name can sit there in capitals, split over a line or hyphenated.
 */
export function replaceInList(text: string, read: string, name: string): string {
  const chars = [...read.replace(/[\s-]+/g, '')].map((c) => c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
  const re = new RegExp(`(^|[^a-z0-9])${chars.join('[\\s-]*')}(?![a-z0-9])`, 'i');
  if (re.test(text)) return text.replace(re, (_m, pre: string) => pre + name);
  return text;
}
