import { Badge } from '../../components/Badge';
import { Disclosure } from '../../components/Disclosure';
import {
  DateField,
  RadioField,
  SelectField,
  TextAreaField,
  TextField,
} from '../../components/Form';
import { PersonIcon, SparkIcon } from '../../components/Icon';
import type { PrefillContext, WorksheetQuestion } from '../../types';
import { truncate } from '../../utils/format';

interface Props {
  question: WorksheetQuestion;
  index: number;
  value: string;
  context: PrefillContext;
  flagged: boolean;
  onChange: (value: string) => void;
  onToggleFlag: () => void;
}

export function WorksheetQuestionField({
  question,
  index,
  value,
  context,
  flagged,
  onChange,
  onToggleFlag,
}: Props) {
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
    <div className="question">
      <div className="question__head">
        <span className="question__index">Question {String(index + 1).padStart(2, '0')}</span>
        <div className="row" style={{ gap: 'var(--s-2)' }}>
          {question.needsUniversityConfirmation ? (
            <Badge tone="brand">Cornell confirms this</Badge>
          ) : null}
          {value.trim() ? (
            <Badge tone="ok" dot>
              Answered
            </Badge>
          ) : (
            <Badge tone="neutral">Not answered</Badge>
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

      {canPrefill ? (
        <button
          type="button"
          className="question__use-prefill"
          onClick={() => onChange(suggestion!)}
        >
          <SparkIcon size={12} className="question__use-prefill-icon" />
          <span>
            Use “{truncate(suggestion!, 48)}” from {question.prefillSource}
          </span>
        </button>
      ) : null}

      <div className="question__guidance">
        <Disclosure label="What does this mean?">{question.guidance.whatItMeans}</Disclosure>
        <Disclosure label="Why is this needed?">{question.guidance.whyNeeded}</Disclosure>
        <Disclosure label="Where do I find this information?">
          {question.guidance.whereToFind}
        </Disclosure>
        <Disclosure label="Does someone at Cornell need to confirm this?">
          {question.guidance.cornellConfirmation ? (
            <>
              <span className="question__confirm">
                <PersonIcon size={15} className="question__confirm-icon" />
                <span>
                  <strong>Yes.</strong> {question.guidance.cornellConfirmation}
                </span>
              </span>
              <label className="question__flag">
                <input type="checkbox" checked={flagged} onChange={onToggleFlag} />
                Flag this to raise with my adviser
              </label>
            </>
          ) : (
            <>
              No — you can answer this one yourself from your offer letter and your own records.
              <label className="question__flag">
                <input type="checkbox" checked={flagged} onChange={onToggleFlag} />
                Flag this to raise with my adviser anyway
              </label>
            </>
          )}
        </Disclosure>
      </div>
    </div>
  );
}
