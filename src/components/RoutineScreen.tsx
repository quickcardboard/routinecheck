import { Fragment, useMemo, useState } from 'react';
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
  type Slot,
} from '../lib/engine/types';
import type { RoutineStore } from '../lib/store';
import { HAIR_QUESTIONS, recommendHairRoutine } from '../lib/recommend/hairQuiz';
import { recommendSkinRoutine, SKIN_QUESTIONS } from '../lib/recommend/skinQuiz';
import { catalogById } from '../data/catalog';
import { AddSheet } from './AddSheet';
import { ConflictSheet } from './ConflictSheet';
import { ExportButton } from './ExportCard';
import { BaseBadge, ScoreRing, SEVERITY_STYLE, verdict } from './ui';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, DropIcon, MoonIcon, PlusIcon, SparkleIcon, SunIcon } from './icons';

const SLOT_ICON: Record<Slot, (p: { size?: number }) => JSX.Element> = { am: SunIcon, pm: MoonIcon, wash: DropIcon, refresh: SparkleIcon };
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
  /** The score is personal: it only shows once the quiz is done (examples always show one). */
  const showScore = inDemo || !!(area === 'hair' ? store.hairProfile : store.skinProfile);

  /** Worst conflict between two adjacent cards (either direction). */
  const between = (a: string, b: string) =>
    analysis.conflicts
      .filter((c) => (c.productAId === a && c.productBId === b) || (c.productAId === b && c.productBId === a))
      .sort((x, y) => SEVERITY_RANK[y.severity] - SEVERITY_RANK[x.severity])[0];

  /** Worst conflict touching a card (for its colored edge). */
  const worstFor = (key: string) =>
    analysis.conflicts
      .filter((c) => c.productAId === key || c.productBId === key)
      .sort((x, y) => SEVERITY_RANK[y.severity] - SEVERITY_RANK[x.severity])[0];

  /** Monthly cost, shown only when every product in this routine has a price. */
  const monthly = items.length > 0 && items.every((i) => i.product.price && i.product.lastsMonths)
    ? items.reduce((sum, i) => sum + i.product.price! / i.product.lastsMonths!, 0)
    : undefined;
  const ownIds = new Set(store.customProducts.map((p) => p.id));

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
              {analysis.conflicts.length === 0
                ? area === 'hair'
                  ? 'No order, build-up or protein issues found.'
                  : 'No clashes, pilling or order issues found.'
                : `${analysis.conflicts.length} issue${analysis.conflicts.length > 1 ? 's' : ''} found`}
            </span>
            {monthly !== undefined && <span className="score-cost">About <strong>${fmt(monthly)}</strong> a month</span>}
          </div>
        </div>
      )}

      {items.length > 0 && !showScore && monthly !== undefined && (
        <p className="score-cost">About <strong>${fmt(monthly)}</strong> a month for this routine</p>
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
              <li className="card" style={worst ? { borderLeftColor: SEVERITY_STYLE[worst.severity].color } : undefined}>
                <div className="card-step">{idx + 1}</div>
                <div className="card-body">
                  <div className="card-top">
                    <span className="cat">{CATEGORY_LABEL[product.category]}</span>
                    <BaseBadge base={product.baseType} />
                  </div>
                  <div className="card-name">{product.name}</div>
                  <div className="card-brand">
                    {product.brand}
                    {product.shopUrl && (
                      <a className="shop-link" href={product.shopUrl} target="_blank" rel="noopener noreferrer sponsored">Shop</a>
                    )}
                  </div>
                  {product.rawIngredients.length === 0 && <div className="card-note">No ingredient list: clashes not checked</div>}
                  {ownIds.has(product.id) && <PriceLine store={store} product={product} />}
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


      {analysis.conflicts.length > 0 && (
        <section className="issues">
          <h2>What to fix</h2>
          {analysis.conflicts.map((c) => (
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

      <button className="fab" onClick={() => setAdding(true)} aria-label="Add product">
        <PlusIcon size={18} /> Add product
      </button>

      {adding && (
        <AddSheet
          store={store}
          onClose={() => setAdding(false)}
          area={area}
          onAdd={(p) => {
            const went = store.addProduct(slot, p);
            setAdding(false);
            if (areaOfSlot(went) !== area) onAddedElsewhere(went);
            else if (went !== slot) setSlot(went);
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
            if (p) store.addProduct(slot, p);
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

/** Monthly amounts: cents under $10, whole dollars above. */
const fmt = (n: number) => (n < 10 ? n.toFixed(2) : String(Math.round(n)));
/** Prices as entered: $12 or $18.99. */
const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const LASTS: [number, string][] = [[0.5, '2 weeks'], [1, '1 month'], [2, '2 months'], [3, '3 months'], [4, '4 months'], [6, '6 months'], [12, 'a year']];

/** Price on one of your own products: "Add price", or "$24 · lasts 3 months · about $8/month". */
function PriceLine({ store, product }: { store: RoutineStore; product: { id: string; price?: number; lastsMonths?: number } }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(product.price ? String(product.price) : '');
  const [lasts, setLasts] = useState(product.lastsMonths ?? 2);
  if (editing) {
    const n = Number(price.replace(/[^0-9.]/g, ''));
    return (
      <div className="price-edit">
        <input className="input" inputMode="decimal" placeholder="$ price" aria-label="Price" value={price} autoFocus onChange={(e) => setPrice(e.target.value)} />
        <select className="input" aria-label="One lasts about" value={lasts} onChange={(e) => setLasts(Number(e.target.value))}>
          {LASTS.map(([v, l]) => <option key={v} value={v}>lasts {l}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => { store.setPrice(product.id, n > 0 ? n : undefined, lasts); setEditing(false); }}>Save</button>
      </div>
    );
  }
  return (
    <button className="cost-link" onClick={() => setEditing(true)}>
      {product.price && product.lastsMonths
        ? `$${money(product.price)} · lasts ${LASTS.find(([v]) => v === product.lastsMonths)?.[1] ?? `${product.lastsMonths} months`} · about $${fmt(product.price / product.lastsMonths)}/month`
        : 'Add price'}
    </button>
  );
}
