import { CATALOG } from '../data/catalog';
import { hasAntiDandruff, hasBuildupSilicone, hasProtein, hasSulfate, highDryingAlcohol } from '../lib/engine/hair';
import type { ConflictResult, Product } from '../lib/engine/types';
import { tagsOf, type Tag } from '../lib/engine/interactions';
import { BaseBadge, SEVERITY_STYLE, Sheet } from './ui';

interface Item {
  key: string;
  product: Product;
}

/**
 * "Find Compatible Swap": same-category sample products that avoid the clash.
 * (Monetization hook — later these become affiliate-linked real products.)
 */
function findSwaps(conflict: ConflictResult, a: Item | undefined, b: Item | undefined): Product[] {
  const target = b ?? a;
  if (!target) return [];
  const other = b ? a : undefined;
  return CATALOG.filter((p) => {
    if (p.category !== target.product.category || p.id === target.product.id) return false;
    if (conflict.severity === 'pilling_warning' || conflict.shortBadge === 'MILD PILLING') {
      if (other && p.baseType !== other.product.baseType) return false;
      if (p.pillingRiskScore >= 2) return false;
    }
    // Hair: the swap has to fix what was flagged.
    switch (conflict.shortBadge) {
      case 'BUILDUP': return !hasBuildupSilicone(p);
      case 'PROTEIN OVERLOAD': return !hasProtein(p);
      case 'COLOR FADE': return !hasSulfate(p);
      case 'DRYING': return !hasSulfate(p) && !highDryingAlcohol(p);
      case 'FLAKES': return hasAntiDandruff(p);
      case 'NO HEAT PROTECTANT': return false; // something to add, not swap
    }
    if (conflict.avoidTags?.length) {
      const t = tagsOf(p);
      if (conflict.avoidTags.some((g) => t.has(g as Tag))) return false;
    } else if (conflict.severity === 'danger' || conflict.severity === 'caution') {
      if (p.activeGroups.some((g) => target.product.activeGroups.includes(g))) return false;
    }
    return true;
  }).slice(0, 3);
}

export function ConflictSheet({
  conflict,
  items,
  onSwap,
  onAdd,
  preferred = [],
  onClose,
}: {
  conflict: ConflictResult;
  items: Item[];
  onSwap: (key: string, productId: string) => void;
  /** Add a sample product for a missing step. */
  onAdd?: (productId: string) => void;
  /** Products the quiz recommended for this person (offered first). */
  preferred?: string[];
  onClose: () => void;
}) {
  const s = SEVERITY_STYLE[conflict.severity];
  const a = items.find((i) => i.key === conflict.productAId);
  const b = conflict.productBId ? items.find((i) => i.key === conflict.productBId) : undefined;
  // Tips are advice about a good routine: nothing to swap.
  const swaps = conflict.severity === 'order_error' || conflict.addCategory || conflict.info ? [] : findSwaps(conflict, a, b);
  const rank = (id: string) => (preferred.includes(id) ? 0 : 1);
  const adds = conflict.addCategory
    ? CATALOG.filter((p) => p.category === conflict.addCategory).sort((x, y) => rank(x.id) - rank(y.id)).slice(0, 3)
    : [];
  const swapTarget = b ?? a;

  return (
    <Sheet title={conflict.title} onClose={onClose}>
      <span className="pill-badge" style={{ background: s.tint, color: s.color }}>
        {conflict.shortBadge}
      </span>
      <div className="involved">
        {[a, b].filter(Boolean).map((i) => (
          <div key={i!.key} className="involved-item">
            <strong>{i!.product.name}</strong>
            <BaseBadge base={i!.product.baseType} />
          </div>
        ))}
      </div>
      <h3>Why it matters</h3>
      <p>{conflict.explanation}</p>
      <h3>{conflict.info ? (conflict.productBId ? 'How to use them' : 'How to use it') : 'How to fix it'}</h3>
      <p className="fix">{conflict.actionableFix}</p>

      {swaps.length > 0 && swapTarget && (
        <>
          <h3>Find a compatible swap</h3>
          <div className="swaps">
            {swaps.map((p) => (
              <button
                key={p.id}
                className="swap"
                onClick={() => {
                  onSwap(swapTarget.key, p.id);
                  onClose();
                }}
              >
                <span>
                  <strong>{p.name}</strong>
                  <BaseBadge base={p.baseType} />
                </span>
                <span className="swap-cta">Swap in →</span>
              </button>
            ))}
          </div>
        </>
      )}
      {adds.length > 0 && onAdd && (
        <>
          <h3>Add one</h3>
          <div className="swaps">
            {adds.map((p) => (
              <button key={p.id} className="swap" onClick={() => onAdd(p.id)}>
                <span>
                  <strong>{p.name}</strong>
                  <BaseBadge base={p.baseType} />
                </span>
                <span className="swap-cta">Add →</span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="disclaimer">General guidance, not medical advice. Patch-test new products.</p>
    </Sheet>
  );
}
