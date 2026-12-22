import { questionState } from '../../domain/workflow';
import { useMemo } from 'react';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { LinkButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { GuidedForm } from '../../components/GuidedForm';
import { AlertIcon } from '../../components/Icon';
import { Meter } from '../../components/Meter';
import { SourceList } from '../../components/SourceReference';
import { TrustLegend } from '../../components/TrustBadge';
import { TrustNote } from '../../components/TrustNote';
import { useActiveWorkflow } from '../../hooks/useActiveWorkflow';
import { useBridge } from '../../hooks/useBridge';
import type { PrefillContext } from '../../types';
import { worksheetProgress } from '../../workflows/cpt/progress';
import { CPT_SECTION_OFFSETS, CPT_WORKSHEET_SECTIONS } from '../../workflows/cpt/worksheet';
import './cptPrep.css';

export function CptPrepPage() {
  const { state, setWorksheetAnswer, toggleAdviserFlag, resolveQuestion } = useBridge();
  const { workflow } = useActiveWorkflow();

  const context: PrefillContext = useMemo(
    () => ({ profile: state.profile, internship: state.cpt.internship }),
    [state.profile, state.cpt.internship],
  );

  const progress = worksheetProgress(state.cpt.worksheet);
  const followUps = CPT_WORKSHEET_SECTIONS.flatMap((section) => section.questions).filter(
    (question) => {
      const item = questionState(state.cpt, question.id);
      return item.followUp === 'flagged' || item.response === 'uncertain';
    },
  );
  const questionCount = CPT_WORKSHEET_SECTIONS.reduce(
    (total, section) => total + section.questions.length,
    0,
  );

  return (
    <AppShell>
      <div className="container container--narrow">
        <PageHeader
          breadcrumb={<WorkflowBreadcrumb />}
          eyebrow="Prepare"
          title="CPT preparation worksheet"
          intro={`${questionCount} questions in three sections. Choose “Need help?” to review a question or flag it for your adviser.`}
        />

        <div className="stack-5">
          <div className="prep-notice">
            <AlertIcon size={18} className="prep-notice__icon" />
            <div>
              <p className="prep-notice__title">
                This is a preparation tool, not Cornell’s CPT form
              </p>
              <p className="prep-notice__body">
                Bridge does not submit your answers to Cornell. These are common preparation
                questions. <strong>Supporting</strong> items may be useful. Confirm official
                requirements with Cornell.
              </p>
            </div>
          </div>

          <details className="prep-key">
            <summary>Who confirms each answer?</summary>
            <Card variant="sunken">
              <TrustLegend />
            </Card>
          </details>
          {followUps.length > 0 && (
            <nav className="follow-ups" aria-label="Adviser follow-up">
              <h2>Flagged or uncertain answers</h2>
              {followUps.map((q) => (
                <a key={q.id} href={'#question-' + q.id}>
                  {q.label}
                </a>
              ))}
            </nav>
          )}

          <div className="prep-progress">
            <span className="prep-progress__label">Required questions</span>
            <span className="prep-progress__meter">
              <Meter
                value={progress.completed}
                max={progress.total}
                tone={progress.isComplete ? 'ok' : 'brand'}
                label="Worksheet progress"
              />
            </span>
            <span className="prep-progress__count" role="status" aria-atomic="true">
              {progress.completed} of {progress.total}
            </span>
          </div>

          <GuidedForm
            sections={CPT_WORKSHEET_SECTIONS}
            sectionOffsets={CPT_SECTION_OFFSETS}
            progress={state.cpt}
            context={context}
            onResolve={resolveQuestion}
            authorityLabel="Cornell"
            onChange={setWorksheetAnswer}
            onToggleFlag={toggleAdviserFlag}
          />

          <Card variant="sunken">
            <div className="row row--between row--wrap">
              <div>
                <h3 className="card__title" style={{ marginBottom: 4 }}>
                  {progress.isComplete
                    ? 'Your worksheet is complete'
                    : `${progress.total - progress.completed} required questions left`}
                </h3>
                <p className="small muted measure">
                  {progress.isComplete
                    ? 'Review your dashboard and discuss any open questions with your adviser.'
                    : 'Review your answers and flag questions for your adviser.'}
                </p>
              </div>
              <LinkButton to="/dashboard" variant="secondary" withArrow>
                See your summary
              </LinkButton>
            </div>
          </Card>

          <Card>
            <SourceList sources={workflow.sources} />
          </Card>

          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
