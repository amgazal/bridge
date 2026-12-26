import { CalendarIcon } from './Icon';
import { Button } from './Button';
import { Card } from './Card';
import { RadioField } from './Form';
import { useBridge } from '../hooks/useBridge';
import { CPT, LINKS } from '../rules/cornell';
import type { CptWorkflowState } from '../types';
import { downloadCalendar } from '../utils/calendarFile';
import { toIso } from '../utils/dates';
import { formatDateLong } from '../utils/format';
import { applyByDate } from '../workflows/cpt/timing';

const External = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer noopener">
    {children}
    <span className="visually-hidden"> (opens in a new tab)</span>
  </a>
);

/** The last part of the worksheet: what to send, by when, and what happened. */
export function RequestChecklist() {
  const { state, setPlacementAgreementSigned, setRequest } = useBridge();
  const { placementAgreementSigned, request, internship } = state.cpt;
  const applyBy = applyByDate(state);
  const upcoming = applyBy !== null && applyBy >= toIso(new Date());

  return (
    <Card id="submit">
      <h2 className="guided-section__title">Send your request</h2>
      <p className="guided-section__description">
        You send this yourself, in Cornell’s{' '}
        <External href={LINKS.myStatus}>myStatus portal</External>. Bridge never sends anything.
      </p>

      {applyBy ? (
        <div className="deadline">
          <p>
            <strong>
              {upcoming ? `Send it by ${formatDateLong(applyBy)}` : 'Send it as soon as you can'}
            </strong>
            <br />
            <span className="muted">
              {upcoming
                ? `That’s ${CPT.leadBusinessDays} weekdays before you start. Go earlier if a university holiday falls in between.`
                : `The three-week mark was ${formatDateLong(applyBy)}. Ask your employer whether the start date can move.`}
            </span>
          </p>
          {upcoming ? (
            <Button
              variant="secondary"
              onClick={() =>
                downloadCalendar(
                  [
                    {
                      title: 'Send my CPT request to Cornell',
                      date: applyBy,
                      description: `Upload the offer letter and signed placement agreement in myStatus: ${LINKS.myStatus}`,
                    },
                    {
                      title: `Internship starts${internship.employer ? ` at ${internship.employer}` : ''}`,
                      date: internship.startDate,
                      description: 'Only start if your CPT I-20 has arrived.',
                    },
                  ],
                  'cpt-dates.ics',
                )
              }
            >
              <CalendarIcon size={16} />
              Add to calendar
            </Button>
          ) : null}
        </div>
      ) : null}

      <ol className="send-list">
        <li>
          <h3>Your offer letter, as a PDF</h3>
          <p>On company letterhead, with exact start and end dates.</p>
        </li>
        <li>
          <h3>Your placement agreement, as a PDF</h3>
          <p>
            Download <External href={LINKS.placementAgreement}>Cornell’s form</External>. You fill in
            section 1 and your adviser fills in section 3. Then collect signatures in this order:
            your employer, your adviser, you.
          </p>
          <label className="check-line">
            <input
              type="checkbox"
              checked={placementAgreementSigned}
              onChange={(event) => setPlacementAgreementSigned(event.target.checked)}
            />
            All three signatures are on it
          </label>
        </li>
      </ol>

      <RadioField
        label="Where is your request now?"
        value={request}
        onChange={(value) => setRequest(value as CptWorkflowState['request'])}
        options={[
          { value: 'preparing', label: 'I haven’t sent it yet' },
          { value: 'submitted', label: 'I’ve sent it and I’m waiting' },
          { value: 'approved', label: 'I have my new CPT I-20' },
        ]}
      />
    </Card>
  );
}
