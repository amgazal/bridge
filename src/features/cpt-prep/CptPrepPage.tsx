import { useMemo } from 'react';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { LinkButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { AlertIcon } from '../../components/Icon';
import { Meter } from '../../components/Meter';
import { TrustNote } from '../../components/TrustNote';
import { SECTION_QUESTION_OFFSETS, WORKSHEET_SECTIONS } from '../../data/worksheet';
import { useBridge } from '../../hooks/useBridge';
import type { PrefillContext } from '../../types';
import { worksheetProgress } from '../../utils/progress';
import { WorksheetQuestionField } from './WorksheetQuestionField';
import './cptPrep.css';

export function CptPrepPage() {
  const { state, setWorksheetAnswer, toggleAdviserFlag } = useBridge();

  const context: PrefillContext = useMemo(
    () => ({ profile: state.profile, internship: state.internship }),
    [state.profile, state.internship],
  );

  const progress = worksheetProgress(state.worksheet);

  return (
    <AppShell>
      <div className="container container--narrow">
        <PageHeader
          eyebrow="Prepare"
          title="CPT preparation worksheet"
          intro="Eleven questions, broken into three short sections. Every unfamiliar term has an explanation you can open, and Bridge prefills what it already knows."
        />

        <div className="stack-5">
          <div className="prep-notice">
            <AlertIcon size={18} className="prep-notice__icon" />
            <div>
              <p className="prep-notice__title">This is a preparation tool, not Cornell’s CPT form</p>
              <p className="prep-notice__body">
                Nothing you enter here is submitted anywhere. The purpose is to have every answer
                ready — and to know which questions you cannot answer alone — before you open
                Cornell’s official request. {' '}
                <strong>Bridge helps you prepare. Your university or international student adviser
                makes the official determination.</strong>
              </p>
            </div>
          </div>

          <div className="prep-progress">
            <span className="prep-progress__label">Worksheet progress</span>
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

          {WORKSHEET_SECTIONS.map((section, sectionIndex) => {
            const answered = section.questions.filter((q) => (state.worksheet[q.id] ?? '').trim())
              .length;

            return (
              <div className="prep-section" key={section.id}>
                <Card>
                  <div className="prep-section__head">
                    <h2 className="prep-section__title">{section.title}</h2>
                    <Badge tone={answered === section.questions.length ? 'ok' : 'neutral'}>
                      {answered} of {section.questions.length} answered
                    </Badge>
                  </div>
                  <p className="prep-section__description">{section.description}</p>

                  {section.questions.map((question, indexInSection) => {
                    return (
                      <WorksheetQuestionField
                        key={question.id}
                        question={question}
                        index={SECTION_QUESTION_OFFSETS[sectionIndex] + indexInSection}
                        value={state.worksheet[question.id] ?? ''}
                        context={context}
                        flagged={state.flaggedForAdviser.includes(question.id)}
                        onChange={(value) => setWorksheetAnswer(question.id, value)}
                        onToggleFlag={() => toggleAdviserFlag(question.id)}
                      />
                    );
                  })}
                </Card>
              </div>
            );
          })}

          <Card variant="sunken">
            <div className="row row--between row--wrap">
              <div>
                <h3 className="card__title" style={{ marginBottom: 4 }}>
                  {progress.isComplete
                    ? 'Your worksheet is complete'
                    : `${progress.total - progress.completed} questions left`}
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

          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
