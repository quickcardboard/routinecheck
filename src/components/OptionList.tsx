import { STORE_LABEL, type RealProduct } from '../data/realProducts';
import type { StepOptions } from '../lib/recommend/options';

/**
 * A step's options, ranked: name, one line on why it suits you (or its tag),
 * a store link, and, in a routine, a button to use it.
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
          return (
            <li key={p.id} className={`opt ${p.id === currentId ? 'current' : ''}`}>
              <span className="opt-rank">{n + 1}</span>
              <div className="opt-main">
                <div className="opt-name">
                  <strong>{p.brand}</strong> {p.name}
                </div>
                <div className="opt-why">{personal ?? p.why}</div>
                {personal && <span className="opt-tag">{p.why}</span>}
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
      {options.hidden > 0 && (
        <p className="tiny muted">
          {options.hidden} more {options.hidden === 1 ? 'option doesn’t' : 'options don’t'} suit the rest of this routine, so we left{' '}
          {options.hidden === 1 ? 'it' : 'them'} out.
        </p>
      )}
    </div>
  );
}
