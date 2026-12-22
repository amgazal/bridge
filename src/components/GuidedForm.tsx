import { useCallback, useState } from 'react';
import { questionState } from '../domain/workflow';
import { Badge } from './Badge';
import { Card } from './Card';
import { DateField, RadioField, SelectField, TextAreaField, TextField } from './Form';
import { HelpDrawer } from './HelpDrawer';
import { InfoIcon, SparkIcon } from './Icon';
import { TrustBadge } from './TrustBadge';
import type {
  WorksheetProgress,
  AdviserQuestion,
  GuidedQuestion,
  GuidedSection,
  PrefillContext,
} from '../types';
import { truncate } from '../utils/format';

interface GuidedFormProps {
  sections: GuidedSection[];
  /** Continuous question numbering offset per section. */
  sectionOffsets: number[];
  progress: WorksheetProgress;
  context: PrefillContext;
  onResolve: (questionId: string) => void;
  authorityLabel: string;
  onChange: (questionId: string, value: string) => void;
  onToggleFlag: (questionId: string) => void;
}

/**
 * Renders a data-defined set of questions. Any workflow can supply sections and
 * get the same scannable layout, prefill behaviour, and help panel.
 */
export function GuidedForm({
  sections,
  sectionOffsets,
  progress,
  context,
  onResolve,
  authorityLabel,
  onChange,
  onToggleFlag,
}: GuidedFormProps) {
  const answers = progress.worksheet;
  const [helpFor, setHelpFor] = useState<GuidedQuestion | null>(null);
  const closeHelp = useCallback(() => setHelpFor(null), []);

  return (
    <>
      {sections.map((section, sectionIndex) => {
        const answered = section.questions.filter((q) => (answers[q.id] ?? '').trim()).length;

        return (
          <div className="guided-section" key={section.id}>
            <Card>
              <div className="guided-section__head">
                <h2 className="guided-section__title">{section.title}</h2>
                <Badge tone={answered === section.questions.length ? 'ok' : 'neutral'}>
                  {answered} of {section.questions.length} answered
                </Badge>
              </div>
              <p className="guided-section__description">{section.description}</p>

              {section.questions.map((question, indexInSection) => (
                <QuestionRow
                  key={question.id}
                  question={question}
                  index={sectionOffsets[sectionIndex] + indexInSection}
                  status={questionState(progress, question.id)}
                  value={answers[question.id] ?? ''}
                  context={context}
                  authorityLabel={authorityLabel}
                  onChange={(value) => onChange(question.id, value)}
                  onOpenHelp={() => setHelpFor(question)}
                />
              ))}
            </Card>
          </div>
        );
      })}

      {helpFor ? (
        <HelpDrawer
          open
          title={helpFor.label}
          guidance={helpFor.guidance}
          authorityLabel={authorityLabel}
          flagged={progress.flaggedForAdviser.includes(helpFor.id)}
          onResolve={
            questionState(progress, helpFor.id).response === 'answered'
              ? () => onResolve(helpFor.id)
              : undefined
          }
          onToggleFlag={() => onToggleFlag(helpFor.id)}
          onClose={closeHelp}
        />
      ) : null}
    </>
  );
}

interface QuestionRowProps {
  question: GuidedQuestion;
  status: AdviserQuestion;
  index: number;
  value: string;
  context: PrefillContext;
  authorityLabel: string;
  onChange: (value: string) => void;
  onOpenHelp: () => void;
}

function QuestionRow({
  question,
  status,
  index,
  value,
  context,
  authorityLabel,
  onChange,
  onOpenHelp,
}: QuestionRowProps) {
  const suggestion = question.prefill?.(context) ?? null;
  const canPrefill = Boolean(suggestion) && !value.trim();
  const isPrefilled = Boolean(suggestion) && value.trim() === suggestion?.trim();

  const shared = {
    label: question.label,
    value,
    onChange,
    helper: question.helper,
    placeholder: question.placeholder,
    prefillNote: isPrefilled ? question.prefillSource : null,
  };

  return (
    <div className="guided-question" id={'question-' + question.id} tabIndex={-1}>
      <div className="guided-question__head">
        <span className="guided-question__index">
          {String(index + 1).padStart(2, '0')}
          {question.necessity === 'supporting' ? (
            <span className="guided-question__supporting"> · Supporting</span>
          ) : null}
        </span>
        <div className="guided-question__badges">
          {question.needsAuthorityConfirmation ? (
            <TrustBadge level="authority-confirms" authority={authorityLabel} />
          ) : null}
          {status.followUp === 'flagged' && <Badge tone="warn">Flagged</Badge>}
          {status.followUp === 'resolved' && <Badge tone="ok">Discussion resolved</Badge>}
          {status.response === 'uncertain' ? (
            <Badge tone="warn">Uncertain</Badge>
          ) : status.response === 'answered' ? (
            <Badge tone="ok" dot>
              Answered
            </Badge>
          ) : (
            <Badge tone="neutral">{question.required ? 'Not answered' : 'Optional'}</Badge>
          )}
        </div>
      </div>

      {question.type === 'textarea' ? (
        <TextAreaField {...shared} rows={3} />
      ) : question.type === 'radio' ? (
        <RadioField
          label={question.label}
          value={value}
          onChange={onChange}
          helper={question.helper}
          options={question.options ?? []}
          prefillNote={isPrefilled ? question.prefillSource : null}
        />
      ) : question.type === 'select' ? (
        <SelectField {...shared} options={question.options ?? []} />
      ) : question.type === 'date' ? (
        <DateField {...shared} />
      ) : (
        <TextField {...shared} />
      )}

      <div className="guided-question__actions">
        <button
          type="button"
          className="guided-question__help"
          aria-haspopup="dialog"
          aria-label={'Need help? ' + question.label}
          onClick={(event) => {
            event.currentTarget.focus();
            onOpenHelp();
          }}
        >
          <InfoIcon size={13} />
          Need help?
        </button>

        {canPrefill ? (
          <button
            type="button"
            className="guided-question__prefill"
            onClick={() => onChange(suggestion!)}
          >
            <SparkIcon size={12} className="guided-question__prefill-icon" />
            <span>
              Use “{truncate(suggestion!, 40)}” from {question.prefillSource}
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
