import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { Button } from '../../components/Button';
import { RulesChecked } from '../../components/RulesNotice';
import { OFFER_CHECK_BY_ID, inSentence } from '../../data/offerCheckDefinitions';
import { useBridge } from '../../hooks/useBridge';
import { LINKS } from '../../rules/cornell';
import { formatDateLong } from '../../utils/format';
import { applyByDate, timingFindings } from '../../workflows/cpt/timing';
import { CPT_WORKSHEET_SECTIONS } from '../../workflows/cpt/worksheet';
import './summary.css';

const BLANK = 'Not answered yet';

/** One printable page to bring to an adviser meeting. */
export function SummaryPage() {
  const { state } = useBridge();
  const { internship, worksheet, offerLetter, flaggedForAdviser } = state.cpt;
  const applyBy = applyByDate(state);
  const findings = timingFindings(state);
  const gaps = offerLetter.analysis?.checks.filter((check) => check.status !== 'present') ?? [];
  const questions = CPT_WORKSHEET_SECTIONS.flatMap((section) => section.questions);
  const flagged = questions.filter((question) => flaggedForAdviser.includes(question.id));

  const facts: [string, string][] = [
    ['Program', [state.profile.major, state.profile.university].filter(Boolean).join(', ')],
    ['Employer', internship.employer],
    ['Role', internship.role],
    [
      'Dates',
      internship.startDate && internship.endDate
        ? `${formatDateLong(internship.startDate)} to ${formatDateLong(internship.endDate)}`
        : '',
    ],
    ['Hours', internship.hoursPerWeek ? `${internship.hoursPerWeek} per week` : ''],
    ['Send request by', applyBy ? formatDateLong(applyBy) : ''],
  ];

  return (
    <AppShell>
      <div className="container container--narrow summary">
        <PageHeader
          breadcrumb={<WorkflowBreadcrumb />}
          title="Summary for your adviser"
          intro="Print this or save it as a PDF, and bring it to your meeting."
          aside={
            <Button className="no-print" onClick={() => window.print()}>
              Print or save as PDF
            </Button>
          }
        />

        <section>
          <h2>The internship</h2>
          <dl className="summary__facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || BLANK}</dd>
              </div>
            ))}
          </dl>
        </section>

        {findings.length > 0 || gaps.length > 0 || flagged.length > 0 ? (
          <section>
            <h2>To ask about</h2>
            <ul className="summary__asks">
              {findings.map((finding) => (
                <li key={finding.id}>
                  <strong>{finding.label}.</strong> {finding.detail}
                </li>
              ))}
              {gaps.map((gap) => (
                <li key={gap.id}>
                  <strong>Offer letter, {inSentence(OFFER_CHECK_BY_ID[gap.id].label)}.</strong>{' '}
                  {gap.note}
                </li>
              ))}
              {flagged.map((question) => (
                <li key={question.id}>
                  <strong>{question.label}</strong> I flagged this one to talk about.
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {CPT_WORKSHEET_SECTIONS.map((section) => (
          <section key={section.id}>
            <h2>{section.title}</h2>
            <dl className="summary__answers">
              {section.questions.map((question) => {
                const raw = worksheet[question.id]?.trim() ?? '';
                const answer = question.options?.find((option) => option.value === raw)?.label ?? raw;
                return (
                  <div key={question.id}>
                    <dt>{question.label}</dt>
                    <dd className={answer ? undefined : 'muted'}>{answer || BLANK}</dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}

        <section>
          <p className="small muted">
            These are the student’s own notes, prepared with Bridge. This isn’t a Cornell form. The
            official request is made in myStatus: {LINKS.myStatus}
          </p>
          <RulesChecked />
        </section>
      </div>
    </AppShell>
  );
}
