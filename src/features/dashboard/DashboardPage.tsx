import { currentAnalysis } from '../../domain/workflow';
import { useMemo } from 'react';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { Badge, type BadgeTone } from '../../components/Badge';
import { LinkButton } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { AlertIcon, CalendarIcon, CheckIcon, PersonIcon } from '../../components/Icon';
import { Meter } from '../../components/Meter';
import { NextActionCard } from '../../components/NextAction';
import { TrustBadge } from '../../components/TrustBadge';
import { TrustNote } from '../../components/TrustNote';
import { BAND_LABEL } from '../../data/readiness';
import { ReminderPanel } from './ReminderPanel';
import { useActiveWorkflow } from '../../hooks/useActiveWorkflow';
import { useBridge } from '../../hooks/useBridge';
import { daysUntil, formatDateLong, pluralize } from '../../utils/format';
import {
  internshipProgress,
  profileProgress,
  suppliedDates,
  worksheetProgress,
} from '../../workflows/cpt/progress';
import { findAuthority, resolveNextAction, resolveStages } from '../../workflows/types';
import { StatusCard } from './StatusCard';
import './dashboard.css';

const BAND_TONE: Record<string, BadgeTone> = {
  ready: 'ok',
  almost: 'warn',
  'needs-work': 'risk',
};

export function DashboardPage() {
  const { state } = useBridge();
  const { workflow } = useActiveWorkflow();

  const stages = useMemo(() => resolveStages(workflow, state), [workflow, state]);
  const nextAction = useMemo(() => resolveNextAction(workflow, state), [workflow, state]);

  const engine = workflow.engine;
  const progress = engine?.progress(state);
  const blockers = engine?.blockers(state) ?? [];
  const checked = engine?.checked(state) ?? [];
  const authorityItems = engine?.authorityItems(state) ?? [];

  // CPT-specific readings. A future workflow supplies its own status cards.
  const isCpt = workflow.id === 'cpt';
  const profile = profileProgress(state);
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.cpt.worksheet);
  const analysis = currentAnalysis(state.cpt);
  const dates = suppliedDates(state);

  return (
    <AppShell>
      <div className="container">
        <PageHeader
          breadcrumb={<WorkflowBreadcrumb />}
          eyebrow="Dashboard"
          title={
            state.profile.major
              ? `${state.profile.major} · ${state.cpt.internship.employer || workflow.navTitle}`
              : workflow.title
          }

          aside={
            progress ? (
              <Badge tone="neutral">{progress.label}</Badge>
            ) : (
              <Badge tone="brand">Preview</Badge>
            )
          }
        />

        <div className="stack-5">
          {/* 1 — Your next action */}
          {nextAction ? <NextActionCard action={nextAction} workflow={workflow} /> : null}

          <div className="dashboard-priorities">
            <Card>
              <div className="journey-summary">
                <div className="journey-summary__text">
                  <p className="eyebrow">Current journey</p>
                  <h2 className="journey-summary__title">{workflow.title}</h2>
                </div>
                <div className="journey-summary__progress">
                  {progress ? (
                    <>
                      <div className="row row--between" style={{ marginBottom: 'var(--s-2)' }}>
                        <span className="small muted">Preparation steps</span>
                        <span className="small" style={{ fontWeight: 600 }}>
                          {progress.completed} / {progress.total}
                        </span>
                      </div>
                      <Meter
                        value={progress.completed}
                        max={progress.total}
                        tone={progress.completed === progress.total ? 'ok' : 'brand'}
                        label="Journey progress"
                      />
                    </>
                  ) : null}
                  <LinkButton
                    to="/journeys"
                    variant="ghost"
                    size="sm"
                    className="journey-summary__change"
                  >
                    Change journey
                  </LinkButton>
                </div>
              </div>
            </Card>

            {/* 4 — Blocking issues */}
            <Card>
              <CardHeader
                title="Blocking issues"
                action={
                  blockers.length ? (
                    <Badge tone="warn" dot>
                      {blockers.length}
                    </Badge>
                  ) : (
                    <Badge tone="ok" dot>
                      None
                    </Badge>
                  )
                }
              />
              {blockers.length === 0 ? (
                <p className="small muted">
                  Nothing is blocking you right now. Follow your next action above.
                </p>
              ) : (
                <div className="confirm-list">
                  {blockers.map((item) => (
                    <div className="confirm-item" key={item.label}>
                      <span
                        className="confirm-item__mark confirm-item__mark--warn"
                        aria-hidden="true"
                      >
                        <AlertIcon size={11} />
                      </span>
                      <div>
                        <p className="confirm-item__label">{item.label}</p>
                        <p className="confirm-item__reason">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
          {isCpt ? <ReminderPanel /> : null}
          {isCpt ? (
            <div className="status-grid">
              <StatusCard
                title="Student profile"
                subtitle={
                  profile.isComplete
                    ? `${state.profile.university} · ${state.profile.immigrationStatus}`
                    : 'Some details are still missing.'
                }
                badge={
                  profile.isComplete
                    ? { tone: 'ok', label: 'Complete' }
                    : { tone: 'warn', label: 'Incomplete' }
                }
                meter={{
                  value: profile.completed,
                  max: profile.total,
                  tone: profile.isComplete ? 'ok' : 'warn',
                }}
                footnote={`${profile.completed} of ${profile.total} fields`}
                action={{ label: profile.isComplete ? 'Review' : 'Finish', to: '/profile' }}
              />

              <StatusCard
                title="Internship information"
                subtitle={
                  internship.isComplete
                    ? `${state.cpt.internship.role} · ${state.cpt.internship.hoursPerWeek} hrs/week`
                    : internship.missingLabels.slice(0, 2).join(', ') || 'Not started.'
                }
                badge={
                  internship.isComplete
                    ? { tone: 'ok', label: 'Complete' }
                    : { tone: 'warn', label: 'Incomplete' }
                }
                meter={{
                  value: internship.completed,
                  max: internship.total,
                  tone: internship.isComplete ? 'ok' : 'warn',
                }}
                footnote={`${internship.completed} of ${internship.total} fields`}
                action={{ label: internship.isComplete ? 'Review' : 'Finish', to: '/internship' }}
              />

              <StatusCard
                title="Offer letter readiness"
                subtitle={
                  analysis
                    ? `${BAND_LABEL[analysis.band]} — ${analysis.presentCount} of ${analysis.checks.length} items found.`
                    : 'You have not checked your offer letter yet.'
                }
                badge={
                  analysis
                    ? { tone: BAND_TONE[analysis.band], label: `${analysis.score}%` }
                    : { tone: 'neutral', label: 'Not checked' }
                }
                meter={
                  analysis
                    ? {
                        value: analysis.score,
                        max: 100,
                        tone:
                          analysis.band === 'ready'
                            ? 'ok'
                            : analysis.band === 'almost'
                              ? 'warn'
                              : 'risk',
                      }
                    : undefined
                }
                footnote={
                  analysis && analysis.missingCount + analysis.unclearCount > 0
                    ? `${pluralize(analysis.missingCount + analysis.unclearCount, 'item')} to fix`
                    : analysis
                      ? 'Nothing outstanding'
                      : 'Takes about a minute'
                }
                action={{ label: analysis ? 'Review' : 'Check now', to: '/offer-letter' }}
              />

              <StatusCard
                title="CPT preparation"
                subtitle={
                  worksheet.isComplete
                    ? 'Every required question answered.'
                    : worksheet.missingLabels[0]
                      ? `Next: ${worksheet.missingLabels[0]}`
                      : 'Not started.'
                }
                badge={
                  worksheet.isComplete
                    ? { tone: 'ok', label: 'Complete' }
                    : worksheet.completed > 0
                      ? { tone: 'warn', label: 'In progress' }
                      : { tone: 'neutral', label: 'Not started' }
                }
                meter={{
                  value: worksheet.completed,
                  max: worksheet.total,
                  tone: worksheet.isComplete ? 'ok' : 'brand',
                }}
                footnote={`${worksheet.completed} of ${worksheet.total} required`}
                action={{ label: worksheet.completed > 0 ? 'Continue' : 'Start', to: '/cpt-prep' }}
              />
            </div>
          ) : null}

          <div className="dashboard">
            <div className="stack-4">
              {/* 5 — What Bridge checked */}
              <Card>
                <CardHeader
                  title="What Bridge checked"
                  action={<TrustBadge level="bridge-checked" />}
                />
                <p className="small muted measure" style={{ marginBottom: 'var(--s-4)' }}>
                  Things Bridge could inspect, organize, or compare against a known requirement.
                  None of this is an official determination.
                </p>
                {checked.length === 0 ? (
                  <p className="small muted">
                    Nothing checked yet. Run the offer letter checker to give Bridge something to
                    work with.
                  </p>
                ) : (
                  <div className="confirm-list">
                    {checked.map((item) => (
                      <div className="confirm-item" key={item.label}>
                        <span
                          className="confirm-item__mark confirm-item__mark--ok"
                          aria-hidden="true"
                        >
                          <CheckIcon size={11} />
                        </span>
                        <div>
                          <p className="confirm-item__label">{item.label}</p>
                          <p className="confirm-item__reason">{item.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* 6 — What an authority must confirm */}
              <Card>
                <CardHeader
                  title="What an authority must confirm"
                  action={<Badge tone="warn">{authorityItems.length} items</Badge>}
                />
                <p className="small muted measure" style={{ marginBottom: 'var(--s-4)' }}>
                  Bridge cannot answer these. Bring them to your academic adviser or Cornell’s
                  international student services office — asking them together saves a round trip.
                </p>
                <div className="confirm-list">
                  {authorityItems.map((item) => {
                    const authority = findAuthority(workflow, item.authorityId);
                    return (
                      <div className="confirm-item" key={item.label}>
                        <span className="confirm-item__mark" aria-hidden="true">
                          <PersonIcon size={11} />
                        </span>
                        <div>
                          <p className="confirm-item__label">{item.label}</p>
                          <p className="confirm-item__reason">{item.detail}</p>
                          {authority ? (
                            <p className="confirm-item__authority">{authority.label}</p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>

            <div className="stack-4">
              <Card>
                <CardHeader
                  title="Dates you supplied"
                  action={<TrustBadge level="student-provided" />}
                />
                {dates.length === 0 ? (
                  <p className="small muted">
                    No dates yet. They will appear here once you complete your profile and
                    internship details.
                  </p>
                ) : (
                  <div>
                    {dates.map((date) => {
                      const days = daysUntil(date.value);
                      return (
                        <div className="date-row" key={date.label}>
                          <span className="date-row__label">
                            <CalendarIcon
                              size={13}
                              style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }}
                            />
                            {date.label}
                          </span>
                          <span className="date-row__value">
                            {formatDateLong(date.value)}
                            {days !== null ? (
                              <span className="date-row__relative">
                                {days > 0
                                  ? `in ${pluralize(days, 'day')}`
                                  : days === 0
                                    ? 'today'
                                    : `${pluralize(Math.abs(days), 'day')} ago`}
                              </span>
                            ) : null}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="micro muted" style={{ marginTop: 'var(--s-4)' }}>
                  These are the dates you entered. Cornell authorizes the dates on your updated
                  I-20, which may differ.
                </p>
              </Card>

              <Card>
                <CardHeader title="Where you are" />
                <div className="data-list">
                  {stages.map((stage) => (
                    <div className="data-list__row" key={stage.id}>
                      <span className="data-list__label">{stage.title}</span>
                      <span className="data-list__value">
                        {stage.status === 'complete' ? (
                          <Badge tone="ok" dot>
                            Done
                          </Badge>
                        ) : stage.status === 'current' ? (
                          <Badge tone="brand">Current</Badge>
                        ) : stage.status === 'needs-attention' ? (
                          <Badge tone="warn" dot>
                            Attention
                          </Badge>
                        ) : stage.requiresAuthorityDecision ? (
                          <Badge tone="neutral">
                            {findAuthority(workflow, stage.authorityId)?.shortLabel ?? 'Authority'}{' '}
                            decides
                          </Badge>
                        ) : (
                          <Badge tone="neutral">Upcoming</Badge>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              <TrustNote />
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
