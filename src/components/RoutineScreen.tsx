import { Fragment, useMemo, useState } from 'react';
import { PRESETS } from '../data/presets';
import { analyzeRoutine, SEVERITY_RANK } from '../lib/engine/conflictEngine';
import { CATEGORY_LABEL, type ConflictResult, type Slot } from '../lib/engine/types';
import type { RoutineStore } from '../lib/store';
import { AddSheet } from './AddSheet';
import { ConflictSheet } from './ConflictSheet';
import { ExportButton } from './ExportCard';
import { BaseBadge, ScoreRing, SEVERITY_STYLE, verdict } from './ui';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, MoonIcon, PlusIcon, SunIcon } from './icons';

export function RoutineScreen({ store, slot, setSlot }: { store: RoutineStore; slot: Slot; setSlot: (s: Slot) => void }) {
  const [adding, setAdding] = useState(false);
  const inDemo = !!store.demo && store.demo.slot === slot;
  const [openConflict, setOpenConflict] = useState<ConflictResult | null>(null);

  const items = store.resolve(slot);
  const analysis = useMemo(
    () => analyzeRoutine(items.map((i) => i.product), slot, items.map((i) => i.entry.key)),
    [items, slot],
  );
  const amCount = store.resolve('am').length;
  const pmCount = store.resolve('pm').length;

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
        {(['am', 'pm'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={slot === s} className={slot === s ? 'active' : ''} onClick={() => setSlot(s)}>
            {s === 'am' ? <SunIcon size={17} /> : <MoonIcon size={17} />} {s.toUpperCase()} <span className="count">{s === 'am' ? amCount : pmCount}</span>
          </button>
        ))}
      </div>

      <div className="presets" aria-label="Example routines">
        <span className="presets-label">Examples</span>
        {PRESETS.map((p) => (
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

      {items.length > 0 && (
        <div className="score-row">
          <ScoreRing score={analysis.compatibilityScore} />
          <div className="score-text">
            <strong>{verdict(analysis.compatibilityScore)}</strong>
            <span>
              {analysis.conflicts.length === 0
                ? 'No clashes, pilling or order issues found.'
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
          <ExportButton store={store} />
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
          <div className="empty-emoji">{slot === 'am' ? <SunIcon size={36} /> : <MoonIcon size={36} />}</div>
          <p>Your {slot.toUpperCase()} routine is empty.</p>
          <p className="muted">Scan a product, take the quiz, or open an example above.</p>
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
          onAdd={(p) => {
            store.addProduct(slot, p);
            setAdding(false);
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
