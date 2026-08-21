import { Badge, type BadgeTone } from './Badge';
import type { TrustLevel } from '../workflows/types';
import { TRUST_LABEL } from '../workflows/types';

const TONE: Record<TrustLevel, BadgeTone> = {
  'student-provided': 'neutral',
  'bridge-checked': 'brand',
  'authority-confirms': 'warn',
};

interface TrustBadgeProps {
  level: TrustLevel;
  /** Overrides the generic label, e.g. "Cornell confirms" instead of "Authority confirms". */
  authority?: string;
}

/**
 * The single visual vocabulary for who is responsible for a piece of
 * information. Used everywhere so the distinction is never ambiguous.
 */
export function TrustBadge({ level, authority }: TrustBadgeProps) {
  const label =
    level === 'authority-confirms' && authority ? `${authority} confirms` : TRUST_LABEL[level];

  return (
    <Badge tone={TONE[level]} dot={level !== 'student-provided'}>
      {label}
    </Badge>
  );
}

/** Compact legend explaining the three trust states. */
export function TrustLegend() {
  const levels: TrustLevel[] = ['student-provided', 'bridge-checked', 'authority-confirms'];

  return (
    <ul className="trust-legend">
      {levels.map((level) => (
        <li className="trust-legend__item" key={level}>
          <span className={`trust-legend__swatch trust-legend__swatch--${level}`} />
          <span>
            <strong>{TRUST_LABEL[level]}</strong>
          </span>
        </li>
      ))}
    </ul>
  );
}
