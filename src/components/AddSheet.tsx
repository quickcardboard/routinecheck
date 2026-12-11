import { useEffect, useMemo, useRef, useState } from 'react';
import { buildProduct, classifyIngredients, parseIngredientList } from '../lib/engine/parser';
import { CATEGORY_LABEL, CATEGORY_ORDER, type Product, type ProductCategory } from '../lib/engine/types';
import { lookupBarcode } from '../lib/scan/barcode';
import type { RoutineStore } from '../lib/store';
import { BaseBadge, Sheet } from './ui';

type Tab = 'search' | 'barcode' | 'label' | 'paste';

interface Draft {
  name: string;
  brand: string;
  ingredientsText: string;
  source: Product['source'];
  barcode?: string;
  imageUrl?: string;
}

export function AddSheet({ store, onAdd, onClose }: { store: RoutineStore; onAdd: (p: Product) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('search');
  const [draft, setDraft] = useState<Draft | null>(null);

  return (
    <Sheet title={draft ? 'Check & add' : 'Add a product'} onClose={onClose}>
      {draft ? (
        <ReviewForm draft={draft} onBack={() => setDraft(null)} onAdd={onAdd} />
      ) : (
        <>
          <div className="tabs" role="tablist">
            {([
              ['search', '🔎', 'Search'],
              ['barcode', '▥', 'Barcode'],
              ['label', '📸', 'Label'],
              ['paste', '📋', 'Paste'],
            ] as const).map(([id, icon, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                <span className="tab-icon">{icon}</span>
                {label}
              </button>
            ))}
          </div>
          {tab === 'search' && <SearchTab store={store} onPick={onAdd} />}
          {tab === 'barcode' && <BarcodeTab onFound={setDraft} onFallback={() => setTab('label')} />}
          {tab === 'label' && <LabelTab onDone={setDraft} />}
          {tab === 'paste' && <PasteTab onDone={setDraft} />}
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function SearchTab({ store, onPick }: { store: RoutineStore; onPick: (p: Product) => void }) {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return store.allProducts
      .filter((p) => {
        const hay = `${p.brand} ${p.name} ${CATEGORY_LABEL[p.category]} ${p.activeGroups.join(' ')}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) => a.defaultStepOrder - b.defaultStepOrder)
      .slice(0, 40);
  }, [q, store.allProducts]);

  return (
    <div>
      <input className="input" autoFocus placeholder="Try “vitamin c”, “spf”, “primer”…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="results">
        {results.map((p) => (
          <li key={p.id}>
            <button className="result" onClick={() => onPick(p)}>
              <span className="result-main">
                <strong>{p.name}</strong>
                <span className="muted">
                  {p.brand} · {CATEGORY_LABEL[p.category]}
                </span>
              </span>
              <BaseBadge base={p.baseType} />
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="muted pad">No match. Scan the barcode or the ingredient label instead.</li>}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------

function BarcodeTab({ onFound, onFallback }: { onFound: (d: Draft) => void; onFallback: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'looking' | 'notfound' | 'error'>('starting');
  const [code, setCode] = useState('');
  const [manual, setManual] = useState('');
  const handled = useRef(false);

  const lookup = async (barcode: string) => {
    setCode(barcode);
    setStatus('looking');
    try {
      const hit = await lookupBarcode(barcode);
      if (hit && hit.ingredientsText) {
        onFound({ name: hit.name, brand: hit.brand, ingredientsText: hit.ingredientsText, source: 'barcode', barcode, imageUrl: hit.imageUrl });
      } else {
        setStatus('notfound');
      }
    } catch {
      setStatus('notfound');
    }
  };

  useEffect(() => {
    let controls: { stop: () => void } | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        if (cancelled || !videoRef.current) return;
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: 'environment' } },
          videoRef.current,
          (result) => {
            if (result && !handled.current) {
              handled.current = true;
              controls?.stop();
              lookup(result.getText());
            }
          },
        );
        if (cancelled) controls.stop();
        else setStatus('scanning');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
      controls?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="scan">
      {(status === 'starting' || status === 'scanning') && (
        <div className="viewfinder">
          <video ref={videoRef} playsInline muted />
          <div className="scan-line" />
          <p className="viewfinder-hint">{status === 'starting' ? 'Opening camera…' : 'Point at the barcode'}</p>
        </div>
      )}
      {status === 'looking' && <p className="center pad">Looking up {code}… ✨</p>}
      {status === 'notfound' && (
        <div className="center pad">
          <p>We couldn’t find ingredients for <strong>{code}</strong> yet.</p>
          <button className="btn btn-primary" onClick={onFallback}>📸 Snap the ingredient label instead</button>
        </div>
      )}
      {status === 'error' && <p className="muted pad">Camera unavailable. Allow camera access, or type the barcode number below.</p>}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) lookup(manual.trim());
        }}
      >
        <input className="input" inputMode="numeric" placeholder="Or type the barcode number" value={manual} onChange={(e) => setManual(e.target.value)} />
        <button className="btn">Go</button>
      </form>
      <p className="tiny muted">Product data from Open Beauty Facts, a free community database.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------

function LabelTab({ onDone }: { onDone: (d: Draft) => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setProgress(0);
    try {
      const { recognizeIngredients } = await import('../lib/scan/ocr');
      const text = await recognizeIngredients(file, setProgress);
      onDone({ name: '', brand: '', ingredientsText: text, source: 'ocr' });
    } catch {
      setError('Couldn’t read that photo. Try again in good light, or paste the list instead.');
      setProgress(null);
    }
  };

  return (
    <div className="scan">
      <label className="snap">
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <span className="snap-icon">📸</span>
        <strong>Snap the ingredient list</strong>
        <span className="muted">Flat, close-up and well lit works best</span>
      </label>
      {progress !== null && (
        <div className="progress">
          <div style={{ width: `${progress}%` }} />
          <span>Reading label… {progress}%</span>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      <p className="tiny muted">Text is read on your phone. Photos are never uploaded.</p>
    </div>
  );
}

function PasteTab({ onDone }: { onDone: (d: Draft) => void }) {
  const [text, setText] = useState('');
  return (
    <div>
      <textarea
        className="input textarea"
        placeholder="Paste the full ingredient list from Sephora, Ulta or the brand’s site…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button className="btn btn-primary block" disabled={!text.trim()} onClick={() => onDone({ name: '', brand: '', ingredientsText: text, source: 'paste' })}>
        Analyze ingredients
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------

const ACTIVE_LABEL: Record<string, string> = {
  retinoid: 'Retinoid', adapalene: 'Adapalene', aha: 'AHA', bha: 'BHA', pha: 'PHA',
  vitamin_c_laa: 'Vitamin C (L-AA)', vitamin_c_derivative: 'Vitamin C derivative',
  benzoyl_peroxide: 'Benzoyl peroxide', copper_peptide: 'Copper peptide',
  niacinamide_high: 'Niacinamide', azelaic_acid: 'Azelaic acid', mineral_uv_filter: 'Mineral SPF',
};

function ReviewForm({ draft, onBack, onAdd }: { draft: Draft; onBack: () => void; onAdd: (p: Product) => void }) {
  const fuzzy = draft.source === 'ocr';
  const [name, setName] = useState(draft.name);
  const [brand, setBrand] = useState(draft.brand);
  const [text, setText] = useState(draft.ingredientsText);
  const ings = useMemo(() => parseIngredientList(text, { fuzzy }), [text, fuzzy]);
  const c = useMemo(() => classifyIngredients(ings), [ings]);
  const [category, setCategory] = useState<ProductCategory | null>(null);
  const cat = category ?? c.guessedCategory;

  return (
    <div className="review">
      {draft.imageUrl && <img src={draft.imageUrl} alt="" className="review-img" />}
      <div className="row">
        <input className="input" placeholder="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
        <input className="input" placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <label className="field">
        <span>Step type</span>
        <select className="input" value={cat} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
          {(Object.keys(CATEGORY_ORDER) as ProductCategory[]).map((k) => (
            <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>
          ))}
        </select>
      </label>

      <div className="detected">
        <BaseBadge base={c.baseType} />
        {c.activeGroups
          .filter((g) => g !== 'mineral_uv_filter' || cat === 'sunscreen')
          .map((g) => <span key={g} className="chip">{ACTIVE_LABEL[g]}</span>)}
        {c.pillingRiskScore >= 2 && <span className="chip warn">Gel-formers: pilling-prone</span>}
      </div>

      <label className="field">
        <span>
          Ingredients ({ings.length} found){fuzzy && ' · check for scan typos'}
        </span>
        <textarea className="input textarea" value={text} onChange={(e) => setText(e.target.value)} />
      </label>

      <div className="row">
        <button className="btn btn-ghost" onClick={onBack}>Back</button>
        <button
          className="btn btn-primary grow"
          disabled={ings.length < 2}
          onClick={() =>
            onAdd(buildProduct({ brand, name, category: cat, ingredients: ings, source: draft.source, barcode: draft.barcode, imageUrl: draft.imageUrl }))
          }
        >
          Add to routine
        </button>
      </div>
    </div>
  );
}
