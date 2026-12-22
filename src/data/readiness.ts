import type { ReadinessBand } from '../types';

export const BAND_LABEL: Record<ReadinessBand, string> = {
  ready: 'All details found',
  almost: 'Almost ready',
  'needs-work': 'Needs work',
};

export const BAND_SUMMARY: Record<ReadinessBand, string> = {
  ready: 'All seven checks found evidence. Review the details with your adviser.',
  almost: 'Review any missing or unclear details with your employer.',
  'needs-work':
    'Several details are missing. It is much faster to fix them now than after your request is reviewed.',
};

export const BAND_COLOR: Record<ReadinessBand, string> = {
  ready: 'var(--c-ok)',
  almost: 'var(--c-warn)',
  'needs-work': 'var(--c-risk)',
};
