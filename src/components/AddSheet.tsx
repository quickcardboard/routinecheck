import { Fragment, useMemo, useState } from 'react';
import { buildProduct, classifyIngredients, guessCategoryFromName, parseIngredientList } from '../lib/engine/parser';
import { hasCjk } from '../lib/engine/cjkInci';
import { ANTI_DANDRUFF, BUILDUP_SILICONES, DRYING_ALCOHOLS, isProtein, SULFATES } from '../lib/engine/hair';
import { CameraIcon, ClipboardIcon, SearchIcon } from './icons';
import { areaOfCategory, CATEGORY_LABEL, HAIR_CATEGORIES, MAKEUP_CATEGORIES, type Area, type Product, type ProductCategory } from '../lib/engine/types';
import type { RoutineStore } from '../lib/store';
import { ScanTab, type ScanDraft } from './ScanTab';
import { BaseBadge, Sheet } from './ui';

type Tab = 'scan' | 'search' | 'paste';

type Draft = ScanDraft;

/** Which script an ingredient text is written in (for the "translated" note). */
function detectScript(t: string): 'Korean' | 'Japanese' | undefined {
  if (/\p{Script=Hangul}/u.test(t)) return 'Korean';
  if (/[\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Han}]/u.test(t)) return 'Japanese';
  return undefined;
}

export function AddSheet({ store, area, onAdd, onClose }: { store: RoutineStore; area: Area; onAdd: (p: Product) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('scan');
  const [draft, setDraft] = useState<Draft | null>(null);

  return (
    <Sheet title={draft ? 'Check & add' : 'Add a product'} onClose={onClose}>
      {draft ? (
        <ReviewForm draft={draft} area={area} onBack={() => setDraft(null)} onAdd={onAdd} />
      ) : (
        <>
          <div className="tabs" role="tablist">
            {([
              ['scan', <CameraIcon />, 'Scan'],
              ['search', <SearchIcon />, 'Search'],
              ['paste', <ClipboardIcon />, 'Paste'],
            ] as const).map(([id, icon, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                <span className="tab-icon">{icon}</span>
                {label}
              </button>
            ))}
          </div>
          {tab === 'search' && <SearchTab store={store} area={area} onPick={onAdd} />}
          {tab === 'scan' && (
            <ScanTab
              findSaved={(code) => store.customProducts.find((p) => p.barcode === code)}
              onDraft={setDraft}
              onSavedProduct={onAdd}
            />
          )}
          {tab === 'paste' && <PasteTab onDone={setDraft} />}
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function SearchTab({ store, area, onPick }: { store: RoutineStore; area: Area; onPick: (p: Product) => void }) {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const mine = new Set(store.customProducts.map((p) => p.id));
    // The user's own products come first, then the sample formulas.
    return store.allProducts
      .filter((p) => {
        const hay = `${p.brand} ${p.name} ${CATEGORY_LABEL[p.category]} ${p.activeGroups.join(' ')}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .map((p) => ({ p, mine: mine.has(p.id) }))
      // Products for this tab (hair or skin) first within each group.
      .sort((a, b) => Number(b.mine) - Number(a.mine) || Number(areaOfCategory(b.p.category) === area) - Number(areaOfCategory(a.p.category) === area) || a.p.defaultStepOrder - b.p.defaultStepOrder)
      .slice(0, 60);
  }, [q, store.allProducts, store.customProducts, area]);

  return (
    <div>
      <input className="input" autoFocus placeholder={area === 'hair' ? 'Try “shampoo”, “leave-in”, “curl”…' : 'Try “vitamin c”, “spf”, “primer”…'} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="results">
        {results.map(({ p, mine }, i) => (
          <Fragment key={p.id}>
          {(i === 0 || results[i - 1].mine !== mine) && (
            <li className="results-h">{mine ? 'Your products' : 'Sample formulas'}</li>
          )}
          <li>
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
          </Fragment>
        ))}
        {results.length === 0 && <li className="muted pad">No match. Scan the barcode or the ingredient label instead.</li>}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------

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

/** What matters on a hair label: [label, worth a second look]. */
function hairTraits(ings: string[]): [string, boolean][] {
  const out: [string, boolean][] = [];
  const has = (set: Set<string>) => ings.some((i) => set.has(i));
  if (has(SULFATES)) out.push(['Sulfates (strong cleanse)', true]);
  else if (ings.some((i) => /betaine|glucoside|isethionate|sarcosinate|glycinate|taurate|sulfosuccinate/.test(i))) out.push(['Sulfate-free', false]);
  if (has(BUILDUP_SILICONES)) out.push(['Silicones (can build up)', true]);
  if (ings.some(isProtein)) out.push(['Protein', false]);
  if (ings.some((i) => ANTI_DANDRUFF.has(i) && i !== 'salicylic acid')) out.push(['Anti-dandruff', false]);
  if (ings.slice(0, 4).some((i) => DRYING_ALCOHOLS.has(i))) out.push(['Drying alcohol high up', true]);
  if (ings.some((i) => /fragrance|parfum/.test(i))) out.push(['Fragrance', false]);
  return out;
}

/** On the Hair tab, an undetected product that reads like skin care is most likely its hair version. */
const HAIR_EQUIVALENT: Partial<Record<ProductCategory, ProductCategory>> = {
  cleanser: 'shampoo',
  serum_oil_anhydrous: 'hair_oil_serum',
  moisturizer: 'leave_in',
  serum_water: 'leave_in',
  toner_essence: 'leave_in',
};
const SKIN_CATEGORIES = (Object.keys(CATEGORY_LABEL) as ProductCategory[]).filter((c) => areaOfCategory(c) === 'skin' && !MAKEUP_CATEGORIES.includes(c));

function ReviewForm({ draft, area, onBack, onAdd }: { draft: Draft; area: Area; onBack: () => void; onAdd: (p: Product) => void }) {
  const fuzzy = draft.source === 'ocr';
  const [name, setName] = useState(draft.name);
  const [brand, setBrand] = useState(draft.brand);
  // Korean/Japanese lists (pasted, from the database or scanned) are shown and
  // stored in English INCI; the original script never goes into the app.
  const sourceLang = detectScript(draft.ingredientsText) ?? draft.translatedFrom;
  const [text, setText] = useState(() =>
    detectScript(draft.ingredientsText) ? parseIngredientList(draft.ingredientsText, { fuzzy: true }).join(', ') : draft.ingredientsText,
  );
  const ings = useMemo(() => parseIngredientList(text, { fuzzy }), [text, fuzzy]);
  const c = useMemo(() => classifyIngredients(ings), [ings]);
  const [category, setCategory] = useState<ProductCategory | null>(null);
  // The name wins for makeup (a lipstick and a mascara can share ingredients).
  const guessed = c.guessedCategory;
  const cat = category ?? guessCategoryFromName(`${brand} ${name}`) ?? (area === 'hair' ? HAIR_EQUIVALENT[guessed] ?? guessed : guessed);
  const untranslated = ings.filter(hasCjk);

  return (
    <div className="review">
      {draft.photoUrl ? (
        <details className="review-photo">
          <summary>Compare with your photo ({ings.length} ingredient{ings.length === 1 ? '' : 's'} read)</summary>
          <img src={draft.photoUrl} alt="The label photo that was read" />
        </details>
      ) : (
        draft.imageUrl && <img src={draft.imageUrl} alt="" className="review-img" />
      )}
      {draft.photoUrl && (
        <p className="tiny muted">Scanning can miss or misread names on glossy or curved labels. Open your photo above and add anything missing to the list.</p>
      )}
      <div className="row">
        <input className="input" placeholder="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
        <input className="input" placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <label className="field">
        <span>Step type</span>
        <select className="input" value={cat} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
          {([['Skin care', SKIN_CATEGORIES], ['Makeup', MAKEUP_CATEGORIES], ['Hair', HAIR_CATEGORIES]] as const).map(([group, list]) => (
            <optgroup key={group} label={group}>
              {list.map((k) => (
                <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {areaOfCategory(cat) !== area && (
        <p className="route-note">This looks like a {areaOfCategory(cat) === 'hair' ? 'hair' : 'skin care or makeup'} product, so it will go in your {areaOfCategory(cat) === 'hair' ? 'Hair' : 'Skin & Makeup'} routine. Change the step type if that’s wrong.</p>
      )}
      <div className="detected">
        {areaOfCategory(cat) === 'hair' ? (
          hairTraits(ings).map(([t, warn]) => <span key={t} className={`chip ${warn ? 'warn' : ''}`}>{t}</span>)
        ) : (
          <>
            <BaseBadge base={c.baseType} />
            {c.activeGroups
              .filter((g) => g !== 'mineral_uv_filter' || cat === 'sunscreen')
              .map((g) => <span key={g} className="chip">{ACTIVE_LABEL[g]}</span>)}
            {c.pillingRiskScore >= 2 && <span className="chip warn">Gel-formers: pilling-prone</span>}
          </>
        )}
      </div>

      {sourceLang && (
        <p className="translated-note">Translated from {sourceLang} to standard English ingredient names.</p>
      )}
      {untranslated.length > 0 && (
        <p className="untranslated">
          Couldn’t translate {untranslated.length === 1 ? 'this name' : `${untranslated.length} names`}: <strong>{untranslated.join(', ')}</strong>. It may be a misread or a rare ingredient. Type the English name from the label, or it will be left out.
        </p>
      )}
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
            // Only English goes into the app: untranslated Korean/Japanese names are left out.
            onAdd(buildProduct({ brand, name, category: cat, ingredients: ings.filter((i) => !hasCjk(i)), source: draft.source, barcode: draft.barcode, imageUrl: draft.imageUrl }))
          }
        >
          Add to routine
        </button>
      </div>
    </div>
  );
}
