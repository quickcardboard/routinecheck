import { useEffect, Fragment, useMemo, useState } from 'react';
import { PRESETS } from '../data/presets';
import { analyzeRoutine, SEVERITY_RANK } from '../lib/engine/conflictEngine';
import {
  areaOfSlot,
  CATEGORY_LABEL,
  HAIR_SLOTS,
  SKIN_SLOTS,
  SLOT_LABEL,
  type Area,
  type ConflictResult,
  type Product,
  type Slot,
} from '../lib/engine/types';
import type { AddResult, RoutineStore } from '../lib/store';
import { HAIR_QUESTIONS, recommendHairRoutine } from '../lib/recommend/hairQuiz';
import { recommendSkinRoutine, SKIN_QUESTIONS } from '../lib/recommend/skinQuiz';
import { catalogById } from '../data/catalog';
import { optionsFor, realById, stepLabel, STORE_LABEL, type RealProduct } from '../data/realProducts';
import { hairRanker, lineFor, skinRanker, stepOptions } from '../lib/recommend/options';
import { OptionList } from './OptionList';
import { AddSheet } from './AddSheet';
import { ConflictSheet } from './ConflictSheet';
import { ExportButton } from './ExportCard';
import { BaseBadge, ScoreRing, SEVERITY_STYLE, verdict } from './ui';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, DropIcon, MoonIcon, PlusIcon, SparkleIcon, SunIcon } from './icons';

const SLOT_ICON: Record<Slot, (p: { size?: number }) => JSX.Element> = { am: SunIcon, pm: MoonIcon, wash: DropIcon, refresh: SparkleIcon };
interface Notice {
  slot: Slot;
  text: string;
  /** For two of a kind: the entry the Remove button takes out. */
  removeKey?: string;
  removeName?: string;
}

/** "sunscreen", "concealer", "toner / essence" → for "two sunscreens". */
const kindLabel = (p: Product) =>
  (/conceal/i.test(p.name) && p.category === 'foundation_concealer' ? 'concealer' : CATEGORY_LABEL[p.category]).toLowerCase();

const SLOT_SHORT: Record<Slot, string> = { am: 'AM', pm: 'PM', wash: 'Wash day', refresh: 'In-between' };

export function RoutineScreen({
  store,
  area,
  slot,
  setSlot,
  onAddedElsewhere,
  onTakeQuiz,
}: {
  store: RoutineStore;
  area: Area;
  slot: Slot;
  setSlot: (s: Slot) => void;
  /** A product was detected as the other kind (hair vs skin) and went to that tab. */
  onAddedElsewhere: (slot: Slot) => void;
  onTakeQuiz: (kind: Area) => void;
}) {
  const [adding, setAdding] = useState(false);
  const slots = area === 'hair' ? HAIR_SLOTS : SKIN_SLOTS;
  const presets = PRESETS.filter((p) => areaOfSlot(p.slot) === area);
  const inDemo = !!store.demo && store.demo.slot === slot;
  const [openConflict, setOpenConflict] = useState<ConflictResult | null>(null);
  /** The card whose product options are open. */
  const [openOptions, setOpenOptions] = useState<string | null>(null);
  /** What the last add did: replaced a quiz step, or doubled up a kind of product. */
  const [notice, setNotice] = useState<Notice | null>(null);
  // A plain "took the place of" note goes away by itself; a question waits for an answer.
  useEffect(() => {
    if (!notice || notice.removeKey) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  const tellAdded = (res: AddResult, p: Product) => {
    if (res.replaced) setNotice({ slot: res.slot, text: `${p.brand} ${p.name} took the place of the ${res.replaced}.` });
    else if (res.duplicateOf) {
      const old = store.allProducts.find((x) => x.id === res.duplicateOf!.productId);
      setNotice({
        slot: res.slot,
        text: `Your ${SLOT_LABEL[res.slot].toLowerCase()} routine now has two ${kindLabel(p)}s: ${old ? `${old.brand} ${old.name}` : 'one already'} and ${p.brand} ${p.name}.`,
        removeKey: res.duplicateOf.key,
        removeName: old ? `the ${old.brand}` : 'the first one',
      });
    } else setNotice(null);
  };

  const items = store.resolve(slot);
  const allHair = area === 'hair' ? HAIR_SLOTS.flatMap((s) => store.resolve(s).map((i) => i.product)) : undefined;
  const am = slot === 'pm' ? store.resolve('am').map((i) => i.product) : undefined;
  const analysis = useMemo(
    () =>
      analyzeRoutine(items.map((i) => i.product), slot, items.map((i) => i.entry.key), {
        profile: store.hairProfile,
        allHair,
        skin: store.skinProfile,
        am,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, slot, store.hairProfile, store.skinProfile, allHair?.length, am?.map((p) => p.id).join()],
  );
  /** What the quiz recommended, so missing-step suggestions fit this person. */
  const preferred = useMemo(() => {
    if (area === 'hair') return store.hairProfile ? recommendHairRoutine(store.hairProfile).steps.map((s) => s.productId) : [];
    if (!store.skinProfile) return [];
    const r = recommendSkinRoutine(store.skinProfile);
    return [...(slot === 'pm' ? r.pm : r.am), ...r.am, ...r.pm].map((s) => s.productId);
  }, [area, slot, store.hairProfile, store.skinProfile]);
  const ctx = { profile: store.hairProfile, allHair, skin: store.skinProfile, am };
  const ranker =
    area === 'hair' ? store.hairProfile && hairRanker(store.hairProfile) : store.skinProfile && skinRanker(store.skinProfile);
  const whyFor = (p: RealProduct) => lineFor(ranker, p);
  /** The score is personal: it only shows once the quiz is done (examples always show one). */
  const showScore = inDemo || !!(area === 'hair' ? store.hairProfile : store.skinProfile);

  // Usage tips are listed under "Good to know"; they don't mark cards or count as issues.
  const issues = analysis.conflicts.filter((c) => !c.info);
  const tips = analysis.conflicts.filter((c) => c.info);

  /** Worst conflict between two adjacent cards (either direction). */
  const between = (a: string, b: string) =>
    issues
      .filter((c) => (c.productAId === a && c.productBId === b) || (c.productAId === b && c.productBId === a))
      .sort((x, y) => SEVERITY_RANK[y.severity] - SEVERITY_RANK[x.severity])[0];

  /** Worst conflict touching a card (for its colored edge). */
  const worstFor = (key: string) =>
    issues
      .filter((c) => c.productAId === key || c.productBId === key)
      .sort((x, y) => SEVERITY_RANK[y.severity] - SEVERITY_RANK[x.severity])[0];


  const hasOrderIssue = analysis.conflicts.some((c) => c.severity === 'order_error' || c.shortBadge === 'SPF DILUTION');

  return (
    <div className="screen">
      <div className="slot-toggle" role="tablist">
        {slots.map((s) => {
          const Icon = SLOT_ICON[s];
          return (
            <button key={s} role="tab" aria-selected={slot === s} className={slot === s ? 'active' : ''} onClick={() => setSlot(s)}>
              <Icon size={17} /> {SLOT_SHORT[s]} <span className="count">{store.resolve(s).length}</span>
            </button>
          );
        })}
      </div>

      <div className="presets" aria-label="Example routines">
        <span className="presets-label">Examples</span>
        {presets.map((p) => (
          <button
            key={p.id}
            className={`pill ${store.demo?.presetId === p.id ? 'on' : ''}`}
            onClick={() => {
              store.startDemo(p.id, p.slot, p.productIds);
              setSlot(p.slot);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {inDemo && (
        <div className="demo-banner" role="status">
          <div>
            <strong>Example: {PRESETS.find((p) => p.id === store.demo!.presetId)?.label}</strong>
            <span>Try fixing it. Your own routine is saved and unchanged.</span>
          </div>
          <button className="btn btn-primary" onClick={store.exitDemo}>
            Back to my routine
          </button>
        </div>
      )}

      {!inDemo && <ProfileCard store={store} area={area} onTakeQuiz={() => onTakeQuiz(area)} />}

      {items.length > 0 && showScore && (
        <div className="score-row">
          <ScoreRing score={analysis.compatibilityScore} />
          <div className="score-text">
            <strong>{verdict(analysis.compatibilityScore)}</strong>
            <span>
              {issues.length === 0
                ? area === 'hair'
                  ? 'No order, build-up or protein issues found.'
                  : 'No clashes, pilling or order issues found.'
                : `${issues.length} issue${issues.length > 1 ? 's' : ''} found`}
            </span>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="actions">
          {hasOrderIssue && (
            <button className="btn btn-primary" onClick={() => store.autoFix(slot)}>
              Auto-fix order
            </button>
          )}
          {showScore && <ExportButton store={store} area={area} />}
          <button className="btn btn-ghost" onClick={() => store.clear(slot)}>
            Clear
          </button>
        </div>
      )}

      <ol className="stack">
        {items.map(({ entry, product }, idx) => {
          const next = items[idx + 1];
          const link = next ? between(entry.key, next.entry.key) : undefined;
          const worst = worstFor(entry.key);
          const prev = items[idx - 1];
          // Only show a badge on the card when its worst issue isn't already on an adjacent connector.
          const shownOnConnector =
            !!worst &&
            [prev && between(prev.entry.key, entry.key), link].some((c) => c && c.id === worst.id);
          return (
            <Fragment key={entry.key}>
              <li className={`card ${entry.suggested ? 'suggested' : ''}`} style={worst ? { borderLeftColor: SEVERITY_STYLE[worst.severity].color } : undefined}>
                <div className="card-step">{idx + 1}</div>
                <div className="card-body">
                  <div className="card-top">
                    <span className="cat">{CATEGORY_LABEL[product.category]}</span>
                    <BaseBadge base={product.baseType} />
                  </div>
                  {entry.suggested ? (
                    <>
                      <div className="card-name">{stepLabel(product.id) ?? CATEGORY_LABEL[product.category]}</div>
                      <div className="card-brand">Suggested by your quiz</div>
                    </>
                  ) : (
                    <>
                      <div className="card-name">{product.name}</div>
                      <div className="card-brand">
                        {product.brand}
                        {product.shopUrl && (
                          <a className="shop-link" href={product.shopUrl} target="_blank" rel="noopener noreferrer sponsored">
                            {realById(product.id) ? STORE_LABEL[realById(product.id)!.store] : 'Shop'}
                          </a>
                        )}
                      </div>
                    </>
                  )}
                  {optionsFor(product.id).length > 0 && (
                    <button
                      className={entry.suggested ? 'btn btn-primary opt-open' : 'link-btn opt-open'}
                      aria-expanded={openOptions === entry.key}
                      onClick={() => setOpenOptions(openOptions === entry.key ? null : entry.key)}
                    >
                      {openOptions === entry.key ? 'Hide options' : entry.suggested ? 'Choose a product' : 'Other options'}
                    </button>
                  )}
                  {openOptions === entry.key && (
                    <OptionList
                      options={stepOptions(items.map((i) => i.product), idx, slot, ctx, ranker)}
                      currentId={entry.suggested ? undefined : product.id}
                      whyFor={whyFor}
                      onUse={(p) => {
                        store.choose(slot, entry.key, p.id);
                        setOpenOptions(null);
                      }}
                    />
                  )}
                  {product.rawIngredients.length === 0 && <div className="card-note">No ingredient list: clashes not checked</div>}
                  {worst && !shownOnConnector && (
                    <button className="mini-badge" style={{ background: SEVERITY_STYLE[worst.severity].color }} onClick={() => setOpenConflict(worst)}>
                      {worst.shortBadge}
                    </button>
                  )}
                </div>
                <div className="card-ctrl">
                  <button aria-label="Move up" disabled={idx === 0} onClick={() => store.move(slot, entry.key, -1)}><ChevronUpIcon size={16} /></button>
                  <button aria-label="Move down" disabled={!next} onClick={() => store.move(slot, entry.key, 1)}><ChevronDownIcon size={16} /></button>
                  <button aria-label="Remove" onClick={() => store.remove(slot, entry.key)}><CloseIcon size={15} /></button>
                </div>
              </li>
              {next && (
                <li className={`connector ${link ? 'bad' : 'ok'}`} aria-hidden={!link}>
                  <svg width="24" height="44" viewBox="0 0 24 44">
                    <line
                      x1="12" y1="0" x2="12" y2="44"
                      stroke={link ? SEVERITY_STYLE[link.severity].color : '#b9dcc5'}
                      strokeWidth={link ? 4 : 3}
                      strokeDasharray={link ? '6 5' : undefined}
                      className={link ? 'flow' : undefined}
                    />
                  </svg>
                  {link && (
                    <button className="link-badge" style={{ background: SEVERITY_STYLE[link.severity].color }} onClick={() => setOpenConflict(link)}>
                      {link.shortBadge}
                    </button>
                  )}
                </li>
              )}
            </Fragment>
          );
        })}
      </ol>

      {items.length === 0 && (
        <div className="empty">
          <div className="empty-emoji">{(() => { const Icon = SLOT_ICON[slot]; return <Icon size={36} />; })()}</div>
          <p>Your {area === 'hair' ? SLOT_LABEL[slot].toLowerCase() : slot.toUpperCase()} routine is empty.</p>
          <p className="muted">
            {slot === 'refresh'
              ? 'Add what you use on unwashed days: dry shampoo, a refresher spray, scalp care or a smoothing oil.'
              : area === 'hair'
              ? 'Scan your shampoo, conditioner and stylers, take the hair quiz, or open an example above.'
              : 'Scan a product, take the quiz, or open an example above.'}
          </p>
        </div>
      )}


      {issues.length > 0 && (
        <section className="issues">
          <h2>What to fix</h2>
          {issues.map((c) => (
            <button key={c.id} className="issue" onClick={() => setOpenConflict(c)} style={{ borderLeftColor: SEVERITY_STYLE[c.severity].color }}>
              <span className="issue-badge" style={{ color: SEVERITY_STYLE[c.severity].color }}>
                {c.shortBadge}
              </span>
              <span className="issue-title">{c.title}</span>
              <span className="issue-fix">{c.actionableFix}</span>
            </button>
          ))}
        </section>
      )}
      {tips.length > 0 && (
        <section className="issues tips">
          <h2>Good to know</h2>
          {tips.map((c) => (
            <button key={c.id} className="issue" onClick={() => setOpenConflict(c)} style={{ borderLeftColor: SEVERITY_STYLE.tip.color }}>
              <span className="issue-title">{c.title}</span>
              <span className="issue-fix">{c.actionableFix}</span>
            </button>
          ))}
        </section>
      )}

      <button className="fab" onClick={() => setAdding(true)} aria-label="Add product">
        <PlusIcon size={18} /> Add product
      </button>

      {notice && notice.slot === slot && (
        <div className={`notice ${notice.removeKey ? 'ask' : ''}`} role="status">
          <p>{notice.text}</p>
          <div className="row">
            {notice.removeKey ? (
              <>
                <button className="btn btn-ghost grow" onClick={() => setNotice(null)}>Keep both</button>
                <button
                  className="btn btn-primary grow"
                  onClick={() => {
                    store.remove(notice.slot, notice.removeKey!);
                    setNotice(null);
                  }}
                >
                  Remove {notice.removeName}
                </button>
              </>
            ) : (
              <button className="btn btn-ghost grow" onClick={() => setNotice(null)}>OK</button>
            )}
          </div>
        </div>
      )}

      {adding && (
        <AddSheet
          store={store}
          onClose={() => setAdding(false)}
          area={area}
          onAdd={(p) => {
            const res = store.addProduct(slot, p);
            const went = res.slot;
            setAdding(false);
            if (areaOfSlot(went) !== area) onAddedElsewhere(went);
            else {
              if (went !== slot) setSlot(went);
              tellAdded(res, p);
            }
          }}
        />
      )}
      {openConflict && (
        <ConflictSheet
          conflict={openConflict}
          items={items.map((i) => ({ key: i.entry.key, product: i.product }))}
          onSwap={(key, productId) => store.replace(slot, key, productId)}
          preferred={preferred}
          onAdd={(productId) => {
            const p = catalogById(productId);
            if (p) tellAdded(store.addProduct(slot, p), p);
            setOpenConflict(null);
          }}
          onClose={() => setOpenConflict(null)}
        />
      )}
    </div>
  );
}

/** What the checks know about you (from the quiz). Without it there's no score yet. */
function ProfileCard({ store, area, onTakeQuiz }: { store: RoutineStore; area: Area; onTakeQuiz: () => void }) {
  type Q = Record<string, { options: readonly { value: unknown; label: string }[] }>;
  const label = (qs: Q, k: string, v: unknown) => qs[k].options.find((o) => o.value === v)?.label ?? String(v);
  const hair = store.hairProfile;
  const skin = store.skinProfile;
  const done = area === 'hair' ? hair : skin;
  if (!done) {
    const count = Object.keys(area === 'hair' ? HAIR_QUESTIONS : SKIN_QUESTIONS).length;
    return (
      <div className="hair-profile empty-profile">
        <div>
          <strong>Get your score</strong>
          <span>
            Take the {count}-question {area} quiz first, so the score fits your {area === 'hair' ? 'hair' : 'skin'}.
            {' '}Clashes and order problems still show below.
          </span>
        </div>
        <button className="btn btn-primary" onClick={onTakeQuiz}>{area === 'hair' ? 'Hair quiz' : 'Skin quiz'}</button>
      </div>
    );
  }
  const H = HAIR_QUESTIONS as unknown as Q;
  const S = SKIN_QUESTIONS as unknown as Q;
  const tags = hair && area === 'hair'
    ? [label(H, 'pattern', hair.pattern), ...(hair.length ? [`${hair.length} length`] : []), `${hair.thickness} strands`,
       label(H, 'scalp', hair.scalp).toLowerCase(), ...hair.concerns.map((c) => label(H, 'concerns', c))]
    : skin
      ? [`${skin.skinType} skin`, ...(skin.sensitive ? ['sensitive'] : []), ...skin.concerns.map((c) => label(S, 'concerns', c)),
         ...(skin.wearsMakeup ? ['wears makeup'] : []), ...(skin.pregnant ? ['pregnancy-safe'] : [])]
      : [];
  return (
    <div className="hair-profile">
      <div className="hair-tags">
        {tags.map((t) => <span key={t} className="chip">{t}</span>)}
      </div>
      <button className="link-btn" onClick={onTakeQuiz}>Retake</button>
    </div>
  );
}
