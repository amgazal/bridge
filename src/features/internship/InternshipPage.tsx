import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Button, LinkButton } from '../../components/Button';
import {
  DateField,
  FormActions,
  FormGrid,
  FormRow,
  RadioField,
  SelectField,
  TextAreaField,
  TextField,
} from '../../components/Form';
import { InfoIcon } from '../../components/Icon';
import { StepProgress } from '../../components/StepProgress';
import { US_STATES } from '../../data/options';
import { useBridge } from '../../hooks/useBridge';
import { useFormState } from '../../hooks/useFormState';
import type { InternshipInfo } from '../../types';
import { validateInternship } from '../../utils/validation';
import { SETUP_STEPS } from '../onboarding/steps';
import '../onboarding/onboarding.css';

export function InternshipPage() {
  const { state, saveInternship } = useBridge();
  const navigate = useNavigate();

  const validate = useCallback((values: InternshipInfo) => validateInternship(values), []);
  const { values, errors, setField, submit } = useFormState(state.cpt.internship, validate);

  const noOfferLetter = values.offerLetterReceived === 'no';

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <div className="setup__steps">
          <StepProgress steps={SETUP_STEPS} currentId="internship" />
        </div>

        <PageHeader
          eyebrow="Step 3 of 3"
          title="About the internship"
          intro="Copy these from your offer letter where you can. Bridge checks them against the letter in the next step."
        />

        <form
          className="form-card"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit((valid) => {
              saveInternship(valid);
              navigate('/pathway');
            });
          }}
        >
          <div className="form-card__section">
            <p className="form-card__section-title">The role</p>
            <p className="form-card__section-note">
              Use the employer’s legal name as it appears on the letter, not the brand name.
            </p>
            <FormGrid>
              <TextField
                label="Employer"
                value={values.employer}
                onChange={(value) => setField('employer', value)}
                placeholder="Example: Northwind Analytics"
                error={errors.employer}
              />
              <TextField
                label="Role"
                value={values.role}
                onChange={(value) => setField('role', value)}
                placeholder="Example: Data Analytics Intern"
                error={errors.role}
              />
            </FormGrid>
          </div>

          <div className="form-card__section">
            <p className="form-card__section-title">Employer U.S. address</p>
            <p className="form-card__section-note">
              The physical site where you will work. If the internship is remote, ask your employer
              which address they want listed — then confirm it with Cornell.
            </p>
            <FormGrid>
              <FormRow>
                <TextField
                  label="Street address"
                  value={values.addressStreet}
                  onChange={(value) => setField('addressStreet', value)}
                  placeholder="Example: 240 Congress Street, Suite 500"
                  error={errors.addressStreet}
                  autoComplete="off"
                />
              </FormRow>
              <FormRow>
                <div className="address-grid">
                  <TextField
                    label="City"
                    value={values.addressCity}
                    onChange={(value) => setField('addressCity', value)}
                    error={errors.addressCity}
                  />
                  <SelectField
                    label="State"
                    value={values.addressState}
                    onChange={(value) => setField('addressState', value)}
                    options={US_STATES.map((code) => ({ value: code, label: code }))}
                    placeholder="—"
                    error={errors.addressState}
                  />
                  <TextField
                    label="ZIP code"
                    value={values.addressZip}
                    onChange={(value) => setField('addressZip', value.replace(/[^\d-]/g, '').slice(0, 10))}
                    inputMode="numeric"
                    error={errors.addressZip}
                  />
                </div>
              </FormRow>
            </FormGrid>
          </div>

          <div className="form-card__section">
            <p className="form-card__section-title">Dates and hours</p>
            <p className="form-card__section-note">
              These have to match your offer letter exactly. Authorization covers one specific date
              range.
            </p>
            <FormGrid>
              <DateField
                label="Internship start date"
                value={values.startDate}
                onChange={(value) => setField('startDate', value)}
                error={errors.startDate}
              />
              <DateField
                label="Internship end date"
                value={values.endDate}
                onChange={(value) => setField('endDate', value)}
                min={values.startDate || undefined}
                error={errors.endDate}
              />
              <TextField
                label="Hours per week"
                value={values.hoursPerWeek}
                onChange={(value) => setField('hoursPerWeek', value.replace(/[^\d]/g, '').slice(0, 2))}
                helper="More than 20 hours per week is treated as full-time training."
                inputMode="numeric"
                error={errors.hoursPerWeek}
              />
            </FormGrid>
          </div>

          <div className="form-card__section">
            <p className="form-card__section-title">The work itself</p>
            <p className="form-card__section-note">
              Your adviser reads this to confirm the internship connects to your field of study.
            </p>
            <FormGrid>
              <FormRow>
                <TextAreaField
                  label="Short role description"
                  value={values.roleDescription}
                  onChange={(value) => setField('roleDescription', value)}
                  placeholder="Example: Build reporting pipelines and analyze product usage trends for the Insights team using SQL and Python."
                  error={errors.roleDescription}
                  rows={3}
                />
              </FormRow>
              <FormRow>
                <RadioField
                  label="Have you received a written offer letter?"
                  value={values.offerLetterReceived}
                  onChange={(value) =>
                    setField('offerLetterReceived', value as InternshipInfo['offerLetterReceived'])
                  }
                  options={[
                    { value: 'yes', label: 'Yes — I have it in writing' },
                    { value: 'no', label: 'Not yet — the offer was verbal or informal' },
                  ]}
                  error={errors.offerLetterReceived}
                />
              </FormRow>
            </FormGrid>

            {noOfferLetter ? (
              <p className="privacy-note" style={{ color: 'var(--c-ink-soft)' }}>
                <InfoIcon size={15} className="privacy-note__icon" />
                <span>
                  That is fine — it just becomes your first action. A written, dated letter with your
                  role, hours, duties, and work address is what everything else is built from, so
                  Bridge will put it at the top of your pathway.
                </span>
              </p>
            ) : null}
          </div>

          <FormActions>
            <LinkButton to="/profile" variant="ghost">
              Back
            </LinkButton>
            <Button type="submit" withArrow>
              See my pathway
            </Button>
          </FormActions>
        </form>
      </div>
    </AppShell>
  );
}
