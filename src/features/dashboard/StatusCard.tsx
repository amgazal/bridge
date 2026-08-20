import { Badge, type BadgeTone } from '../../components/Badge';
import { LinkButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { Meter } from '../../components/Meter';

interface StatusCardProps {
  title: string;
  subtitle: string;
  badge: { tone: BadgeTone; label: string };
  meter?: { value: number; max: number; tone: 'brand' | 'ok' | 'warn' | 'risk' };
  footnote?: string;
  action: { label: string; to: string };
}

export function StatusCard({
  title,
  subtitle,
  badge,
  meter,
  footnote,
  action,
}: StatusCardProps) {
  return (
    <Card>
      {/* The badge shares a row with the title only, so the subtitle keeps the
          full card width instead of being squeezed into a narrow column. */}
      <div className="status-card__head">
        <p className="status-card__title">{title}</p>
        <Badge tone={badge.tone} dot={badge.tone !== 'neutral'}>
          {badge.label}
        </Badge>
      </div>
      <p className="status-card__subtitle">{subtitle}</p>

      {meter ? (
        <Meter value={meter.value} max={meter.max} tone={meter.tone} label={`${title} progress`} />
      ) : null}

      <div className="status-card__footer">
        <span>{footnote}</span>
        <LinkButton to={action.to} variant="ghost" size="sm">
          {action.label}
        </LinkButton>
      </div>
    </Card>
  );
}
