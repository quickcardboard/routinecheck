import { useState } from 'react';
import { catalogById } from '../data/catalog';
import type { Product } from '../lib/engine/types';
import { HAIR_QUESTIONS, hairRecommendationToRoutine, recommendHairRoutine, type HairAnswers } from '../lib/recommend/hairQuiz';
import type { Slot } from '../lib/engine/types';
import {
  SKIN_QUESTIONS,
  recommendSkinRoutine,
  recommendationToRoutine,
  type SkinAnswers,
  type RecommendedStep,
} from '../lib/recommend/skinQuiz';
import type { RoutineStore } from '../lib/store';
import { realById, type RealProduct } from '../data/realProducts';
import type { AnalysisContext } from '../lib/engine/conflictEngine';
import { hairRanker, lineFor, personalizeRoutine, skinRanker, stepOptions, type Ranker, type StepOptions } from '../lib/recommend/options';
import { OptionList } from './OptionList';
import { BaseBadge } from './ui';
import { DropIcon, MoonIcon, SunIcon } from './icons';

type Kind = 'skin' | 'hair';
type Question = { q: string; options: readonly { value: unknown; label: string; emoji: string }[] };
type AnyAnswers = Record<string, unknown>;

const MULTI = new Set(['concerns', 'makeup']);
/** Most you can pick: 3 skin concerns keep the routine focused; makeup and hair have no limit. */
const maxMulti = (kind: Kind, key: string) => (kind === 'skin' && key === 'concerns' ? 3 : 6);

function Stepper({
  kind,
  questions,
  onDone,
}: {
  kind: Kind;
  questions: Record<string, Question>;
  onDone: (a: AnyAnswers) => void;
}) {
  const keys = Object.keys(questions);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<AnyAnswers>({ concerns: [] });
  const key = keys[i];
  const q = questions[key];
  const multi = MULTI.has(key);
  const selected = (answers[key] ?? []) as unknown[];

  const next = (a: AnyAnswers) => (i + 1 < keys.length ? setI(i + 1) : onDone(a));

  return (
    <div className="quiz">
      <div className="quiz-progress">
        {keys.map((k, n) => (
          <span key={k} className={n <= i ? 'on' : ''} />
        ))}
      </div>
      <p className="quiz-count">Question {i + 1} of {keys.length}</p>
      <h2 className="quiz-q">{q.q}</h2>
      <div className={`quiz-options ${q.options.length > 4 ? 'grid' : ''}`}>
        {q.options.map((o) => {
          const isOn = multi ? selected.includes(o.value) : answers[key] === o.value;
          return (
            <button
              key={String(o.value)}
              className={`quiz-option ${isOn ? 'on' : ''}`}
              onClick={() => {
                if (multi) {
                  const list = isOn ? selected.filter((v) => v !== o.value) : [...selected, o.value].slice(-maxMulti(kind, key));
                  setAnswers({ ...answers, [key]: list });
                } else {
                  const a = { ...answers, [key]: o.value };
                  setAnswers(a);
                  setTimeout(() => next(a), 180);
                }
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="row quiz-nav">
        {i > 0 && <button className="btn btn-ghost" onClick={() => setI(i - 1)}>← Back</button>}
        {multi && (
          <button className="btn btn-primary grow" onClick={() => next(answers)}>
            {selected.length ? 'Next →' : 'Skip →'}
          </button>
        )}
      </div>
    </div>
  );
}

/** The step's product, when it's one the user chose. */
const pickedIn = (picks: Record<string, string>, id: string) => (Object.values(picks).includes(id) ? id : undefined);

/** Options for a quiz step, checked against the rest of that routine. */
function optionsIn(ids: string[], productId: string, slot: Slot, ctx: AnalysisContext, ranker: Ranker): StepOptions {
  const i = ids.indexOf(productId);
  // Steps outside the everyday list (an alternate night, a weekly mask) are checked on their own.
  if (i < 0) return stepOptions([catalogById(productId)!], 0, slot, ctx, ranker);
  return stepOptions(ids.map((id) => catalogById(id)!), i, slot, ctx, ranker);
}

/**
 * The step's options, folded away until asked for. "Use" picks one: it shows
 * as your pick here and goes into your routine when you load it.
 */
function StepOptionsToggle({
  options,
  ranker,
  picked,
  onUse,
}: {
  options: StepOptions;
  ranker: Ranker;
  /** The option the user chose for this step, if they did. */
  picked?: string;
  onUse: (p: RealProduct) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!options.fit.length) return null;
  const mine = picked ? realById(picked) : undefined;
  return (
    <div className="rec-options">
      {mine && (
        <p className="rec-pick">
          Your pick: <strong>{mine.brand}</strong> {mine.name}
        </p>
      )}
      <button className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide options' : mine ? 'Change' : `Show ${options.fit.length} product option${options.fit.length > 1 ? 's' : ''}`}
      </button>
      {open && (
        <OptionList
          options={options}
          currentId={picked}
          whyFor={(p: RealProduct) => lineFor(ranker, p)}
          onUse={(p) => {
            onUse(p);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function StepList({
  steps,
  ids,
  slot,
  ctx,
  ranker,
  chosen,
  picks,
  onUse,
}: {
  steps: RecommendedStep[];
  ids: string[];
  slot: Slot;
  ctx: AnalysisContext;
  ranker: Ranker;
  /** Our default pick → the option chosen for this person. */
  chosen: Map<string, string>;
  picks: Record<string, string>;
  onUse: (p: RealProduct) => void;
}) {
  return (
    <ol className="rec-list">
      {steps.map((s, n) => {
        const id = chosen.get(s.productId) ?? s.productId;
        return (
          <li key={n} className="rec">
            <div className="rec-n">{n + 1}</div>
            <div>
              <div className="rec-label">{s.label}</div>
              <p className="rec-look">{s.lookFor}</p>
              {s.avoid && <p className="rec-avoid">Avoid: {s.avoid}</p>}
              {s.frequency && <p className="rec-freq">{s.frequency}</p>}
              <StepOptionsToggle options={optionsIn(ids, id, slot, ctx, ranker)} ranker={ranker} picked={pickedIn(picks, id)} onUse={onUse} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function QuizScreen({
  store,
  kind,
  setKind,
  goTo,
  onAbout,
}: {
  store: RoutineStore;
  kind: Kind;
  setKind: (k: Kind) => void;
  goTo: (slot: Slot) => void;
  onAbout: () => void;
}) {
  // Opens on your last results; Retake starts over.
  const [skin, setSkin] = useState<SkinAnswers | null>(store.skinProfile ?? null);
  const [hair, setHair] = useState<HairAnswers | null>(store.hairProfile ?? null);
  const [run, setRun] = useState(0);

  const skinRec = skin && recommendSkinRoutine(skin);
  const hairRec = hair && recommendHairRoutine(hair);
  // Each step's best option for these answers (and budget), still clash-free.
  const chosen = new Map<string, string>();
  const sRanker = skin ? skinRanker(skin) : undefined;
  const hRanker = hair ? hairRanker(hair) : undefined;
  const skinIds = (() => {
    if (!skinRec || !sRanker) return null;
    const r = recommendationToRoutine(skinRec);
    const am = personalizeRoutine(r.am, 'am', { skin: skin! }, sRanker, catalogById, chosen, store.picks);
    const pm = personalizeRoutine(r.pm, 'pm', { skin: skin!, am: am.map((id) => catalogById(id)!) }, sRanker, catalogById, chosen, store.picks);
    return { am, pm };
  })();
  const hairIds = hairRec && hRanker
    ? personalizeRoutine(hairRecommendationToRoutine(hairRec, (id) => catalogById(id)?.defaultStepOrder ?? 0), 'wash', { profile: hair! }, hRanker, catalogById, chosen, store.picks)
    : [];

  return (
    <div className="screen">
      <div className="slot-toggle" role="tablist">
        <button className={kind === 'skin' ? 'active' : ''} onClick={() => setKind('skin')}>Skin quiz</button>
        <button className={kind === 'hair' ? 'active' : ''} onClick={() => setKind('hair')}>Hair quiz</button>
      </div>

      {kind === 'skin' && !skinRec && (
        <Stepper key={`s${run}`} kind="skin" questions={SKIN_QUESTIONS as unknown as Record<string, Question>} onDone={(a) => {
          // The answers also tune the checks (and unlock the score) on the Skin & Makeup tab.
          const makeup = (a.makeup ?? []) as SkinAnswers['makeup'];
          const answers = { ...a, makeup, wearsMakeup: !!makeup?.length } as unknown as SkinAnswers;
          setSkin(answers);
          store.setSkinProfile(answers);
        }} />
      )}
      {kind === 'skin' && skinRec && (
        <div className="results-page">
          <div className="results-head">
            <h1 className="display">Your skin routine</h1>
            <button className="link-btn" onClick={() => { setSkin(null); setRun(run + 1); }}>Retake</button>
          </div>
          <p className="muted">Built for your answers and checked by our engine: no clashes, no pilling, correct order.</p>
          <LoadButton
            hasRoutine={store.hasOwnRoutine}
            onLoad={() => {
              store.setRoutine('am', skinIds!.am, true);
              store.setRoutine('pm', skinIds!.pm, true);
              goTo('am');
            }}
          />
          <h2 className="slot-h"><SunIcon /> Morning</h2>
          <StepList steps={skinRec.am} ids={skinIds!.am} slot="am" ctx={{ skin: skin! }} ranker={sRanker!} chosen={chosen} picks={store.picks} onUse={(p) => store.pick(p.id)} />
          <h2 className="slot-h"><MoonIcon /> Night</h2>
          <StepList steps={skinRec.pm} ids={skinIds!.pm} slot="pm" ctx={{ skin: skin!, am: skinIds!.am.map((id) => catalogById(id)!) }} ranker={sRanker!} chosen={chosen} picks={store.picks} onUse={(p) => store.pick(p.id)} />
          {skinRec.notes.length > 0 && (
            <ul className="notes">
              {skinRec.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
          <button className="btn btn-ghost block" onClick={() => { setSkin(null); setRun(run + 1); }}>Retake quiz</button>
        </div>
      )}

      {kind === 'hair' && !hairRec && (
        <Stepper key={`h${run}`} kind="hair" questions={HAIR_QUESTIONS as unknown as Record<string, Question>} onDone={(a) => {
          // The answers also tune the checks on the Hair tab.
          setHair(a as unknown as HairAnswers);
          store.setHairProfile(a as unknown as HairAnswers);
        }} />
      )}
      {kind === 'hair' && hairRec && (
        <div className="results-page">
          <div className="results-head">
            <h1 className="display">Your hair routine</h1>
            <button className="link-btn" onClick={() => { setHair(null); setRun(run + 1); }}>Retake</button>
          </div>
          <p className="muted">Built for your answers and checked by our engine: correct order, no build-up, no protein overload.</p>
          <LoadButton
            hasRoutine={store.hasOwnHairRoutine}
            what="wash-day routine"
            onLoad={() => {
              store.setRoutine('wash', hairIds, true);
              goTo('wash');
            }}
          />
          <div className="wash-pill"><DropIcon size={15} /> Wash: <strong>{hairRec.washFrequency}</strong></div>
          <ol className="rec-list">
            {hairRec.steps.map((s, n) => (
              <li key={n} className="rec">
                <div className="rec-n">{n + 1}</div>
                <div>
                  <div className="rec-label">{s.step}</div>
                  <p className="rec-look">{s.lookFor}</p>
                  {s.avoid && <p className="rec-avoid">Avoid: {s.avoid}</p>}
                  <p className="rec-freq">{s.frequency}{!s.everyWash && ' · not in your everyday list'}</p>
                  <StepOptionsToggle
                    options={optionsIn(hairIds, chosen.get(s.productId) ?? s.productId, 'wash', { profile: hair! }, hRanker!)}
                    ranker={hRanker!}
                    picked={pickedIn(store.picks, chosen.get(s.productId) ?? s.productId)}
                    onUse={(p) => store.pick(p.id)}
                  />
                </div>
              </li>
            ))}
          </ol>
          {hairRec.notes.length > 0 && (
            <ul className="notes">
              {hairRec.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
          <button className="btn btn-ghost block" onClick={() => { setHair(null); setRun(run + 1); }}>Retake quiz</button>
        </div>
      )}
      <p className="disclaimer">
        Not medical advice.{' '}
        <button className="link-btn inline" onClick={onAbout}>About and disclaimers</button>
      </p>
    </div>
  );
}

/** Loading the quiz routine replaces the user's own, so ask first if they have one. */
function LoadButton({ hasRoutine, onLoad, what = 'routine' }: { hasRoutine: boolean; onLoad: () => void; what?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button className="btn btn-primary block" onClick={() => (hasRoutine ? setAsking(true) : onLoad())}>
        Load into my {what === 'routine' ? 'routine' : 'hair routine'}
      </button>
    );
  }
  return (
    <div className="confirm-box" role="alertdialog" aria-label="Replace your routine?">
      <strong>Replace your current routine?</strong>
      <span>
        {what === 'routine' ? 'Your morning and night lists' : 'Your wash-day list'} will be swapped for this one. Products you added stay saved in Search.
      </span>
      <div className="row">
        <button className="btn btn-ghost grow" onClick={() => setAsking(false)}>Keep mine</button>
        <button className="btn btn-primary grow" onClick={onLoad}>Replace</button>
      </div>
    </div>
  );
}
