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
import { HAIR_QUESTIONS } from '../lib/recommend/hairQuiz';
import { AddSheet } from './AddSheet';
import { ConflictSheet } from './ConflictSheet';
import { ExportButton } from './ExportCard';
import { BaseBadge, ScoreRing, SEVERITY_STYLE, verdict } from './ui';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, DropIcon, MoonIcon, PlusIcon, SparkleIcon, SunIcon } from './icons';

const SLOT_ICON: Record<Slot, (p: { size?: number }) => JSX.Element> = { am: SunIcon, pm: MoonIcon, wash: DropIcon, refresh: SparkleIcon };
const SLOT_SHORT: Record<Slot, string> = { am: 'AM', pm: 'PM', wash: 'Wash day', refresh: 'Between washes' };

export function RoutineScreen({
  store,
  area,
  slot,
  setSlot,
  onAddedElsewhere,
  onTakeHairQuiz,
}: {
  store: RoutineStore;
  area: Area;
  slot: Slot;
  setSlot: (s: Slot) => void;
  /** A product was detected as the other kind (hair vs skin) and went to that tab. */
  onAddedElsewhere: (slot: Slot) => void;
  onTakeHairQuiz: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const slots = area === 'hair' ? HAIR_SLOTS : SKIN_SLOTS;
  const presets = PRESETS.filter((p) => areaOfSlot(p.slot) === area);
  const inDemo = !!store.demo && store.demo.slot === slot;
  const [openConflict, setOpenConflict] = useState<ConflictResult | null>(null);

  const items = store.resolve(slot);
  const allHair = area === 'hair' ? HAIR_SLOTS.flatMap((s) => store.resolve(s).map((i) => i.product)) : undefined;
  const analysis = useMemo(
    () => analyzeRoutine(items.map((i) => i.product), slot, items.map((i) => i.entry.key), { profile: store.hairProfile, allHair }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, slot, store.hairProfile, allHair?.length],
  );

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

      {area === 'hair' && <HairProfileCard store={store} onTakeQuiz={onTakeHairQuiz} />}

      {items.length > 0 && (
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
          <ExportButton store={store} area={area} />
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
                  <div className="card-brand">{product.brand}</div>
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

      {area === 'hair' && <HairGuide slot={slot} />}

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
          onClose={() => setOpenConflict(null)}
        />
      )}
    </div>
  );
}

/** What the hair checks know about you (from the hair quiz). */
function HairProfileCard({ store, onTakeQuiz }: { store: RoutineStore; onTakeQuiz: () => void }) {
  const p = store.hairProfile;
  const label = <K extends keyof typeof HAIR_QUESTIONS>(k: K, v: unknown) =>
    (HAIR_QUESTIONS[k].options as readonly { value: unknown; label: string }[]).find((o) => o.value === v)?.label ?? String(v);
  if (!p) {
    return (
      <div className="hair-profile empty-profile">
        <div>
          <strong>Make the checks fit your hair</strong>
          <span>Take the 4-question hair quiz so we can flag what matters for your texture, scalp and color.</span>
        </div>
        <button className="btn btn-primary" onClick={onTakeQuiz}>Hair quiz</button>
      </div>
    );
  }
  const tags = [label('pattern', p.pattern), `${p.thickness} strands`, label('scalp', p.scalp).toLowerCase(), ...p.concerns.map((c) => label('concerns', c))];
  return (
    <div className="hair-profile">
      <div className="hair-tags">
        {tags.map((t) => <span key={t} className="chip">{t}</span>)}
      </div>
      <button className="link-btn" onClick={onTakeQuiz}>Retake</button>
    </div>
  );
}

const WASH_STEPS: [string, string][] = [
  ['Shampoo', 'Massage into the scalp; let the suds rinse through the lengths. Twice if you use a lot of product.'],
  ['Conditioner or mask', 'Mid-lengths to ends. Masks replace conditioner once a week; leave 5–20 minutes.'],
  ['Leave-in', 'On towel-dried hair, squeezed out with a T-shirt or microfiber towel.'],
  ['Heat protectant', 'Before any blow-dryer, straightener or curling iron.'],
  ['Stylers', 'Mousse at the roots for volume; cream or gel on curls, scrunched in while wet.'],
  ['Oil or serum', 'A few drops on the ends to smooth and seal. Keep it away from fine roots.'],
  ['Hairspray', 'Last, from about 25 cm / 10 in away.'],
];
const REFRESH_STEPS: [string, string][] = [
  ['Dry shampoo', 'At the roots, from 15–20 cm away. Wait a minute, then massage and brush out.'],
  ['Refresh', 'Mist curls with water or leave-in spray to revive them.'],
  ['Scalp care', 'Scalp serums go on a clean, dry scalp, parted in sections.'],
  ['Smooth', 'A drop of oil or serum on frizzy ends.'],
];

/** How a hair routine goes, step by step. */
function HairGuide({ slot }: { slot: Slot }) {
  const steps = slot === 'refresh' ? REFRESH_STEPS : WASH_STEPS;
  return (
    <details className="hair-guide">
      <summary>{slot === 'refresh' ? 'Between washes: how to' : 'Wash day: the right order'}</summary>
      <ol>
        {steps.map(([t, d]) => (
          <li key={t}>
            <strong>{t}</strong>
            <span>{d}</span>
          </li>
        ))}
      </ol>
      <p className="tiny muted">You don’t need every step. Skip what your hair doesn’t need.</p>
    </details>
  );
}
