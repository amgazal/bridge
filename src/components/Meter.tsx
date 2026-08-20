interface MeterProps {
  value: number;
  max?: number;
  tone?: 'brand' | 'ok' | 'warn' | 'risk';
  label: string;
}

export function Meter({ value, max = 100, tone = 'brand', label }: MeterProps) {
  const percent = max === 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div
      className="meter"
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={`meter__fill${tone !== 'brand' ? ` meter__fill--${tone}` : ''}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
