import { useEffect, useMemo, useState } from 'react';
import { REAL_PRODUCTS } from '../data/realProducts';
import { lookupBarcode } from '../lib/scan/barcode';
import { fold, loadObfIndex, searchObf, type ObfEntry } from '../lib/search/obfIndex';
import {
  buildProduct,
  classifyIngredients,
  guessCategoryFromName,
  guessSkinCategoryFromName,
  parseIngredientList,
} from '../lib/engine/parser';
import { hasCjk } from '../lib/engine/cjkInci';
import { ANTI_DANDRUFF, BUILDUP_SILICONES, DRYING_ALCOHOLS, isProtein, SULFATES } from '../lib/engine/hair';
import { CameraIcon, ClipboardIcon, SearchIcon } from './icons';
import { areaOfCategory, CATEGORY_LABEL, HAIR_CATEGORIES, MAKEUP_CATEGORIES, type Area, type Product, type ProductCategory } from '../lib/engine/types';
import type { RoutineStore } from '../lib/store';
import { ScanTab, type ScanDraft } from './ScanTab';
import { BaseBadge, Sheet } from './ui';

type Tab = 'scan' | 'search' | 'manual';

type Draft = ScanDraft;

const EMPTY_DRAFT: Draft = { name: '', brand: '', ingredientsText: '', source: 'paste' };

/** Which script an ingredient text is written in (for the "translated" note). */
function detectScript(t: string): 'Korean' | 'Japanese' | undefined {
  if (/\p{Script=Hangul}/u.test(t)) return 'Korean';
  if (/[\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Han}]/u.test(t)) return 'Japanese';
  return undefined;
}

export function AddSheet({ store, area, onAdd, onClose }: { store: RoutineStore; area: Area; onAdd: (p: Product) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('scan');
  const [draft, setDraft] = useState<Draft | null>(null);
  // Start loading the search list while the camera starts, so search is instant.
  useEffect(() => void loadObfIndex(), []);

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
              ['manual', <ClipboardIcon />, 'Manual'],
            ] as const).map(([id, icon, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                <span className="tab-icon">{icon}</span>
                {label}
              </button>
            ))}
          </div>
          {tab === 'search' && <SearchTab store={store} area={area} onPick={onAdd} onDraft={setDraft} />}
          {tab === 'scan' && (
            <ScanTab
              findSaved={(code) => store.customProducts.find((p) => p.barcode === code)}
              onDraft={setDraft}
              onSavedProduct={onAdd}
            />
          )}
          {tab === 'manual' && <ReviewForm draft={EMPTY_DRAFT} area={area} onAdd={onAdd} />}
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

const matches = (p: Product, terms: string[]) => {
  const hay = fold(`${p.brand} ${p.name} ${CATEGORY_LABEL[p.category]}`);
  return terms.every((t) => hay.includes(t));
};

/**
 * Autocomplete: your products, then our picks, then Open Beauty Facts. Before
 * you type, only your own products show (to reuse one in another routine).
 */
function SearchTab({ store, area, onPick, onDraft }: { store: RoutineStore; area: Area; onPick: (p: Product) => void; onDraft: (d: Draft) => void }) {
  const [q, setQ] = useState('');
  const [index, setIndex] = useState<ObfEntry[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadObfIndex().then((i) => live && setIndex(i));
    return () => {
      live = false;
    };
  }, []);

  const terms = fold(q).split(' ').filter(Boolean);
  const byArea = (a: Product, b: Product) => Number(areaOfCategory(b.category) === area) - Number(areaOfCategory(a.category) === area);
  const mine = store.customProducts.filter((p) => matches(p, terms)).sort(byArea).slice(0, terms.length ? 8 : 30);
  const picks = terms.length ? REAL_PRODUCTS.filter((p) => matches(p, terms)).sort(byArea).slice(0, 6) : [];
  // Skip database entries already shown as your product (same barcode).
  const owned = new Set(store.customProducts.map((p) => p.barcode).filter(Boolean));
  const obf = useMemo(() => (index ? searchObf(index, q, area).filter((e) => !owned.has(e.code)) : []), [index, q, area, store.customProducts]); // eslint-disable-line react-hooks/exhaustive-deps

  const openObf = async (e: ObfEntry) => {
    setOpening(e.code);
    setFailed(null);
    try {
      const hit = await lookupBarcode(e.code);
      const ok = !!hit && parseIngredientList(hit.ingredientsText).length >= 3;
      onDraft({
        name: hit?.name || e.name,
        brand: hit?.brand || e.brand,
        ingredientsText: ok ? hit!.ingredientsText : '',
        source: 'barcode',
        barcode: e.code,
        imageUrl: hit?.imageUrl,
        note: ok ? undefined : 'Open Beauty Facts has no usable ingredient list for this one. Type it from the label, scan it, or add it without one.',
      });
    } catch {
      setFailed(e.code);
    } finally {
      setOpening(null);
    }
  };

  const row = (p: Product) => (
    <li key={p.id}>
      <button className="result" onClick={() => onPick(p)}>
        <span className="result-main">
          <strong>{p.name}</strong>
          <span className="muted">{p.brand} · {CATEGORY_LABEL[p.category]}</span>
        </span>
        <BaseBadge base={p.baseType} />
      </button>
    </li>
  );

  return (
    <div>
      <input
        className="input"
        autoFocus
        type="search"
        placeholder={area === 'hair' ? 'Brand or product, e.g. “Pantene shampoo”' : 'Brand or product, e.g. “CeraVe cleanser”'}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ul className="results">
        {mine.length > 0 && <li className="results-h">Your products</li>}
        {mine.map(row)}
        {picks.length > 0 && <li className="results-h">Our picks</li>}
        {picks.map(row)}
        {obf.length > 0 && <li className="results-h">Open Beauty Facts</li>}
        {obf.map((e) => (
          <li key={e.code}>
            <button className="result" disabled={!!opening} onClick={() => openObf(e)}>
              <span className="result-main">
                <strong>{e.name}</strong>
                <span className="muted">
                  {e.brand}
                  {e.countries.length > 0 && ` · ${e.countries.join(', ')}`}
                </span>
                {failed === e.code && <span className="tiny warn-text">Couldn’t reach Open Beauty Facts. Check your connection and try again.</span>}
              </span>
              <span className="muted tiny">{opening === e.code ? 'Opening…' : 'Check'}</span>
            </button>
          </li>
        ))}
        {terms.length === 0 && mine.length === 0 && (
          <li className="muted pad">Type a brand or product name. We search your products, our picks and about 15,000 products from Open Beauty Facts.</li>
        )}
        {terms.length > 0 && index && !mine.length && !picks.length && !obf.length && (
          <li className="muted pad">No match. Scan the barcode or the ingredient label, or add it in Manual.</li>
        )}
        {terms.length > 0 && !index && <li className="muted pad">Loading products…</li>}
      </ul>
      {obf.length > 0 && (
        <p className="tiny muted credit">
          Product data from <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener noreferrer">Open Beauty Facts</a>, available under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>.
        </p>
      )}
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

const LASTS: [number, string][] = [[0.5, '2 weeks'], [1, '1 month'], [2, '2 months'], [3, '3 months'], [4, '4 months'], [6, '6 months'], [12, 'A year']];

function ReviewForm({ draft, area, onBack, onAdd }: { draft: Draft; area: Area; onBack?: () => void; onAdd: (p: Product) => void }) {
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
  const cat = category ?? guessCategoryFromName(`${brand} ${name}`) ?? (area === 'skin' ? guessSkinCategoryFromName(name) : undefined) ?? (area === 'hair' ? HAIR_EQUIVALENT[guessed] ?? guessed : guessed);
  const untranslated = ings.filter(hasCjk);
  const [price, setPrice] = useState('');
  const [lasts, setLasts] = useState(2);
  const priceNum = Number(price.replace(/[^0-9.]/g, ''));
  // Small bottles often have no list: they can still go in, checked for order and missing steps only.
  const noList = ings.length === 0;
  const canAdd = noList ? !!(brand.trim() || name.trim()) : ings.length >= 2;

  return (
    <div className="review">
      {draft.note && <p className="route-note">{draft.note}</p>}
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
          Ingredients {noList ? '(optional)' : `(${ings.length} found)`}{fuzzy && ' · check for scan typos'}
        </span>
        <textarea
          className="input textarea"
          placeholder="Paste or type the full list from the label or the brand’s site. No list (e.g. a sample bottle)? Leave this empty."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {noList && (brand.trim() || name.trim()) && (
        <p className="tiny muted">Without a list we can still check its order and missing steps, but not ingredient clashes.</p>
      )}

      <div className="row price-row">
        <label className="field">
          <span>Price (optional)</span>
          <input className="input" inputMode="decimal" placeholder="$" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className="field">
          <span>One lasts about</span>
          <select className="input" value={lasts} onChange={(e) => setLasts(Number(e.target.value))}>
            {LASTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="row">
        {onBack && <button className="btn btn-ghost" onClick={onBack}>Back</button>}
        <button
          className="btn btn-primary grow"
          disabled={!canAdd}
          onClick={() =>
            // Only English goes into the app: untranslated Korean/Japanese names are left out.
            onAdd({
              ...buildProduct({ brand, name, category: cat, ingredients: ings.filter((i) => !hasCjk(i)), source: draft.source, barcode: draft.barcode, imageUrl: draft.imageUrl }),
              ...(priceNum > 0 ? { price: priceNum, lastsMonths: lasts } : {}),
            })
          }
        >
          {noList ? 'Add without ingredients' : 'Add to routine'}
        </button>
      </div>
    </div>
  );
}
