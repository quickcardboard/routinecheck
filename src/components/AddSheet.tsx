import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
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
import { replaceInList, suggestKeyIngredients } from '../lib/engine/keyCheck';
import { ORGANIC_UV_FILTERS } from '../lib/engine/ingredientsDictionary';
import { ANTI_DANDRUFF, BUILDUP_SILICONES, DRYING_ALCOHOLS, isProtein, SULFATES } from '../lib/engine/hair';
import { CameraIcon, ClipboardIcon, SearchIcon } from './icons';
import { areaOfCategory, CATEGORY_LABEL, HAIR_CATEGORIES, MAKEUP_CATEGORIES, type Area, type Product, type ProductCategory } from '../lib/engine/types';
import type { RoutineStore } from '../lib/store';
import { ScanTab, type ScanDraft } from './ScanTab';
import { BaseBadge, Sheet } from './ui';

type Tab = 'scan' | 'search' | 'manual';

type Draft = ScanDraft;

const EMPTY_DRAFT: Draft = { name: '', brand: '', ingredientsText: '', source: 'paste' };

/** A web search for the product's full list. The user copies it; we don't fetch other sites. */
const listSearchUrl = (brand: string, name: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${brand} ${name}`.trim() + ' full ingredients list INCI')}`;

const SKIN_DEFAULTS: ProductCategory[] = ['serum_water', 'serum_oil_anhydrous', 'moisturizer', 'toner_essence'];
/** Ingredient-based guesses a label-text hint may replace. */
const WEAK_GUESSES: Record<string, ProductCategory[]> = {
  cleanser: SKIN_DEFAULTS,
  hair_styler: [...SKIN_DEFAULTS, 'conditioner', 'leave_in'],
  heat_protectant: [...SKIN_DEFAULTS, 'conditioner', 'leave_in', 'hair_styler', 'hair_oil_serum'],
  leave_in: [...SKIN_DEFAULTS, 'conditioner'],
  dry_shampoo: [...SKIN_DEFAULTS, 'hairspray', 'hair_styler'],
};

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
          <li className="muted pad">
            Not in our list. Many bottles (most K-beauty ones) print the list only on the box.{' '}
            <button className="link-btn inline" onClick={() => onDraft({ ...EMPTY_DRAFT, name: q.trim() })}>
              Add “{q.trim()}” and find its list online
            </button>
          </li>
        )}
        {terms.length > 0 && !index && <li className="muted pad">Loading products…</li>}
      </ul>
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
  // The rest of the label ("démaquillant", "scrunch into hair") settles what the
  // ingredients alone leave open; it never overrides a clear read such as a shampoo.
  const hint = draft.labelHint;
  const weak = WEAK_GUESSES[hint ?? ''] ?? [];
  const fromLabel = hint && weak.includes(guessed) ? hint : undefined;
  const cat = category ?? guessCategoryFromName(`${brand} ${name}`) ?? (area === 'skin' ? guessSkinCategoryFromName(name) : undefined) ?? fromLabel ?? (area === 'hair' ? HAIR_EQUIVALENT[guessed] ?? guessed : guessed);
  const untranslated = ings.filter(hasCjk);
  // A misread active, sunscreen filter or fragrance changes the advice, so a
  // near miss is asked about rather than guessed.
  const [declined, setDeclined] = useState<string[]>([]);
  const toCheck = useMemo(() => (fuzzy ? suggestKeyIngredients(ings).filter((s) => !declined.includes(s.read)) : []), [ings, fuzzy, declined]);
  const confirm = (read: string, to: string) => {
    const next = replaceInList(text, read, to);
    setText(next !== text ? next : ings.map((i) => (i === read ? to : i)).join(', '));
  };
  // Small bottles often have no list: they can still go in, checked for order and missing steps only.
  const noList = ings.length === 0;
  const canAdd = noList ? !!(brand.trim() || name.trim()) : ings.length >= 2;
  // Drug Facts labels (US/Canada) sometimes print only the sunscreen actives
  // and send you to a website for the rest.
  const activesOnly = ings.length > 0 && ings.length <= 6 && ings.every((i) => ORGANIC_UV_FILTERS.has(i) || i === 'zinc oxide' || i === 'titanium dioxide');

  return (
    <div className="review">
      {draft.note && <p className="route-note">{draft.note}</p>}
      {draft.photoUrl ? (
        <details className="review-photo">
          <summary>Compare with your photo ({ings.length} ingredient{ings.length === 1 ? '' : 's'} read)</summary>
          <img src={draft.photoUrl} alt="The label photo that was read" />
          <a className="tiny" href={draft.photoUrl} download="label-photo.jpg">Save photo</a>
        </details>
      ) : (
        draft.imageUrl && <img src={draft.imageUrl} alt="" className="review-img" crossOrigin="anonymous" />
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
      {toCheck.length > 0 && (
        <div className="key-check">
          <p className="key-check-title">Check {toCheck.length === 1 ? 'this name' : `these ${toCheck.length} names`} on your label. They change the advice.</p>
          {toCheck.map((s) => (
            <div key={s.read} className="key-check-row">
              <span>
                Read as “{s.read}”. Is it <strong>{s.name}</strong>?
              </span>
              <span className="key-check-btns">
                <button className="btn" onClick={() => confirm(s.read, s.name)}>Yes</button>
                <button className="btn btn-ghost" onClick={() => setDeclined((d) => [...d, s.read])}>No</button>
              </span>
            </div>
          ))}
        </div>
      )}
      {activesOnly && (
        <p className="route-note">
          Only the sunscreen filters are listed. Labels like this put the rest on the box or the brand’s website. Paste the full list below so the pilling and base checks can work, or add it as it is.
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
        <div className="find-online">
          <a className="btn" href={listSearchUrl(brand, name)} target={Capacitor.isNativePlatform() ? undefined : '_blank'} rel="noreferrer">
            Find the ingredient list online
          </a>
          <p className="tiny muted">
            Copy the list from the brand’s site or an ingredient site and paste it above. Without a list we can still check its order and missing steps, but not ingredient clashes.
          </p>
        </div>
      )}

      <div className="row">
        {onBack && <button className="btn btn-ghost" onClick={onBack}>Back</button>}
        <button
          className="btn btn-primary grow"
          disabled={!canAdd}
          onClick={() =>
            // Only English goes into the app: untranslated Korean/Japanese names are left out.
            onAdd(buildProduct({ brand, name, category: cat, ingredients: ings.filter((i) => !hasCjk(i)), source: draft.source, barcode: draft.barcode, imageUrl: draft.imageUrl }))
          }
        >
          {noList ? 'Add without ingredients' : 'Add to routine'}
        </button>
      </div>
    </div>
  );
}
