import { optionsFor, type RealProduct } from '../../data/realProducts';
import { analyzeRoutine, type AnalysisContext } from '../engine/conflictEngine';
import type { Product, Slot } from '../engine/types';
import { hasFragrance } from './whyForYou';

/** How many options a step shows. */
export const MAX_OPTIONS = 5;

export interface StepOptions {
  /** Options that keep the routine clean, best first (our pick first when it fits). */
  fit: RealProduct[];
  /** How many other options we hold back because they'd clash with the rest of this routine. */
  hidden: number;
}

/**
 * The options for the step at `index` of a routine, ranked, keeping only those
 * that add no issue the routine doesn't already have. A silicone sunscreen can
 * be a fine pick on its own and still pill under a water-based tint.
 */
export function stepOptions(routine: Product[], index: number, slot: Slot, ctx: AnalysisContext): StepOptions {
  // Sensitive skin: fragrance-free options first (otherwise our order stands).
  const rank = (ps: RealProduct[]) =>
    ctx.skin?.sensitive ? [...ps.filter((p) => !hasFragrance(p)), ...ps.filter((p) => hasFragrance(p))] : ps;
  const all = optionsFor(routine[index].id);
  if (!all.length) return { fit: [], hidden: 0 };
  const titles = (ps: Product[]) => new Set(analyzeRoutine(ps, slot, undefined, ctx).conflicts.map((c) => c.title));
  const others = routine.filter((_, k) => k !== index);
  // Issues the rest of the routine has anyway don't count against an option.
  const baseline = titles(routine.map((p, k) => (k === index ? all[0] : p)));
  const ok = all.filter((o) => {
    if (o.id === routine[index].id) return true;
    for (const t of titles([...others.slice(0, index), o, ...others.slice(index)])) if (!baseline.has(t)) return false;
    return true;
  });
  return { fit: rank(ok).slice(0, MAX_OPTIONS), hidden: all.length - ok.length };
}
