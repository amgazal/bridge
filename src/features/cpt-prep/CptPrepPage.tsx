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
  const { state, setWorksheetAnswer, toggleAdviserFlag } = useBridge();
  const { workflow } = useActiveWorkflow();

  const context: PrefillContext = useMemo(
    () => ({ profile: state.profile, internship: state.cpt.internship }),
    [state.profile, state.cpt.internship],
  );

  const progress = worksheetProgress(state.cpt.worksheet);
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
          intro={`${questionCount} questions in three short sections. Every question has a "Need help?" panel explaining what it means, why it is needed, where to find it, and who confirms it.`}
        />

        <div className="stack-5">
          <div className="prep-notice">
            <AlertIcon size={18} className="prep-notice__icon" />
            <div>
              <p className="prep-notice__title">
                This is a preparation tool, not Cornell’s CPT form
              </p>
              <p className="prep-notice__body">
                Nothing you enter here is submitted anywhere. Bridge cannot list Cornell’s official
                form fields — these are the questions students are commonly asked to answer.
                Questions marked <strong>Supporting</strong> are worth having ready, but Bridge does
                not claim Cornell requires them. Confirm the official requirements with Cornell.
              </p>
            </div>
          </div>

          <Card variant="sunken">
            <TrustLegend />
          </Card>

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
            <span className="prep-progress__count">
              {progress.completed} of {progress.total}
            </span>
          </div>

          <GuidedForm
            sections={CPT_WORKSHEET_SECTIONS}
            sectionOffsets={CPT_SECTION_OFFSETS}
            answers={state.cpt.worksheet}
            context={context}
            flagged={state.cpt.flaggedForAdviser}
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
                    ? 'Take this to your adviser meeting, then submit Cornell’s official request.'
                    : 'Your answers save automatically as you type. You can come back to this at any time.'}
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
