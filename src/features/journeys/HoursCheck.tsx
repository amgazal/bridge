import { useState } from 'react';
import { Button } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { RadioField, TextField } from '../../components/Form';
import { checkHours, type Period } from '../../workflows/campus-job/hours';

const MAX_JOBS = 4;

/** Adds up every campus job, because the weekly limit covers all of them. */
export function HoursCheck() {
  const [jobs, setJobs] = useState(['']);
  const [period, setPeriod] = useState<Period>('term');
  const result = checkHours(jobs, period);

  return (
    <Card>
      <CardHeader title="Check your weekly hours" />
      <div className="stack-4">
        <RadioField
          label="When will you work these hours?"
          value={period}
          onChange={(value) => setPeriod(value as Period)}
          options={[
            { value: 'term', label: 'While classes are in session' },
            { value: 'break', label: 'During summer or winter break' },
          ]}
          inline
        />
        <div className="job-hours">
          {jobs.map((hours, index) => (
            <TextField
              key={index}
              label={jobs.length === 1 ? 'Hours per week' : `Job ${index + 1}, hours per week`}
              value={hours}
              inputMode="numeric"
              onChange={(value) =>
                setJobs((prev) =>
                  prev.map((item, i) => (i === index ? value.replace(/\D/g, '').slice(0, 2) : item)),
                )
              }
            />
          ))}
        </div>
        {jobs.length < MAX_JOBS ? (
          <p>
            <Button variant="secondary" size="sm" onClick={() => setJobs((prev) => [...prev, ''])}>
              Add another job
            </Button>
          </p>
        ) : null}
        <p className="answer" data-status={result.status} role="status">
          {result.message}
        </p>
      </div>
    </Card>
  );
}
