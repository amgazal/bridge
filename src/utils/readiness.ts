import type { CheckStatus, ReadinessBand } from '../types/index.ts';

export const ANALYSIS_VERSIONS = { contractVersion: 2, implementationVersion: 2 } as const;

/** Counts describe document completeness only. An unclear item always needs review. */
export function readiness(checks: readonly { status: CheckStatus }[]) {
  const count = (status: CheckStatus) => checks.filter((check) => check.status === status).length;
  const presentCount = count('present');
  const unclearCount = count('unclear');
  const missingCount = count('missing');
  const score = checks.length
    ? Math.round((100 * (presentCount + unclearCount / 2)) / checks.length)
    : 0;
  const band: ReadinessBand =
    checks.length && presentCount === checks.length
      ? 'ready'
      : score >= 60
        ? 'almost'
        : 'needs-work';
  return { score, band, presentCount, unclearCount, missingCount };
}
