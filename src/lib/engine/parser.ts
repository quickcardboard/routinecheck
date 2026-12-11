import { guessHairCategory, guessHairCategoryFromName } from './hair';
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
  isSilicone,
  isSiliconePowder,
  isFilmFormer,
} from './ingredientsDictionary';
import { COMMON_INCI } from './commonInci';
import { CJK_INCI, CJK_KEYS, cjkKey, hasCjk } from './cjkInci';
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
// Alias spellings are match targets too ("pertume" → perfume → fragrance).
export const KNOWN_NAMES = [...new Set([...KNOWN_SET, ...Object.keys(ALIASES).filter((k) => k.length >= 6)])];

/** In the dictionary itself, not just shaped like a polymer or silicone name. */
const isListedIngredient = (name: string) => KNOWN_SET.has(name) || name in ALIASES;

/** True if a normalized name is a recognized INCI name (dictionary hit). */
export const isKnownIngredient = (name: string) =>
  KNOWN_SET.has(name) ||
  name in ALIASES ||
  // Name patterns ("…acrylates…", "…siloxane") only for names that look like
  // one: not a 60-letter run of glued OCR text.
  (!/[a-z0-9]{26,}/.test(name) && name.split(' ').length <= 7 && (isSilicone(name) || isSiliconePowder(name) || isFilmFormer(name)));

const CJK_CHAR = '\\p{Script=Hangul}\\p{Script=Han}\\p{Script=Katakana}\\p{Script=Hiragana}ー';
const CJK_GAP = new RegExp(`(?<=[${CJK_CHAR}])[ \\t]+(?=[${CJK_CHAR}])`, 'gu');

/**
 * Split on commas/semicolons/bullets that are NOT inside parentheses, and not
 * between digits ("1,2-Hexanediol").
 */
/**
 * OCR often loses a closing bracket. An opening "(" with no ")" within a
 * normal name length would swallow the rest of the list as one segment, so
 * such brackets are dropped before splitting.
 */
function dropUnclosedBrackets(text: string, maxSpan = 70): string {
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] !== '(' && chars[i] !== '[') continue;
    let depth = 0;
    let closed = false;
    for (let j = i; j < Math.min(chars.length, i + maxSpan); j++) {
      if (chars[j] === '(' || chars[j] === '[') depth++;
      else if (chars[j] === ')' || chars[j] === ']') depth--;
      if (depth === 0) {
        closed = true;
        break;
      }
    }
    if (!closed) chars[i] = ' ';
  }
  return chars.join('');
}

function splitTopLevel(rawText: string): string[] {
  const text = dropUnclosedBrackets(rawText);
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(' || ch === '[') depth++;
    if ((ch === ')' || ch === ']') && depth > 0) depth--;
    const digitComma = ch === ',' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '');
    if (depth === 0 && !digitComma && (ch === ',' || ch === ';' || ch === '•' || ch === '·' || ch === '|' || ch === '、')) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function levenshtein(a: string, b: string, max: number): number {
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

/** Every word used in a known name: "hydrolyzed", "glyceryl", "parfum"… */
let vocab: Set<string> | null = null;
function knownWords(): Set<string> {
  if (!vocab) {
    vocab = new Set();
    for (const n of [...KNOWN_NAMES, ...Object.keys(ALIASES)]) for (const w of n.split(/[\s/]+/)) if (/^[a-z]{4,}$/.test(w)) vocab.add(w);
  }
  return vocab;
}

/**
 * Curved bottles lose a letter or two where a printed line starts or ends:
 * "ydrolyzed elastin", "arfum", "glycer". Restore the first word's start and
 * the last word's end when exactly one known word fits.
 */
function repairEdgeLetters(s: string): string {
  if (isKnownIngredient(s) || s in ALIASES) return s;
  const words = s.split(' ');
  const V = knownWords();
  const fix = (w: string, atStart: boolean): string => {
    if (w.length < 4 || !/^[a-z]+$/.test(w) || V.has(w)) return w;
    let hit = '';
    for (const k of V) {
      const d = k.length - w.length;
      if (d < 1 || d > (w.length >= 6 ? 3 : 2)) continue;
      if (atStart ? k.endsWith(w) : k.startsWith(w)) {
        if (hit && hit !== k) return w; // ambiguous: leave it
        hit = k;
      }
    }
    return hit || w;
  };
  words[0] = fix(words[0], true);
  if (words.length > 1) words[words.length - 1] = fix(words[words.length - 1], false);
  else if (words[0] === s) words[0] = fix(words[0], false);
  const out = words.join(' ');
  // Only keep the repair if it lands on a real ingredient name.
  return out !== s && isKnownIngredient(ALIASES[out] ?? out) ? out : s;
}

export function normalizeIngredient(raw: string, fuzzy = false): string {
  let s = raw
    .toLowerCase()
    .replace(/[*†‡®™]/g, '')
    .replace(/\d+(\.\d+)?\s*%/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[^\p{L}\p{N}(]+/u, '') // leading OCR noise: "— water", ". glycerin", "] 정제수"
    .replace(/[^\p{L}\p{N})\]]+$/u, '') // trailing ".", ":", "—"
    .trim();

  // Korean / Japanese label names → INCI (before parentheses are stripped:
  // "トリ(カプリル酸/カプリン酸)グリセリル" needs them).
  if (hasCjk(s)) return lookupCjk(s, fuzzy);

  // "C.I. 19140", "C I 42090" → "ci 19140"
  s = s.replace(/\bc\s?\.?\s?i\s?\.?\s*(\d{5})\b/g, 'ci $1');

  // "arfum (Fragrance)": when the name itself is unreadable, a known name in
  // trailing brackets is the better reading.
  const trailing = s.match(/^(.*?)\s*[([]([^)\]]+)[)\]]$/);
  if (trailing && trailing[1] && !/[([]/.test(trailing[1])) {
    const inner = ALIASES[trailing[2].trim()] ?? trailing[2].trim();
    const outer = trailing[1].trim();
    if (isKnownIngredient(inner) && !isKnownIngredient(ALIASES[outer] ?? outer) && !isKnownIngredient(fuzzy ? fuzzyCorrect(outer) : outer)) s = inner;
  }

  // "Titanium Dioxide (CI 77891)" → "titanium dioxide"; "(Water)" alone → "water"
  const withoutParens = s.replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').trim();
  if (withoutParens) s = withoutParens;
  else s = s.replace(/[()[\]]/g, '').trim();
  // Unbalanced leftovers from sloppy lists: "Camellia Sinensis) Green Tea) Extract", "Zinc Oxide]"
  s = s.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ').trim();

  // "Water/Aqua/Eau", "Aqua\Water"
  if (/[/\\]/.test(s)) {
    const parts = s.split(/\s*[/\\]\s*/);
    if (parts.some((p) => p === 'water' || p === 'aqua' || p === 'eau')) s = 'water';
    // Bilingual "Parfum/Fragrance", "Huile/Oil": keep the part we know.
    else if (!isKnownIngredient(s) && parts.every((p) => isKnownIngredient(p) || !p.includes(' '))) {
      const hit = parts.find((p) => p === 'fragrance' || p === 'parfum') ? 'fragrance' : parts.find((p) => isKnownIngredient(p));
      if (hit) s = hit;
    }
  }

  if (fuzzy) {
    // Common OCR letter/digit swaps inside words: "silic0ne", "g1ycerin"
    s = s.replace(/(?<=[a-z])0(?=[a-z])/g, 'o').replace(/(?<=[a-z])1(?=[a-z])/g, 'l');
  }
  if (fuzzy) s = repairEdgeLetters(s);
  // "Water (Aqua) (Eau)" with the spaces and brackets lost.
  if (/^(water|aqua|eau){2,3}$/.test(s.replace(/[^a-z]/g, ''))) s = 'water';
  // "Aqua (Waten", "Water (Aqna)": a misread second name for water.
  if (fuzzy && /^(aqua|water|eau) [a-z]{3,5}$/.test(s) && /^(w.?ter|wa.?er|wat.?r|wate.?|a.?ua|aq.?a|eau)$/.test(s.split(' ')[1])) s = 'water';
  s = ALIASES[s] ?? CJK_INCI[s] ?? s; // CJK_INCI also holds Japanese Latin abbreviations: "bg", "edta-2na"
  if (fuzzy) s = ALIASES[fuzzyCorrect(s)] ?? fuzzyCorrect(s);
  return s;
}

/** Korean/Japanese name → INCI. Unknown names are kept (in normalized form). */
function lookupCjk(raw: string, fuzzy: boolean): string {
  const key = cjkKey(raw);
  const noParens = cjkKey(raw.replace(/\s*[(（][^)）]*[)）]\s*/g, ''));
  const hit = CJK_INCI[key] ?? CJK_INCI[noParens];
  if (hit) return hit;
  if (fuzzy && key.length >= 4) {
    // Dense scripts: one wrong character in a 4-char name is already a lot.
    const maxDist = key.length >= 15 ? 3 : key.length >= 8 ? 2 : 1;
    let best: string | undefined;
    let bestDist = maxDist + 1;
    for (const k of CJK_KEYS) {
      const d = levenshtein(key, k, maxDist);
      if (d < bestDist) {
        best = k;
        bestDist = d;
      }
    }
    if (best && bestDist <= maxDist) return CJK_INCI[best];
  }
  // The last name often runs into the maker's name on the next line
  // ("香料" + "花王株式会社" → "香料花王"): accept a known name plus a short tail.
  let prefix = '';
  for (const k of CJK_KEYS) if (k.length >= 2 && k.length > prefix.length && key.startsWith(k)) prefix = k;
  if (prefix && key.length - prefix.length <= 3) return CJK_INCI[prefix];
  return key;
}

/**
 * OCR sometimes drops the "、"/"," between Korean/Japanese names, and there are
 * no spaces to split on. Segment the run into known names if it fits exactly.
 */
function segmentCjk(raw: string): string[] | null {
  const key = cjkKey(raw);
  if (!hasCjk(key) || CJK_INCI[key] || key.length < 4) return null;
  const best: (string[] | null)[] = Array(key.length + 1).fill(null);
  best[0] = [];
  for (let i = 0; i < key.length; i++) {
    if (!best[i]) continue;
    for (let j = i + 1; j <= Math.min(key.length, i + 45); j++) {
      const piece = key.slice(i, j);
      if (CJK_INCI[piece] && (!best[j] || best[j]!.length > best[i]!.length + 1)) best[j] = [...best[i]!, piece];
    }
  }
  const out = best[key.length];
  return out && out.length > 1 ? out : null;
}

/**
 * Last resort for damaged Korean/Japanese OCR: separators AND characters lost
 * ("メトシイヒ酸エチヘキシルタール" = メトキシケイヒ酸エチルヘキシル + エタノール).
 * Fits dictionary names into the run, allowing about one missing/wrong character
 * in three, and keeps the result only if most of the run is explained.
 */
function approxSegmentCjk(raw: string): string[] | null {
  const s = cjkKey(raw).replace(/[()]/g, '');
  const n = s.length;
  if (!hasCjk(s) || n < 2 || n > 400) return null;
  const score: number[] = Array(n + 1).fill(-Infinity);
  const covered: number[] = Array(n + 1).fill(0);
  const parts: string[][] = Array(n + 1);
  score[0] = 0;
  parts[0] = [];
  for (let i = 0; i < n; i++) {
    if (score[i] === -Infinity) continue;
    if (score[i] - 1 > score[i + 1]) {
      score[i + 1] = score[i] - 1; // unexplained character
      covered[i + 1] = covered[i];
      parts[i + 1] = parts[i];
    }
    for (const [k, original] of APPROX_KEYS) {
      if (k[0] !== s[i] && k[1] !== s[i] && k[0] !== s[i + 1]) continue;
      const maxD = k.length < 6 ? (k.length < 4 ? 0 : 1) : Math.floor(k.length * 0.2);
      for (let m = Math.max(2, k.length - maxD); m <= Math.min(n - i, k.length + 1); m++) {
        const d = levenshtein(s.slice(i, i + m), k, maxD);
        if (d > maxD) continue;
        const sc = score[i] + k.length - 2 * d;
        if (sc > score[i + m]) {
          score[i + m] = sc;
          covered[i + m] = covered[i] + m;
          parts[i + m] = [...parts[i], original];
        }
      }
    }
  }
  // Keep it only if dictionary names explain most of the run.
  return parts[n]?.length && covered[n] >= n * 0.6 ? parts[n] : null;
}

/** CJK dictionary keys without brackets (OCR drops them), for approximate matching. */
const APPROX_KEYS: [string, string][] = CJK_KEYS.filter((k) => k.length >= 3 && hasCjk(k)).map((k) => [k.replace(/[()]/g, ''), k]);

/** Where the ingredient list ends on a package: warnings, directions, address… */
const STOP_MARKERS =
  /\b(may contain|peut contenir|warnings?|directions|how to use|other information|questions\b|distributed by|dist\.? by|manufactured (by|for)|mfd\.? (by|for)|made in|product of|keep out of reach|for external use|caution|net wt|net\.? wt|best before|exp(iry|iration)?\b|lot\b|batch\b|www\.|https?:|f[.\s]*[il1]?[.\s]*l[.\s]*#|#\s*t?\d{5,}|where facilities|do not (fill|rinse|refill)|imp\.? by|\bref\s*[:.]|\S+\s+cosm[ée]tics?\b|\bs\.\s?[al]\.(?=[\s,]|$)|\bgmbh\b|\bltd\b|\bllc\b|\bs\.p\.a\b|warn[a-z]{0,4}\s*:|(in)?flammable|contents? under|fait aux?\b|mat[ée]riaux|imported materials|distr\.|\(distr)|\+\/-|\[\+\/-\]|사용시의?주의사항|주의사항|사용방법|사용법|제조업자|제조판매업자|책임판매업자|제조번호|사용기한|내용량|원산지|제조국|고객상담|使用上の注意|ご使用上の注意|ご注意|使用方法|使い方|製造販売元|発売元|販売元|内容量|原産国|お問い?合わ?せ|株式会社|〒/i;

/** Lines like "Avobenzone 3% ....... Sunscreen" in a US Drug Facts panel. */
function extractDrugFactsActives(section: string, fuzzy: boolean): string[] {
  // Every "name 3%" pair, whether one per line (US Drug Facts) or run
  // together in a sentence (Canadian bilingual: "Active ingredients (w/w) /
  // Ingrédients actifs (p/p) Homosalate 15%, Octocrylene 10%, …"). Names
  // can't span brackets or slashes, so the bilingual header never sticks.
  const out: string[] = [];
  for (const m of section.matchAll(/([\p{L}][\p{L}0-9 \-]*?)\s*\(?\s*\d+(?:[.,]\d+)?\s*%/gu)) {
    const words = m[1].trim().split(/\s+/);
    // Columns flattened into one line ("…3% Sunscreen Homosalate 10%"): keep
    // the longest known tail, else the last few words.
    let name = '';
    for (let k = Math.min(5, words.length); k >= 1 && !name; k--) {
      const n = normalizeIngredient(words.slice(-k).join(' '), fuzzy);
      if (isKnownIngredient(n)) name = n;
    }
    name ||= normalizeIngredient(words.slice(-3).join(' '), fuzzy);
    if (name.length >= 3 && !out.includes(name)) out.push(name);
  }
  return out;
}

/** Gibberish from dot leaders / glare: "wvverrvrminnsinssnmnssn". */
const isJunkWord = (w: string) =>
  /(.)\1{3,}/.test(w) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(w) || (/^[^\p{L}]*$/u.test(w) && !/^\d/.test(w));

function cleanSegment(seg: string): string {
  return seg
    .replace(/[.…·_~-]{3,}/g, ' ') // dot leaders
    .split(/\s+/)
    .filter((w) => w && !isJunkWord(w.toLowerCase()))
    .join(' ');
}

const WARNING_WORDS =
  /\b(contact|avoid|eyes?|rinse|keep out|children|external|discontinue|irritation|rincer|yeux|enfants|éviter|eviter|usage|augen|kindern|vermeiden|ojos|evitar|niños|occhi|evitare|bambini|dermatologically|tested|testé|apply|applicare|appliquer|directions|warning|attention|avertissement|caution|precautions?|made in|fabriqué|hergestellt)\b/;
const PACKAGE_WORDS = /\b(usa|u\.s\.a|korea|france|japan|china|canada|inc|ltd|llc|co|corp|seoul|tel|ml|fl\.? ?oz|oz|ingredients?)\b/;

/** Known Latin names with spaces/punctuation removed: "sodiumhyaluronate" → "sodium hyaluronate". */
let squashed: Map<string, string> | null = null;
const squash = (x: string) => x.replace(/[^a-z0-9]/g, '');

/**
 * OCR sometimes loses the spaces too: "SODIUMHYALURONATESALICYLICACID". Split a
 * long unknown word into known names that join up to exactly that word.
 */
function expandGlued(text: string): string {
  return text.replace(/[A-Za-z][A-Za-z0-9-]{11,}/g, (word) => {
    const w = word.toLowerCase();
    if (isKnownIngredient(w)) return word;
    if (!squashed) {
      squashed = new Map();
      for (const n of KNOWN_NAMES) if (/^[a-z0-9 ,\-/()]+$/.test(n) && squash(n).length >= 4) squashed.set(squash(n), n);
    }
    const flat = squash(w);
    const cut: (number | null)[] = [0, ...Array(flat.length).fill(null)];
    const from: number[] = Array(flat.length + 1).fill(-1);
    for (let i = 0; i < flat.length; i++) {
      if (cut[i] === null) continue;
      for (let j = i + 4; j <= flat.length; j++) {
        if (!squashed.has(flat.slice(i, j))) continue;
        if (cut[j] === null || cut[i]! + 1 < cut[j]!) {
          cut[j] = cut[i]! + 1;
          from[j] = i;
        }
      }
    }
    if (cut[flat.length] === null || cut[flat.length]! < 2) return word;
    const names: string[] = [];
    for (let j = flat.length; j > 0; j = from[j]) names.unshift(squashed.get(flat.slice(from[j], j))!);
    return names.join(', ');
  });
}

/**
 * A run of words with the commas lost ("COCAMIDOPROPYL BETAINE PARFUM SODIUM
 * CHLORIDE CITRIC ACID"): split it into the fewest known ingredient names that
 * cover the most words. Words that fit nothing are kept together as one
 * leftover item. Returns null unless most of the words are covered.
 */
function segmentLatin(text: string, known: (x: string) => boolean): string[] | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 3 || hasCjk(text)) return null;
  const MAX = 6;
  // best[i]: [covered words, pieces] for words[0..i)
  const best: { cov: number; n: number; prev: number; ok: boolean }[] = [{ cov: 0, n: 0, prev: -1, ok: false }];
  for (let i = 1; i <= words.length; i++) {
    let cur = { cov: -1, n: 0, prev: -1, ok: false };
    for (let j = Math.max(0, i - MAX); j < i; j++) {
      const isKnown = known(words.slice(j, i).join(' '));
      if (!isKnown && i - j > 1) continue; // unknown text is skipped one word at a time
      const cov = best[j].cov + (isKnown ? i - j : 0);
      const n = best[j].n + 1;
      if (cov > cur.cov || (cov === cur.cov && n < cur.n)) cur = { cov, n, prev: j, ok: isKnown };
    }
    best.push(cur);
  }
  if (best[words.length].cov < words.length * 0.6) return null;
  const parts: string[] = [];
  let leftover: string[] = [];
  const pieces: { from: number; to: number; ok: boolean }[] = [];
  for (let i = words.length; i > 0; i = best[i].prev) pieces.unshift({ from: best[i].prev, to: i, ok: best[i].ok });
  for (const p of pieces) {
    if (p.ok) {
      if (leftover.length) parts.push(leftover.join(' '));
      leftover = [];
      parts.push(words.slice(p.from, p.to).join(' '));
    } else leftover.push(...words.slice(p.from, p.to));
  }
  if (leftover.length) parts.push(leftover.join(' '));
  return parts.length > 1 ? parts : null;
}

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
  const cjkParts = segmentCjk(joined) ?? (fuzzy ? approxSegmentCjk(joined) : null);
  if (cjkParts) return cjkParts;
  const latinParts = segmentLatin(joined, known);
  if (latinParts) return latinParts;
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
/**
 * Does an unrecognised name at least look like an ingredient? Its words are
 * (close to) words used in real INCI names, or shaped like them ("-ate",
 * "extract", "PEG-"). Label prose, addresses and OCR noise are not.
 */
export function looksLikeInci(name: string): boolean {
  if (isKnownIngredient(name) || hasCjk(name)) return true;
  const words = name.toLowerCase().split(/[\s/,()-]+/).filter((w) => /[a-z]/.test(w));
  if (!words.length || words.length > 6) return false;
  const V = knownWords();
  const inciWord = (w: string) => {
    if (/^(peg|ppg|ci|c\d+|poly\w*|sodium|potassium|disodium|magnesium|calcium|zinc|hydrogenated|hydrolyzed)$/.test(w)) return true;
    if (w.length < 5) return false;
    if (V.has(w)) return true;
    if (/(extract|oil|butter|wax|acid|ate|ide|ine|ol|one|ene|ane|ium|yl|ose|ein|amine|ester|polymer|glycol|glycerin|ferment|filtrate|powder|juice|water)$/.test(w)) return true;
    const maxD = w.length >= 8 ? 2 : 1;
    for (const v of V) if (Math.abs(v.length - w.length) <= maxD && levenshtein(w, v, maxD) <= maxD) return true;
    return false;
  };
  // Botanicals end in the plant part or preparation: "Opuntia Ficus-Indica Stem Extract".
  if (/^(extract|oil|butter|wax|juice|water|powder|seed|leaf|root|flower|fruit|stem|bark|peel|kernel|filtrate|ferment|callus|culture|lysate|gum|resin)$/.test(words[words.length - 1]) && words.length >= 2) return true;
  // Most of its words, not one: "alaide de materiaux americains" has an "-ide".
  const long = words.filter((w) => w.length >= 3);
  return long.length > 0 && long.filter(inciWord).length * 2 >= long.length;
}

/**
 * OCR runs on past the list into directions, warnings and addresses. Drop
 * the trailing items that aren't ingredients ("warng:flammable", "scan be",
 * "demert brandsdistr"), stopping at the last real name.
 */
export function trimTrailingJunk(list: string[]): string[] {
  let lastKnown = list.length - 1;
  while (lastKnown >= 0 && !isKnownIngredient(list[lastKnown])) lastKnown--;
  return [...list.slice(0, lastKnown + 1), ...list.slice(lastKnown + 1).filter(looksLikeInci)];
}

export function mergeIngredientLists(base: string[], next: string[]): string[] {
  const out = [...base];
  const canon = (x: string) => (x === 'parfum' ? 'fragrance' : x);
  next.forEach((item, idx) => {
    if (out.some((o) => canon(o) === canon(item)) || !isKnownIngredient(item)) return;
    // The other read garbled this same name ("capryiylgycol"): use the clean one.
    const sq = squash(item);
    const maxD = Math.max(2, Math.floor(sq.length * 0.25));
    const garbled = out.findIndex((o) => !isKnownIngredient(o) && !hasCjk(o) && Math.abs(squash(o).length - sq.length) <= maxD && levenshtein(squash(o), sq, maxD) <= maxD);
    if (garbled !== -1) {
      out[garbled] = item;
      return;
    }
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
  const t = text
    .normalize('NFKC') // full-width "，：（）Ｎａ" → ",:()Na"
    .replace(/\r/g, '')
    .replace(/([a-z])-\s*\n\s*([a-z])/gi, '$1$2') // "Dimethi-\ncone"
    .replace(/(\d),\s+(?=\d+-[a-z])/gi, '$1,') // "Diethylhexyl 2, 6-Naphthalate"
    .replace(CJK_GAP, '') // OCR spaces between Korean/Japanese characters
    .replace(new RegExp(`(?<=[${CJK_CHAR}])\\n(?=[${CJK_CHAR}])`, 'gu'), ''); // CJK names wrap without hyphens

  let actives: string[] = [];
  let body = t;
  let hasHeader = true;

  // Tolerates OCR losing the I or the space: "nactiveingredients".
  const inactive = t.match(/(?:\b[il1|]|(?<![a-z]))nactive\s*ingr[eé]?d?[il1|]?ents?\b\s*[:.\-]?/i);
  const jpOther = t.match(/その他の成分\s*[:]?/);
  const jpActive = t.search(/有効成分/);
  // Plain "成分:" / "성분:" too (NFKC has already turned "：" into ":").
  const cjkHeader = t.match(/(?:全成分|전성분|성분명|\[성분\]|【成分】|表示成分|(?<![有効])[成威戌戍]分\s*:|(?<![전])성분\s*:)\s*[:\]】)]?/);
  if (jpOther && jpOther.index !== undefined && jpActive >= 0 && jpActive < jpOther.index) {
    // Japanese quasi-drug (医薬部外品): 有効成分 … その他の成分 …
    const activeText = t.slice(jpActive, jpOther.index).replace(/^有効成分\s*[:]?/, '');
    actives = splitTopLevel(activeText.replace(/\n/g, '、'))
      .map((x) => normalizeIngredient(cleanSegment(x), fuzzy))
      .filter((x) => x.length >= 1 && (isKnownIngredient(x) || hasCjk(x)));
    body = t.slice(jpOther.index + jpOther[0].length);
  } else if (cjkHeader && cjkHeader.index !== undefined) {
    body = t.slice(cjkHeader.index + cjkHeader[0].length);
  } else if (inactive && inactive.index !== undefined) {
    // US Drug Facts: actives (with %) come before "Inactive ingredients".
    const head = t.slice(0, inactive.index);
    const activeStart = head.search(/\bactive\s+ingredients?\b/i);
    // No readable "Active ingredients" header: the "name 3%" pairs just
    // before the inactive list are the actives anyway.
    const activeSection = (activeStart >= 0 ? head.slice(activeStart) : head.split(/\n/).slice(-4).join('\n')).split(/\b(uses|warnings?)\b/i)[0];
    actives = extractDrugFactsActives(activeSection, fuzzy);
    body = t.slice(inactive.index + inactive[0].length);
    // "Inactive ingredients: For list of inactive ingredients go to
    // www.brand.ca/info" — the list isn't on this label at all.
    if (
      /^[^,]{0,60}?\b(for (a |the )?(full |complete )?list|see|visit|refer to)\b[^,]{0,120}?(www\.|\.com|\.ca|website|site|box|carton|package)/i.test(body) ||
      /^[^,]{0,200}?(www\.|https?:)/i.test(body) // OCR mangled the wording, but a web address comes before any list
    )
      body = '';
  } else {
    // Tolerates OCR misreads: "NGREDIENTS", "INGREDlENTS", "lngredients".
    // Prefer a header followed by a colon: claims like "contains no animal
    // derived ingredients, silicones…" often come first on the label.
    const headers = [...t.matchAll(/\b([il1|]?n?gr[eéc]d[il1|!]?[eé]nts?|ingrédients|inci|composition)\b\s*[:.\-]?/gi)];
    const header = headers.find((h) => /[:\-]\s*$/.test(h[0])) ?? headers[headers.length - 1];
    if (header && header.index !== undefined) body = t.slice(header.index + header[0].length);
    else hasHeader = false;
  }

  if (hasHeader) {
    const stop = body.search(STOP_MARKERS);
    return listFromBody(stop >= 0 ? body.slice(0, stop) : body, actives, fuzzy);
  }
  // No header found (OCR missed it): warnings or an address may come *before*
  // the list, so try each stretch between stop markers and keep the best.
  const cuts = [0, ...[...body.matchAll(new RegExp(STOP_MARKERS.source, 'gi'))].map((m) => m.index!), body.length];
  let best: string[] = [];
  let bestKnown = -1;
  for (let i = 0; i < cuts.length - 1; i++) {
    const chunk = body.slice(cuts[i], cuts[i + 1]).replace(STOP_MARKERS, '');
    if (chunk.trim().length < 3) continue;
    const list = listFromBody(chunk, actives, fuzzy);
    const known = list.filter(isKnownIngredient).length;
    if (known > bestKnown) {
      best = list;
      bestKnown = known;
    }
  }
  return best;
}

/** Fragrance, actives and sunscreen filters: the names a scan must not lose. */
const isVerdictName = (n: string) => n === 'fragrance' || n === 'parfum' || n in ACTIVE_INGREDIENTS || ORGANIC_UV_FILTERS.has(n);

const NEGATION = /^(sans|no|non|without|ohne|senza|sin|sem|zero|0%|free|frei|libre|nicht|kein|keine|bez|utan|uden|zonder)$/;
const NEGATION_WORDS = ['sans', 'without', 'ohne', 'senza', 'zonder', 'keine'];
/** "sans", also as OCR misreads it ("sahs", "sars"). */
const isNegation = (w: string) => NEGATION.test(w) || (w.length >= 4 && NEGATION_WORDS.some((n) => levenshtein(w, n, 1) <= 1));

/**
 * Pull known ingredient names out of a run of words with the commas lost:
 * "haianune ohalorohydrate capryluicfcaprc trigeyte alcohol parfum". Longest
 * names first; short single words only when spelled exactly, and never after
 * "sans", "no", "free"… ("sans parfum", "alcohol free").
 */
function rescueKnown(text: string): string[] {
  const words = text.toLowerCase().split(' ');
  const used = new Array(words.length).fill(false);
  const hits: { at: number; name: string }[] = [];
  for (let n = Math.min(5, words.length); n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const phrase = words.slice(i, i + n).join(' ').replace(/^[^a-z0-9(]+|[^a-z0-9)]+$/g, '');
      if (phrase.length < 5) continue;
      // Several words: a real dictionary name. One word: name patterns are fine.
      const ok = (x: string) => (n > 1 ? isListedIngredient(x) : isKnownIngredient(x));
      const exact = normalizeIngredient(phrase, false);
      let name = ok(exact) ? exact : '';
      if (!name && phrase.length >= 6) {
        // Shorter words only when they land on a name that changes the advice
        // ("parfuim", "pertume"): a loose match on anything else adds noise.
        const f = normalizeIngredient(phrase, true);
        if (ok(f) && (phrase.length >= 10 || isVerdictName(f))) name = f;
      }
      if (!name) continue;
      if (isNegation(words[i - 1] ?? '') || /^-?free\b|^frei\b/.test(words[i + n] ?? '') || /-free$/.test(words[i + n - 1])) continue;
      for (let k = i; k < i + n; k++) used[k] = true;
      hits.push({ at: i, name });
    }
  }
  return hits.sort((a, z) => a.at - z.at).map((h) => h.name);
}

function listFromBody(body: string, actives: string[], fuzzy: boolean): string[] {
  body = expandGlued(body);
  let segments = splitTopLevel(body).flatMap((seg) => repairMissingCommas(seg, fuzzy));
  // OCR often reads commas as periods or drops them: fall back to periods / line breaks.
  if (segments.length <= 2 || segments.some((x) => isOverlong(x.replace(/\n/g, ' ')))) {
    segments = splitTopLevel(segments.length <= 2 ? body.replace(/\.\s+/g, ', ').replace(/\n/g, ', ') : body.replace(/\.\s+/g, ', '));
    segments = segments.flatMap((seg) => repairMissingCommas(seg, fuzzy));
  }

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
    if (!cleaned) continue;
    const whole = isOverlong(cleaned) ? '' : normalizeIngredient(cleaned, fuzzy);
    // A run where OCR lost the commas: keep the known names inside it.
    const nWords = cleaned.split(' ').length;
    if (fuzzy && !hasCjk(cleaned) && (!whole || (!isListedIngredient(whole) && nWords >= 2))) {
      const found = rescueKnown(cleaned);
      // A long garbled run: keep whatever real names are in it. A short one
      // that is only shaped like a name: only if the rescue explains it.
      const enough = !whole || (!isListedIngredient(whole) && nWords >= 3) || found.join(' ').split(' ').length >= nWords * 0.6 || found.some(isVerdictName);
      if (found.length && enough) {
        for (const n of found) if (!seen.has(n)) (seen.add(n), out.push(n));
        continue;
      }
    }
    if (!whole) continue;
    const name = whole;
    if (seen.has(name === 'parfum' ? 'fragrance' : name === 'fragrance' ? 'parfum' : '')) continue; // "Fragrance (Parfum)" read as two
    if (!name || seen.has(name) || !(/[a-z]{2}/.test(name) || (hasCjk(name) && name.length >= 2))) continue;
    // Package text that slipped past the stop markers ("m usa", "co. ltd").
    if (!isKnownIngredient(name) && PACKAGE_WORDS.test(name)) continue;
    // Warnings and directions that ran on after the list.
    if (!isKnownIngredient(name) && name.includes(' ') && WARNING_WORDS.test(name)) continue;
    // Korean letters glued to Latin junk ("에fngoasecodecada102"): a misread, not a name.
    if (!isKnownIngredient(name) && /[\uac00-\ud7a3]/.test(name) && /[a-z]{4,}/.test(name)) continue;
    // Barcodes and batch numbers read below the list.
    if (!isKnownIngredient(name) && /\d{8,}/.test(name.replace(/\s/g, ''))) continue;
    seen.add(name);
    out.push(name);
  }
  return fuzzy ? trimTrailingJunk(out) : out;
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

  // Well-known slip silicones count in the top 5; others matched only by
  // name pattern (often minor, like perfluorononyl dimethicone) in the top 3.
  if (top(5).some((i) => SILICONE_TRIGGERS.has(i)) || top(3).some(isSilicone)) return 'silicone';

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
  const n = ings.slice(0, 10).filter(isFilmFormer).length;
  return Math.min(3, n) as 0 | 1 | 2 | 3;
}

/**
 * How much a list reads like a cream: emulsifiers, fatty alcohols, butters and
 * occlusives near the top (2 each), lighter emollients (1 each). Serums and
 * toners rarely reach 3; most creams and lotions do. Silicone-only gel creams
 * don't, so they still need a name like "gel cream" to be told from a serum.
 */
const CREAM_STRONG = /^(cetearyl|cetyl|stearyl|behenyl|arachidyl) alcohol$|^glyceryl stearate|^peg-\d+ stearate$|^ceteareth-\d+$|^cetearyl glucoside$|olivate$|^potassium cetyl phosphate$|methylglucose (sesqui|di)stearate$|butter$|^petrolatum$|^lanolin$|^stearic acid$/;
const CREAM_LIGHT = /^caprylic\/capric triglyceride$|^squalane$|^hydrogenated polyisobutene$|^dimethicone$/;
export function creamScore(ings: string[]): number {
  return ings.slice(0, 12).reduce((n, i, k) => n + (CREAM_STRONG.test(i) ? 2 : CREAM_LIGHT.test(i) && (i !== 'dimethicone' || k < 5) ? 1 : 0), 0);
}

/** Best-effort category guess for scanned/pasted products. The user confirms it. */
export function guessCategory(ings: string[], base: BaseType): ProductCategory {
  const hair = guessHairCategory(ings);
  if (hair) return hair;
  if (ings.slice(0, 6).some((i) => SURFACTANTS.has(i))) return 'cleanser';
  if (ings.some((i) => PIGMENTS.has(i))) return ings[0] === 'talc' || ings[0] === 'mica' ? 'powder' : 'foundation_concealer';
  const hasOrganicFilter = ings.slice(0, 12).some((i) => ORGANIC_UV_FILTERS.has(i));
  const hasMineralHigh = ings.slice(0, 5).some((i) => i === 'zinc oxide' || i === 'titanium dioxide');
  if (hasOrganicFilter || hasMineralHigh) return 'sunscreen';
  // Two-phase makeup remover: water plus a volatile oil or silicone, nothing to emulsify them.
  if (ings[0] === 'water' && ings.slice(1, 3).some((i) => VOLATILE_SOLVENTS.has(i)) && creamScore(ings) < 2) return 'cleanser';
  if (base === 'oil' || base === 'anhydrous') return 'serum_oil_anhydrous';
  if (creamScore(ings) >= 3) return 'moisturizer';
  return 'serum_water';
}

/**
 * Makeup step from the product name (English, Korean, Japanese). Ingredients
 * alone can't tell a lipstick from a mascara, but the name usually can.
 * Order matters: "eye primer" is eye makeup, "powder foundation" is foundation.
 */
const NAME_RULES: [ProductCategory, RegExp][] = [
  ['setting_spray', /setting (spray|mist)|fixing (spray|mist)|makeup (setting|fixing|fix)|\bfixer\b|\bfix\+|픽서|フィックス|キープミスト|メイクキープ/i],
  ['lip_makeup', /\blip(s|stick)?\b|lip ?(gloss|tint|liner|oil|stain|lacquer|crayon|plump)|립|틴트|口紅|リップ|グロス|ルージュ/i],
  ['eye_makeup', /mascara|eye ?liner|eye ?shadow|eye ?palette|eye ?primer|\bbrows?\b|eyebrow|\bkohl\b|\blash(es)?\b|마스카라|아이라이너|아이섀도|섀도우|브로우|아이브로|マスカラ|アイライナー|アイシャドウ|アイブロウ|アイカラー|眉/i],
  // Blush before primer: "primer-infused blush" is a blush.
  ['blush_bronzer', /blush|bronzer|highlighter|contour|\bcheek|블러셔|블러쉬|치크|브론저|하이라이터|쉐딩|チーク|ハイライト|ブロンザー|シェーディング/i],
  ['primer', /primer|makeup base|메이크업 ?베이스|프라이머|化粧下地|下地|プライマー/i],
  ['foundation_concealer', /foundation|concealer|skin ?tint|tinted moisturi|\b[bc]c ?cream\b|cushion|파운데이션|컨실러|쿠션|비비|ファンデ|コンシーラー|クッション/i],
  ['powder', /powder|파우더|팩트|パウダー|おしろい/i],
];

/** Skin care step from its name, checked after makeup and hair (first match wins). */
const SKIN_NAME_RULES: [ProductCategory, RegExp][] = [
  ['sunscreen', /\bspf(\b|\d)|\buv (aqua|essence|gel|milk|fluid)|sunscreen|sun ?(cream|screen|stick|fluid|milk|gel|serum|essence)|écran solaire|protection solaire|선크림|선 ?스틱|日焼け止め/i],
  ['cleanser', /cleans|face ?wash|facial wash|micellar|nettoyant|démaquill|클렌|洗顔|クレンジング/i],
  ['toner_essence', /toner|tonique|\btonic\b|exfoliant|essence|facial mist|face mist|토너|에센스|化粧水/i],
  ['serum_oil_anhydrous', /face oil|facial oil|squalane|huile (visage|sèche)|페이스 ?오일|フェイスオイル/i],
  ['serum_water', /serum|sérum|ampoule|booster|concentrate|세럼|앰플|美容液/i],
  ['moisturizer', /moisturi|water ?gel|gel[- ]cream|cream|crème|creme|lotion|emulsion|\bbalm\b|hydratant|크림|クリーム|乳液/i],
];

const MAKEUP_FIRST = new Set<ProductCategory>(['eye_makeup', 'lip_makeup', 'blush_bronzer', 'foundation_concealer', 'setting_spray']);

const VOLATILE_SOLVENTS = new Set(['isohexadecane', 'isododecane', 'cyclomethicone', 'cyclopentasiloxane', 'cyclohexasiloxane', 'dimethicone 0.65 cst', 'disiloxane', 'trisiloxane', 'c9-12 alkane', 'c13-15 alkane']);

/**
 * Product type from the rest of the label (directions, claims), read with the
 * ingredient list. Only specific phrases: labels are full of generic words.
 */
export function guessCategoryFromLabelText(text: string): ProductCategory | undefined {
  const t = text.toLowerCase();
  if (/d[ée]maquill|desmaquill|maquillaje|make-?up remover|struccant|abschmink|removes? (waterproof |all |eye )*make-?up|démaquillant/.test(t)) return 'cleanser';
  if (!/\b(hair|cheveux|cabello|cabelo|capelli|haare?|curls?|boucles|rizos|ricci|scalp)\b/.test(t)) return undefined;
  if (/dry shampoo|shampooing sec/.test(t)) return 'dry_shampoo';
  if (/heat protect|thermal protect|protection thermique|protecci[oó]n t[ée]rmica|protettore termico|protetor t[ée]rmico|hitzeschutz|t[ée]rmico|thermo-?protect/.test(t)) return 'heat_protectant';
  if (/\bmousse\b|\bhair ?gel\b|\bgel\b|styl(e|ing)|scrunch|coiff|\bhold\b|define (your )?curls|tenue/.test(t)) return 'hair_styler';
  if (/leave[- ]in|sans rin[cç]age|without rinsing/.test(t)) return 'leave_in';
  return undefined;
}

export function guessCategoryFromName(name: string): ProductCategory | undefined {
  const makeup = NAME_RULES.find(([, re]) => re.test(name))?.[0];
  // "Curl & lift mascara", "lip oil" and "cheek heat blush" are makeup even with a hair-ish word.
  if (makeup && MAKEUP_FIRST.has(makeup)) return makeup;
  return guessHairCategoryFromName(name) ?? makeup;
}

/**
 * Skin care step from a product name ("Hydrating Facial Cleanser" -> cleanser).
 * Use after guessCategoryFromName: the ingredient guess can't tell a watery
 * cleanser from a water serum, but the name can.
 */
export function guessSkinCategoryFromName(name: string): ProductCategory | undefined {
  return SKIN_NAME_RULES.find(([, re]) => re.test(name))?.[0];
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
