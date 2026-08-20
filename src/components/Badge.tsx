import type { ReactNode } from 'react';
import type { CheckStatus, StageStatus } from '../types';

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

const STAGE_TONE: Record<StageStatus, BadgeTone> = {
  complete: 'ok',
  current: 'brand',
  upcoming: 'neutral',
  'needs-attention': 'warn',
};

const STAGE_LABEL: Record<StageStatus, string> = {
  complete: 'Completed',
  current: 'Current',
  upcoming: 'Upcoming',
  'needs-attention': 'Needs attention',
};

export function StageStatusBadge({ status }: { status: StageStatus }) {
  return <Badge tone={STAGE_TONE[status]}>{STAGE_LABEL[status]}</Badge>;
}
