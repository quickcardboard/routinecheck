import { describe, expect, it } from 'vitest';
import { realFor } from '../../../data/realProducts';
import { analyzeRoutine } from '../../engine/conflictEngine';
import { catalogById as seedById } from '../../../data/catalog';
import {
  recommendSkinRoutine,
  recommendationToRoutine,
  type SkinAnswers,
  type SkinConcern,
  type SkinType,
  type Experience,
  type MakeupItem,
} from '../skinQuiz';
import { recommendHairRoutine, type CurlPattern, type Scalp, type Thickness, type HairConcern } from '../hairQuiz';

const SKIN: SkinType[] = ['oily', 'dry', 'combination', 'normal'];
const CONCERNS: SkinConcern[] = ['acne', 'dark_spots', 'aging', 'redness', 'texture', 'pores', 'dullness', 'dehydrated'];
const EXP: Experience[] = ['beginner', 'some', 'experienced'];
const MAKEUP_SETS: MakeupItem[][] = [[], ['base'], ['concealer'], ['powder', 'blush'], ['concealer', 'blush', 'setting'], ['base', 'concealer', 'powder', 'blush', 'setting']];

/** All concern combinations of size 0–3 (the quiz allows up to 3). */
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

describe('skin questionnaire', () => {
  it('never recommends a routine that our own engine flags (exhaustive)', () => {
    let checked = 0;
    for (const skinType of SKIN)
      for (const sensitive of [true, false])
        for (const concerns of concernSets())
          for (const experience of EXP)
            for (const makeup of MAKEUP_SETS)
              for (const minimal of [true, false])
              for (const pregnant of [true, false]) {
                const answers: SkinAnswers = { skinType, sensitive, concerns, experience, wearsMakeup: makeup.length > 0, makeup, minimal, pregnant };
                const { am, pm } = recommendationToRoutine(recommendSkinRoutine(answers));
                const amProducts = am.map((id) => seedById(id)!);
                for (const [slot, ids] of [['am', am], ['pm', pm]] as const) {
                  const r = analyzeRoutine(ids.map((id) => seedById(id)!), slot, undefined, { skin: answers, am: amProducts });
                  const issues = r.conflicts.filter((c) => !c.info);
                  if (issues.length) {
                    throw new Error(`${JSON.stringify(answers)} ${slot}: ${issues.map((c) => c.title).join(', ')}`);
                  }
                  checked++;
                }
              }
    expect(checked).toBeGreaterThan(20000);
  });

  it('never recommends a retinoid or leave-on BHA when pregnant', () => {
    for (const concerns of concernSets()) {
      const rec = recommendSkinRoutine({ skinType: 'combination', sensitive: false, concerns, experience: 'experienced', wearsMakeup: false, minimal: false, pregnant: true });
      const ids = [...rec.am, ...rec.pm].map((s) => s.productId);
      expect(ids).not.toContain(realFor('retinol-serum'));
      expect(ids).not.toContain(realFor('bha-liquid'));
    }
  });

  it('always ends the AM skincare with sunscreen', () => {
    const rec = recommendSkinRoutine({ skinType: 'oily', sensitive: false, concerns: ['acne'], experience: 'some', wearsMakeup: false, minimal: true });
    expect(rec.am.at(-1)!.category).toBe('sunscreen');
  });

  it('puts retinoids only at night and splits acids onto alternate nights', () => {
    const rec = recommendSkinRoutine({ skinType: 'combination', sensitive: false, concerns: ['aging', 'acne'], experience: 'some', wearsMakeup: false, minimal: false });
    expect(rec.am.some((s) => s.productId === realFor('retinol-serum'))).toBe(false);
    expect(rec.pm.some((s) => s.productId === realFor('retinol-serum'))).toBe(true);
    expect(rec.pm.some((s) => s.label.includes('alternate'))).toBe(true);
    expect(recommendationToRoutine(rec).pm).not.toContain(realFor('bha-liquid'));
  });

  it('matches the makeup base to the sunscreen base', () => {
    // Oily skin + makeup gets a silicone sunscreen, so silicone makeup on top.
    const oily = recommendSkinRoutine({ skinType: 'oily', sensitive: false, concerns: [], experience: 'beginner', wearsMakeup: true, minimal: false });
    expect(oily.am.map((s) => s.productId)).toContain(realFor('silicone-foundation'));
    // Sensitive skin gets a mineral sunscreen (water-based), so a water-based tint.
    const sensitive = recommendSkinRoutine({ skinType: 'normal', sensitive: true, concerns: [], experience: 'beginner', wearsMakeup: true, minimal: false });
    expect(sensitive.am.map((s) => s.productId)).toContain(realFor('water-foundation'));
  });

  it('recommends a real product for every step', () => {
    for (const skinType of SKIN) {
      const rec = recommendSkinRoutine({ skinType, sensitive: false, concerns: ['acne', 'aging'], experience: 'some', wearsMakeup: true, minimal: false });
      for (const s of [...rec.am, ...rec.pm]) expect(s.productId).toMatch(/^r-/);
    }
  });
});

describe('hair questionnaire', () => {
  const patterns: CurlPattern[] = ['straight', 'wavy', 'curly', 'coily'];
  const thick: Thickness[] = ['fine', 'medium', 'thick'];
  const scalps: Scalp[] = ['oily', 'normal', 'dry', 'flaky'];
  const concerns: HairConcern[][] = [[], ['frizz'], ['damage', 'color'], ['heat', 'volume'], ['thinning']];

  it('always returns shampoo + conditioner for every combination', () => {
    for (const pattern of patterns)
      for (const thickness of thick)
        for (const scalp of scalps)
          for (const c of concerns) {
            const r = recommendHairRoutine({ pattern, thickness, scalp, concerns: c });
            expect(r.steps.some((s) => s.step.includes('hampoo'))).toBe(true);
            expect(r.steps.some((s) => s.step === 'Conditioner')).toBe(true);
          }
  });

  it('recommends anti-dandruff actives for a flaky scalp', () => {
    const r = recommendHairRoutine({ pattern: 'straight', thickness: 'medium', scalp: 'flaky', concerns: [] });
    expect(r.steps[0].lookFor).toMatch(/pyrithione|ketoconazole/i);
  });

  it('refers thinning to a dermatologist', () => {
    const r = recommendHairRoutine({ pattern: 'wavy', thickness: 'fine', scalp: 'normal', concerns: ['thinning'] });
    expect(r.notes.join(' ')).toMatch(/dermatologist/);
  });

  it('coily hair gets a weekly wash and LOC styling', () => {
    const r = recommendHairRoutine({ pattern: 'coily', thickness: 'thick', scalp: 'dry', concerns: [] });
    expect(r.washFrequency).toMatch(/week/);
    expect(r.steps.some((s) => s.step.includes('LOC'))).toBe(true);
  });
});
