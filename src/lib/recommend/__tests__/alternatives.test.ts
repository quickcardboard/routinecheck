import { describe, expect, it } from 'vitest';
import { optionsFor, REAL_PRODUCTS } from '../../../data/realProducts';
import { catalogById } from '../../../data/catalog';
import { analyzeRoutine, type AnalysisContext } from '../../engine/conflictEngine';
import { hairRanker, personalizeRoutine, skinRanker, stepOptions } from '../options';
import { BRAND_TIER } from '../../../data/realProducts';
import type { Budget } from '../budget';
import { hasFragrance } from '../whyForYou';
import type { Slot } from '../../engine/types';
import type { HairProfile } from '../../engine/hair';
import { recommendSkinRoutine, recommendationToRoutine, type SkinAnswers, type SkinConcern, type SkinType, type Experience, type MakeupItem } from '../skinQuiz';
import { recommendHairRoutine, type CurlPattern, type Scalp, type Thickness, type HairConcern } from '../hairQuiz';

/**
 * Every option we offer for a step must work wherever our pick for that step
 * is recommended: swap it in (alone, and with an option for another step)
 * and the routine must still come back clean.
 */
interface Case { ids: string[]; slot: Slot; ctx: AnalysisContext }

const SKIN: SkinType[] = ['oily', 'dry', 'combination', 'normal'];
const CONCERNS: SkinConcern[] = ['acne', 'dark_spots', 'aging', 'redness', 'texture', 'pores', 'dullness', 'dehydrated'];
const EXP: Experience[] = ['beginner', 'some', 'experienced'];
const MAKEUP_SETS: MakeupItem[][] = [[], ['base'], ['concealer'], ['powder', 'blush'], ['concealer', 'blush', 'setting'], ['base', 'concealer', 'powder', 'blush', 'setting']];

function concernSets(): SkinConcern[][] {
  const out: SkinConcern[][] = [[]];
  for (let i = 0; i < CONCERNS.length; i++) {
    out.push([CONCERNS[i]]);
    for (let j = i + 1; j < CONCERNS.length; j++) {
      out.push([CONCERNS[i], CONCERNS[j]]);
      for (let k = j + 1; k < CONCERNS.length; k++) out.push([CONCERNS[i], CONCERNS[j], CONCERNS[k]]);
    }
  }
  return out;
}

function skinCases(): Case[] {
  const seen = new Map<string, Case>();
  for (const skinType of SKIN)
    for (const sensitive of [true, false])
      for (const concerns of concernSets())
        for (const experience of EXP)
          for (const makeup of MAKEUP_SETS)
            for (const minimal of [true, false])
              for (const pregnant of [true, false]) {
                const answers: SkinAnswers = { skinType, sensitive, concerns, experience, wearsMakeup: makeup.length > 0, makeup, minimal, pregnant };
                const { am, pm } = recommendationToRoutine(recommendSkinRoutine(answers));
                const amProducts = am.map((id) => catalogById(id)!);
                for (const [slot, ids] of [['am', am], ['pm', pm]] as const) {
                  // Answers only change the result through these: keep one case per combination.
                  const key = `${slot}|${ids.join(',')}|${skinType}|${sensitive}|${pregnant}|${am.join(',')}`;
                  if (!seen.has(key)) seen.set(key, { ids, slot, ctx: { skin: answers, am: amProducts } });
                }
              }
  return [...seen.values()];
}

function hairCases(): Case[] {
  const seen = new Map<string, Case>();
  const CURLS: CurlPattern[] = ['straight', 'wavy', 'curly', 'coily'];
  const THICK: Thickness[] = ['fine', 'medium', 'thick'];
  const SCALP: Scalp[] = ['oily', 'normal', 'dry', 'flaky'];
  const HC: HairConcern[] = ['frizz', 'damage', 'color', 'volume', 'thinning', 'heat'];
  const sets: HairConcern[][] = [[]];
  for (let i = 0; i < HC.length; i++) {
    sets.push([HC[i]]);
    for (let j = i + 1; j < HC.length; j++) sets.push([HC[i], HC[j]]);
  }
  for (const pattern of CURLS)
    for (const thickness of THICK)
      for (const scalp of SCALP)
        for (const concerns of sets)
          for (const length of ['short', 'medium', 'long'] as const) {
            const profile: HairProfile = { pattern, thickness, scalp, concerns, length };
            const ids = recommendHairRoutine(profile).steps.map((s) => s.productId);
            const key = `${ids.join(',')}|${JSON.stringify(profile)}`;
            if (!seen.has(key)) seen.set(key, { ids, slot: 'wash', ctx: { profile } });
          }
  return [...seen.values()];
}

/** Steps where fewer than 2 options fit the rest of the quiz routine. */
function thinSteps(cases: Case[]): string[] {
  const thin = new Set<string>();
  for (const c of cases) {
    const base = c.ids.map((id) => catalogById(id)!);
    base.forEach((pick, i) => {
      if (!optionsFor(pick.id).length) return;
      const o = stepOptions(base, i, c.slot, c.ctx);
      if (!o.fit.some((p) => p.id === pick.id) || o.fit.length < 2) thin.add(`${pick.id}: ${o.fit.length} in ${c.ids.join(' ')}`);
    });
  }
  return [...thin];
}

describe('other options for each recommended step', () => {
  it('every step has at least 3 options', () => {
    const steps = new Set(REAL_PRODUCTS.map((p) => p.replaces));
    for (const s of steps) expect(REAL_PRODUCTS.filter((p) => p.replaces === s).length, s).toBeGreaterThanOrEqual(3);
  });

  it('options are the same kind of product as our pick', () => {
    for (const p of REAL_PRODUCTS) expect(p.category, p.id).toBe(optionsFor(p.id)[0].category);
  });

  it('every skin quiz step offers our pick plus at least one more that fits', () => {
    expect(thinSteps(skinCases())).toEqual([]);
  });

  it('every hair quiz step offers our pick plus at least one more that fits', () => {
    expect(thinSteps(hairCases())).toEqual([]);
  });

  it('options that clash with the rest of a routine are left out', () => {
    // A silicone mineral sunscreen pills under a water-based tint.
    const ids = ['r-cream-cleanser', 'r-barrier-cream', 'r-mineral-spf', 'r-water-foundation'];
    const o = stepOptions(ids.map((id) => catalogById(id)!), 2, 'am', {});
    expect(o.hidden).toBeGreaterThan(0);
    for (const p of o.fit) expect(analyzeRoutine(ids.map((id, k) => (k === 2 ? p : catalogById(id)!)), 'am').conflicts.filter((x) => !x.info)).toEqual([]);
  });

  it('every brand we recommend has a price level', () => {
    for (const p of REAL_PRODUCTS) expect(BRAND_TIER[p.brand], p.brand).toBeDefined();
  });

  it('ranking for every answer and budget never adds an issue to a quiz routine', () => {
    const BUDGETS: Budget[] = ['value', 'mid', 'splurge'];
    const bad: string[] = [];
    for (const c of skinCases())
      for (const budget of BUDGETS) {
        const skin = { ...c.ctx.skin!, budget };
        const ids = personalizeRoutine(c.ids, c.slot, { ...c.ctx, skin }, skinRanker(skin), catalogById);
        const before = new Set(analyzeRoutine(c.ids.map((id) => catalogById(id)!), c.slot, undefined, { ...c.ctx, skin }).conflicts.filter((x) => !x.info).map((x) => x.title));
        const r = { conflicts: analyzeRoutine(ids.map((id) => catalogById(id)!), c.slot, undefined, { ...c.ctx, skin }).conflicts.filter((x) => !x.info && !before.has(x.title)) };
        if (r.conflicts.length) bad.push(`${budget} ${ids.join(' ')}: ${r.conflicts.map((x) => x.title).join(', ')}`);
      }
    for (const c of hairCases())
      for (const budget of BUDGETS) {
        const profile = { ...c.ctx.profile!, budget };
        const ids = personalizeRoutine(c.ids, c.slot, { profile }, hairRanker(profile), catalogById);
        // Only issues the ranking adds (some quiz routines carry a known trade-off, like a monthly clarifying wash).
        const before = new Set(analyzeRoutine(c.ids.map((id) => catalogById(id)!), c.slot, undefined, { profile }).conflicts.map((x) => x.title));
        const r = { conflicts: analyzeRoutine(ids.map((id) => catalogById(id)!), c.slot, undefined, { profile }).conflicts.filter((x) => !before.has(x.title)) };
        if (r.conflicts.length) bad.push(`${budget} ${ids.join(' ')}: ${r.conflicts.map((x) => x.title).join(', ')}`);
      }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  });

  it('budget moves the price level of the top option', () => {
    const base: SkinAnswers = { skinType: 'normal', sensitive: false, concerns: [], experience: 'some', wearsMakeup: true, makeup: ['powder'], minimal: false };
    const powder = (budget: Budget) => stepOptions([catalogById('r-loose-powder')!], 0, 'am', {}, skinRanker({ ...base, budget })).fit[0];
    expect(powder('value').tier).toBe(1);
    expect(powder('splurge').tier).toBe(3);
  });

  it('sensitive skin: fragrance-free options come before ones with fragrance', () => {
    const a: SkinAnswers = { skinType: 'dry', sensitive: true, concerns: [], experience: 'some', wearsMakeup: true, minimal: false };
    for (const id of ['r-hydrating-mist', 'r-water-concealer', 'r-cleansing-oil']) {
      const fit = stepOptions([catalogById(id)!], 0, 'am', {}, skinRanker(a)).fit;
      const firstScented = fit.findIndex(hasFragrance);
      if (firstScented >= 0) expect(fit.slice(firstScented).every(hasFragrance), id).toBe(true);
    }
  });
});

describe('options the user chose', () => {
  const skin: SkinAnswers = { skinType: 'dry', concerns: [], experience: 'beginner', sensitive: false, pregnant: false, makeup: ['base', 'concealer', 'powder'], budget: 'mid', wearsMakeup: true, minimal: false };
  const am = recommendationToRoutine(recommendSkinRoutine(skin)).am;
  const ranker = skinRanker(skin);
  const auto = personalizeRoutine(am, 'am', { skin }, ranker, catalogById);

  it('are used wherever they still fit the routine', () => {
    let tried = 0;
    auto.forEach((id, i) => {
      const fit = stepOptions(auto.map((x) => catalogById(x)!), i, 'am', { skin }, ranker).fit;
      const other = fit.find((o) => o.id !== id);
      if (!other) return;
      tried++;
      const ids = personalizeRoutine(am, 'am', { skin }, ranker, catalogById, new Map(), { [other.replaces]: other.id });
      expect(ids[i]).toBe(other.id);
    });
    expect(tried).toBeGreaterThan(2);
  });

  it('are ignored for a step they don’t belong to or that is gone', () => {
    expect(personalizeRoutine(am, 'am', { skin }, ranker, catalogById, new Map(), { 'no-such-step': 'r-nothing' })).toEqual(auto);
  });
});
