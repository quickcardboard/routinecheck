import type { BaseType, ConflictSeverity } from '../lib/engine/types';

/** Soft but legible warning palette (rose / apricot / honey / lavender). */
export const SEVERITY_STYLE: Record<ConflictSeverity, { color: string; tint: string; icon: string; label: string }> = {
  danger: { color: '#d6336c', tint: '#fde4ec', icon: '🚫', label: 'Chemical clash' },
  pilling_warning: { color: '#e07a3f', tint: '#fdeadf', icon: '⚠️', label: 'Pilling risk' },
  caution: { color: '#c9971a', tint: '#fbf1d6', icon: '💛', label: 'Caution' },
  order_error: { color: '#8a6bd1', tint: '#eee8fb', icon: '🔀', label: 'Order' },
};

export const BASE_STYLE: Record<BaseType, { label: string; icon: string; bg: string; fg: string }> = {
  water: { label: 'Water base', icon: '💧', bg: '#e3f1fb', fg: '#2f6f99' },
  silicone: { label: 'Silicone base', icon: '🧪', bg: '#efe7fb', fg: '#6b4fb0' },
  oil: { label: 'Oil base', icon: '🫒', bg: '#eaf3e3', fg: '#4f7a3a' },
  anhydrous: { label: 'Waterless', icon: '🧈', bg: '#fbf0dc', fg: '#8a6420' },
  unknown: { label: 'Base unknown', icon: '❔', bg: '#f1eeee', fg: '#7a6e6e' },
};

export function BaseBadge({ base }: { base: BaseType }) {
  const s = BASE_STYLE[base];
  return (
    <span className="base-badge" style={{ background: s.bg, color: s.fg }}>
      {s.icon} {s.label}
    </span>
  );
}

export function ScoreRing({ score, size = 76 }: { score: number; size?: number }) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  const color = score >= 90 ? '#6fae86' : score >= 70 ? '#c9971a' : score >= 45 ? '#e07a3f' : '#d6336c';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="score-ring" role="img" aria-label={`Compatibility ${score}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f6dde4" strokeWidth="7" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${(score / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray .6s ease' }}
      />
      <text x="50%" y="52%" textAnchor="middle" dominantBaseline="middle" className="score-num" fill="#3b2330" fontFamily="Fraunces Variable, Georgia, serif" fontWeight={600}>
        {score}%
      </text>
    </svg>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export const verdict = (s: number) =>
  s >= 90 ? 'Glowing routine' : s >= 70 ? 'Mostly compatible' : s >= 45 ? 'Needs a few tweaks' : 'High-risk routine';
