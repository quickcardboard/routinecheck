import { STORE_LABEL, type RealProduct } from '../data/realProducts';
import { TIER_LABEL } from '../lib/recommend/budget';
import type { StepOptions } from '../lib/recommend/options';
import { factsFor } from '../lib/recommend/whyForYou';

/**
 * A step's options, ranked: name, one line on why it suits you, facts from
 * its ingredient list, its price level, a store link and, in a routine, a
 * button to use it.
 */
export function OptionList({
  options,
  currentId,
  whyFor,
  onUse,
}: {
  options: StepOptions;
  currentId?: string;
  whyFor: (p: RealProduct) => string | undefined;
  onUse?: (p: RealProduct) => void;
}) {
  return (
    <div className="opt-wrap">
      <ol className="opt-list">
        {options.fit.map((p, n) => {
          const personal = whyFor(p);
          const facts = factsFor(p);
          return (
            <li key={p.id} className={`opt ${p.id === currentId ? 'current' : ''}`}>
              <span className="opt-rank">{n + 1}</span>
              <div className="opt-main">
                <div className="opt-name">
                  <strong>{p.brand}</strong> {p.name}
                </div>
                {personal && <div className="opt-why">{personal}</div>}
                <div className="opt-tags">
                  <span className="opt-tag opt-price" aria-label={`Price level ${p.tier} of 3`}>{TIER_LABEL[p.tier]}</span>
                  {facts.map((f) => (
                    <span key={f} className="opt-tag">{f}</span>
                  ))}
                </div>
              </div>
              <div className="opt-act">
                {onUse &&
                  (p.id === currentId ? (
                    <span className="opt-using">Using</span>
                  ) : (
                    <button className="btn btn-primary opt-use" onClick={() => onUse(p)}>
                      Use
                    </button>
                  ))}
                <a className="shop-link" href={p.shopUrl} target="_blank" rel="noopener noreferrer sponsored" aria-label={`Shop ${p.brand} ${p.name} at ${STORE_LABEL[p.store]}`}>
                  {STORE_LABEL[p.store]}
                </a>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
