import { BAND_COLOR } from '../data/readiness';
import type { ReadinessBand } from '../types';

interface ScoreDialProps {
  score: number;
  band: ReadinessBand;
  size?: number;
}

export function ScoreDial({ score, band, size = 84 }: ScoreDialProps) {
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div className="score__dial" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--c-surface-sunken)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={BAND_COLOR[band]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 0.5s ease' }}
        />
      </svg>
      <span className="score__value" style={{ color: BAND_COLOR[band] }}>
        {score}%
      </span>
    </div>
  );
}
