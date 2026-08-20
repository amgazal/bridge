import type { ReadinessBand } from '../types';

export const BAND_LABEL: Record<ReadinessBand, string> = {
  ready: 'Ready to use',
  almost: 'Almost ready',
  'needs-work': 'Needs work',
};

export const BAND_SUMMARY: Record<ReadinessBand, string> = {
  ready: 'Every item Cornell will look for appears in this letter. Keep a copy of it.',
  almost: 'Most of what you need is here. Send one email to your employer and this is done.',
  'needs-work':
    'Several details are missing. It is much faster to fix them now than after your request is reviewed.',
};

export const BAND_COLOR: Record<ReadinessBand, string> = {
  ready: 'var(--c-ok)',
  almost: 'var(--c-warn)',
  'needs-work': 'var(--c-risk)',
};
