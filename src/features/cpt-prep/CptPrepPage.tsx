import { useMemo } from 'react';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { LinkButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { GuidedForm } from '../../components/GuidedForm';
import { AlertIcon } from '../../components/Icon';
import { Meter } from '../../components/Meter';
import { SourceList } from '../../components/SourceReference';
import { RequestChecklist } from '../../components/RequestChecklist';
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
          title="Prepare your answers"
          intro={`${questionCount} questions. “Need help?” explains what each one means, why it matters, and who confirms it.`}
        />

        <div className="stack-5">
          <div className="prep-notice">
            <AlertIcon size={18} className="prep-notice__icon" />
            <div>
              <p className="prep-notice__title">
                This isn’t Cornell’s form
              </p>
              <p className="prep-notice__body">
                These are the questions students are usually asked, so you can work out your answers
                first. Nothing here is sent anywhere. Questions marked <strong>Supporting</strong> are
                good to have ready but may not be required.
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

          <div className="row row--between row--wrap">
            <p className="muted">Your answers save as you type.</p>
            <LinkButton to="/summary" variant="secondary">
              See the summary for your adviser
            </LinkButton>
          </div>

          <RequestChecklist />

          <Card>
            <SourceList sources={workflow.sources} />
          </Card>

          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
