import { optionsFor, realById, type RealProduct } from '../../data/realProducts';
import { analyzeRoutine, type AnalysisContext } from '../engine/conflictEngine';
import type { HairProfile } from '../engine/hair';
import type { Product, Slot } from '../engine/types';
import type { Budget } from './budget';
import type { SkinAnswers } from './skinQuiz';
import { lineFrom, reasonsForHair, reasonsForSkin, scoreFor, type Reasons } from './whyForYou';

/** How many options a step shows. */
export const MAX_OPTIONS = 5;

export interface StepOptions {
  /** Options that keep the routine clean, best for this person first. */
  fit: RealProduct[];
  /** How many other options we hold back because they'd clash with the rest of this routine. */
  hidden: number;
}

/** Ranks a step's options for one person (from their quiz answers). */
export interface Ranker {
  reasons: (p: Product) => Reasons;
  budget?: Budget;
}

export const skinRanker = (a: SkinAnswers): Ranker => ({ reasons: (p) => reasonsForSkin(p, a), budget: a.budget });
export const hairRanker = (h: HairProfile): Ranker => ({ reasons: (p) => reasonsForHair(p, h), budget: h.budget });
/** The line under a product for this person, if there's one. */
export const lineFor = (ranker: Ranker | undefined, p: Product) => (ranker ? lineFrom(ranker.reasons(p)) : undefined);

function rank(ps: RealProduct[], ranker?: Ranker): RealProduct[] {
  if (!ranker) return ps;
  const score = new Map(ps.map((p) => [p.id, scoreFor(ranker.reasons(p), p.tier, ranker.budget)]));
  // Stable sort: ties keep our own order (our pick first).
  return [...ps].sort((a, b) => score.get(b.id)! - score.get(a.id)!);
}

/**
 * The options for the step at `index` of a routine, keeping only those that
 * add no issue the routine doesn't already have (a silicone sunscreen can be
 * a fine pick on its own and still pill under a water-based tint), ranked for
 * this person when there's a ranker.
 */
export function stepOptions(routine: Product[], index: number, slot: Slot, ctx: AnalysisContext, ranker?: Ranker): StepOptions {
  const all = optionsFor(routine[index].id);
  if (!all.length) return { fit: [], hidden: 0 };
  // Usage tips (info) aren't problems, so they never count against an option.
  const titles = (ps: Product[]) => new Set(analyzeRoutine(ps, slot, undefined, ctx).conflicts.filter((c) => !c.info).map((c) => c.title));
  const others = routine.filter((_, k) => k !== index);
  // Issues the rest of the routine has anyway don't count against an option.
  const baseline = titles(routine);
  const ok = all.filter((o) => {
    if (o.id === routine[index].id) return true;
    for (const t of titles([...others.slice(0, index), o, ...others.slice(index)])) if (!baseline.has(t)) return false;
    return true;
  });
  return { fit: rank(ok, ranker).slice(0, MAX_OPTIONS), hidden: all.length - ok.length };
}

/**
 * The quiz routine with each step's best option for this person in place of
 * our default pick, one step at a time, each checked against the steps
 * already chosen, so the result stays as clean as the original.
 * `chosen` carries choices between routines: the same cleanser morning and night.
 * `picks` are the options the user chose themselves (step → product): they win
 * whenever they still fit the routine.
 */
export function personalizeRoutine(
  ids: string[],
  slot: Slot,
  ctx: AnalysisContext,
  ranker: Ranker,
  catalog: (id: string) => Product | undefined,
  chosen = new Map<string, string>(),
  picks: Record<string, string> = {},
): string[] {
  const routine = ids.map((id) => catalog(id)!);
  routine.forEach((p, i) => {
    const { fit } = stepOptions(routine, i, slot, ctx, ranker);
    if (!fit.length) return;
    const again = chosen.get(p.id);
    const step = realById(p.id)?.replaces;
    const mine = step ? picks[step] : undefined;
    const best = fit.find((o) => o.id === mine) ?? fit.find((o) => o.id === again) ?? fit[0];
    chosen.set(p.id, best.id);
    routine[i] = best;
  });
  return routine.map((p) => p.id);
}
