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

/**
 * A compact status tile. The badge sits on its own row above the title so the
 * card stays legible at narrow grid widths instead of wrapping every line.
 */
export function StatusCard({ title, subtitle, badge, meter, footnote, action }: StatusCardProps) {
  return (
    <Card>
      <div className="status-card__badge">
        <Badge tone={badge.tone} dot={badge.tone !== 'neutral'}>
          {badge.label}
        </Badge>
      </div>

      <p className="status-card__title">{title}</p>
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
