import { useRef, useState } from 'react';
import { analyzeRoutine } from '../lib/engine/conflictEngine';
import { CATEGORY_LABEL, HAIR_SLOTS, SKIN_SLOTS, SLOT_LABEL, type Area, type Product } from '../lib/engine/types';
import type { RoutineStore } from '../lib/store';
import { BASE_STYLE, SEVERITY_STYLE, ScoreRing, verdict } from './ui';
import { ShareIcon } from './icons';

function summarize(store: RoutineStore, area: Area) {
  const which = area === 'hair' ? HAIR_SLOTS : SKIN_SLOTS;
  const allHair = HAIR_SLOTS.flatMap((s) => store.resolve(s).map((i) => i.product));
  const slots = which.map((slot) => {
    const items = store.resolve(slot);
    const products = items.map((i) => i.product);
    return { slot, products, analysis: analyzeRoutine(products, slot, undefined, { profile: store.hairProfile, allHair, skin: store.skinProfile, am: slot === 'pm' ? store.resolve('am').map((i) => i.product) : undefined }) };
  });
  const active = slots.filter((s) => s.products.length > 0);
  const score = active.length ? Math.round(active.reduce((s, x) => s + x.analysis.compatibilityScore, 0) / active.length) : 100;
  const top = active.flatMap((s) => s.analysis.conflicts).filter((c) => !c.info)[0];
  return { slots: active, score, top, area };
}

/** Instagram/TikTok Story card: 360×640 CSS px rendered at 3× = 1080×1920. */
function StoryCard({ data }: { data: ReturnType<typeof summarize> }) {
  const total = data.slots.reduce((n, s) => n + s.products.length, 0);
  const compact = data.slots.length > 1 && total > 8;
  const maxRows = compact ? 6 : 8;
  return (
    <div className={`story ${compact ? 'compact' : ''}`}>
      <div className="story-blob a" />
      <div className="story-blob b" />
      <div className="story-head">
        <span className="story-logo">RoutineCheck</span>
        <span className="story-kicker">{data.area === 'hair' ? 'my hair routine report' : 'my routine report'}</span>
      </div>
      <div className="story-score">
        <ScoreRing score={data.score} size={compact ? 92 : 128} />
        <div className="story-verdict">{verdict(data.score)}</div>
      </div>
      {data.slots.map((s) => (
        <div key={s.slot} className="story-stack">
          <div className="story-slot">{SLOT_LABEL[s.slot]}</div>
          {s.products.slice(0, maxRows).map((p: Product, i) => (
            <div key={i} className="story-row">
              <span className="story-n">{i + 1}</span>
              <span className="story-name">
                {p.name}
                <em>{CATEGORY_LABEL[p.category]}</em>
              </span>
              <span className="story-base" style={{ background: BASE_STYLE[p.baseType].fg }} title={BASE_STYLE[p.baseType].label} />
            </div>
          ))}
          {s.products.length > maxRows && <div className="story-more">+{s.products.length - maxRows} more</div>}
        </div>
      ))}
      <div className="story-verdict-box" style={{ borderColor: data.top ? SEVERITY_STYLE[data.top.severity].color : '#9fcbb0' }}>
        {data.top ? (
          <>
            <strong style={{ color: SEVERITY_STYLE[data.top.severity].color }}>
              {data.top.shortBadge}
            </strong>
            <span>{data.top.title}</span>
          </>
        ) : (
          <>
            <strong style={{ color: '#5f9c77' }}>No clashes</strong>
            <span>No clashes, pilling or layering mistakes</span>
          </>
        )}
      </div>
      <div className="story-foot">Checked on RoutineCheck.app</div>
    </div>
  );
}

export function ExportButton({ store, area }: { store: RoutineStore; area: Area }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const data = summarize(store, area);
  // Preview is scaled to fit the phone; the exported node itself stays 360×640 (→ 1080×1920).
  const scale = Math.min(1, (window.innerHeight - 110) / 640, (window.innerWidth - 32) / 360);

  const exportPng = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const { toBlob } = await import('html-to-image');
      await document.fonts.ready;
      const blob = await toBlob(ref.current, { width: 360, height: 640, canvasWidth: 1080, canvasHeight: 1920, pixelRatio: 1, cacheBust: true });
      if (!blob) throw new Error('render failed');
      const file = new File([blob], 'my-routine-check.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My RoutineCheck' }).catch(() => {});
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className="btn" onClick={() => setShow(true)}><ShareIcon size={16} /> Share card</button>
      {show && (
        <div className="sheet-backdrop" onClick={() => setShow(false)}>
          <div className="export-modal" onClick={(e) => e.stopPropagation()}>
            <div className="story-preview" style={{ height: 640 * scale }}>
              <div className="story-scale" style={{ transform: `scale(${scale})` }}>
                <div ref={ref}>
                  <StoryCard data={data} />
                </div>
              </div>
            </div>
            <div className="row">
              <button className="btn btn-ghost" onClick={() => setShow(false)}>Close</button>
              <button className="btn btn-primary grow" disabled={busy} onClick={exportPng}>
                {busy ? 'Creating…' : 'Save / Share to Story'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
