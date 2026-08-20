import { useMemo } from 'react';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge, type BadgeTone } from '../../components/Badge';
import { Card, CardHeader } from '../../components/Card';
import { CalendarIcon, PersonIcon } from '../../components/Icon';
import { TrustNote } from '../../components/TrustNote';
import { BAND_LABEL } from '../../data/readiness';
import { useBridge } from '../../hooks/useBridge';
import { daysUntil, formatDateLong, pluralize } from '../../utils/format';
import { getNextAction } from '../../utils/nextAction';
import { buildPathway } from '../../utils/pathway';
import {
  confirmationItems,
  internshipProgress,
  profileProgress,
  suppliedDates,
  worksheetProgress,
} from '../../utils/progress';
import { NextActionCard } from '../pathway/NextActionCard';
import { StatusCard } from './StatusCard';
import './dashboard.css';

const BAND_TONE: Record<string, BadgeTone> = {
  ready: 'ok',
  almost: 'warn',
  'needs-work': 'risk',
};

export function DashboardPage() {
  const { state } = useBridge();

  const profile = profileProgress(state);
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.worksheet);
  const analysis = state.offerLetter.analysis;

  const nextAction = useMemo(() => getNextAction(state), [state]);
  const stages = useMemo(() => buildPathway(state), [state]);
  const confirmations = useMemo(() => confirmationItems(state), [state]);
  const dates = suppliedDates(state);

  const stagesComplete = stages.filter((stage) => stage.status === 'complete').length;

  return (
    <AppShell>
      <div className="container">
        <PageHeader
          eyebrow="Dashboard"
          title={
            state.profile.major
              ? `${state.profile.major} · ${state.internship.employer || 'Internship'}`
              : 'Your CPT preparation'
          }
          intro="Everything Bridge knows about your situation, and the one thing to do next."
          aside={
            <Badge tone="neutral">
              {stagesComplete} of {stages.length} pathway stages complete
            </Badge>
          }
        />

        <div className="stack-5">
          <NextActionCard action={nextAction} />

          <div className="dashboard">
            <div className="stack-4">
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
                      ? `${state.internship.role} · ${state.internship.hoursPerWeek} hrs/week`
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
                          tone: analysis.band === 'ready' ? 'ok' : analysis.band === 'almost' ? 'warn' : 'risk',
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
                      ? 'Every question answered and ready for your adviser.'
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
                  footnote={`${worksheet.completed} of ${worksheet.total} questions`}
                  action={{ label: worksheet.completed > 0 ? 'Continue' : 'Start', to: '/cpt-prep' }}
                />
              </div>

              <Card>
                <CardHeader
                  title="Requires university confirmation"
                  action={<Badge tone="brand">{confirmations.length} items</Badge>}
                />
                <p className="small muted measure" style={{ marginBottom: 'var(--s-4)' }}>
                  Bridge cannot answer these. Bring them to your academic adviser or Cornell’s
                  international student services office — asking them together saves a round trip.
                </p>

                <div className="confirm-list">
                  {confirmations.map((item) => (
                    <div className="confirm-item" key={item.id}>
                      <span className="confirm-item__mark" aria-hidden="true">
                        <PersonIcon size={11} />
                      </span>
                      <div>
                        <p className="confirm-item__label">{item.label}</p>
                        <p className="confirm-item__reason">{item.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <div className="stack-4">
              <Card>
                <CardHeader title="Dates you supplied" />
                {dates.length === 0 ? (
                  <p className="small muted">
                    No dates yet. They will appear here once you complete your profile and internship
                    details.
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
                  These are the dates you entered. Cornell authorizes the dates on your official
                  document, which may differ.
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
                        ) : stage.requiresHumanApproval ? (
                          <Badge tone="neutral">Cornell decides</Badge>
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
