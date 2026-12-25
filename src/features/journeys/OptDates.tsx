import { useState } from 'react';
import { Button } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { DateField } from '../../components/Form';
import { CalendarIcon } from '../../components/Icon';
import { useBridge } from '../../hooks/useBridge';
import { downloadCalendar } from '../../utils/calendarFile';
import { toIso } from '../../utils/dates';
import { formatDateLong, parseIsoDate } from '../../utils/format';
import { optDates, optStatus } from '../../workflows/opt/dates';

/** The OPT dates that follow from a program end date and an OPT I-20. */
export function OptDates() {
  const { state } = useBridge();
  const [endDate, setEndDate] = useState(state.profile.expectedGraduation);
  const [i20Date, setI20Date] = useState('');
  const valid = parseIsoDate(endDate) !== null;
  const dates = valid ? optDates(endDate, parseIsoDate(i20Date) ? i20Date : null) : null;

  return (
    <Card>
      <CardHeader title="Work out your dates" />
      <div className="form-grid">
        <DateField
          label="Program end date on your I-20"
          helper="Not your ceremony or your last exam."
          value={endDate}
          onChange={setEndDate}
        />
        <DateField
          label="Date your OPT I-20 was issued"
          helper="Leave this empty if you don’t have it yet."
          value={i20Date}
          onChange={setI20Date}
          optional
        />
      </div>

      <div aria-live="polite">
        {dates ? (
          <>
            <p className="answer">{optStatus(dates, toIso(new Date()))}</p>
            <dl className="date-list">
              <div>
                <dt>First day USCIS can receive your application</dt>
                <dd>{formatDateLong(dates.opens)}</dd>
              </div>
              <div>
                <dt>Last day USCIS can receive it</dt>
                <dd>{formatDateLong(dates.closes)}</dd>
              </div>
              <div>
                <dt>OPT start date you can choose</dt>
                <dd>
                  {formatDateLong(dates.earliestStart)} to {formatDateLong(dates.latestStart)}
                </dd>
              </div>
            </dl>
            <p className="small muted">
              {i20Date
                ? 'The last day is the earlier of two limits: 30 days after your OPT I-20, or 60 days after your program ends.'
                : 'Once you have your OPT I-20 you’ll have 30 days to file, so the last day may be sooner than this.'}{' '}
              PhD students may count from the end of their registered status instead. Confirm your
              dates with International Services.
            </p>
            <p className="actions-row">
              <Button
                variant="secondary"
                onClick={() =>
                  downloadCalendar(
                    [
                      {
                        title: 'First day to apply for OPT',
                        date: dates.opens,
                        description: 'Request your OPT I-20 in myStatus, then file Form I-765.',
                      },
                      {
                        title: 'Last day for USCIS to receive my OPT application',
                        date: dates.closes,
                        description: 'Do not leave it this late. Confirm this date with International Services.',
                      },
                    ],
                    'opt-dates.ics',
                  )
                }
              >
                <CalendarIcon size={16} />
                Add to calendar
              </Button>
            </p>
          </>
        ) : (
          <p className="muted">Enter your program end date to see your dates.</p>
        )}
      </div>
    </Card>
  );
}
