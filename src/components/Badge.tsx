import type { ReactNode } from 'react';
import type { CheckStatus } from '../types';

export type BadgeTone = 'neutral' | 'ok' | 'warn' | 'risk' | 'brand';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  dot?: boolean;
}

export function Badge({ tone = 'neutral', children, dot }: BadgeProps) {
  return (
    <span className={`badge badge--${tone}`}>
      {dot ? <span className="badge__dot" /> : null}
      {children}
    </span>
  );
}

const CHECK_TONE: Record<CheckStatus, BadgeTone> = {
  present: 'ok',
  unclear: 'warn',
  missing: 'risk',
};

const CHECK_LABEL: Record<CheckStatus, string> = {
  present: 'Present',
  unclear: 'Unclear',
  missing: 'Missing',
};

export function CheckStatusBadge({ status }: { status: CheckStatus }) {
  return (
    <Badge tone={CHECK_TONE[status]} dot>
      {CHECK_LABEL[status]}
    </Badge>
  );
}
