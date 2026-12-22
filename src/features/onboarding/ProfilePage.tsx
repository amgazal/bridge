import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Button, LinkButton } from '../../components/Button';
import {
  DateField,
  FormActions,
  FormGrid,
  FormRow,
  SelectField,
  TextField,
} from '../../components/Form';
import { LockIcon } from '../../components/Icon';
import { StepProgress } from '../../components/StepProgress';
import { ACADEMIC_YEARS, DEGREE_LEVELS, IMMIGRATION_STATUSES } from '../../data/options';
import { useBridge } from '../../hooks/useBridge';
import { useFormState } from '../../hooks/useFormState';
import type { StudentProfile } from '../../types';
import { validateProfile } from '../../utils/validation';
import { supportsPilot } from '../../workflows/cpt/progress';
import { SETUP_STEPS } from './steps';
import './onboarding.css';

export function ProfilePage() {
  const { state, saveProfile } = useBridge();
  const navigate = useNavigate();

  const validate = useCallback((values: StudentProfile) => validateProfile(values), []);
  const { values, errors, setField, submit } = useFormState(state.profile, validate);

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <div className="setup__steps">
          <StepProgress steps={SETUP_STEPS} currentId="profile" />
        </div>

        <PageHeader
          eyebrow="Step 2 of 3"
          title="Tell us about your studies"
          intro="These details determine which rules apply to you and which questions Bridge asks later. Bridge is built for international students at any university — this prototype pilots the full workflow with F-1 students at Cornell, so those two fields are prefilled."
        />

        <form
          className="form-card"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit((valid) => {
              if (!supportsPilot(valid)) return;
              saveProfile(valid);
              navigate('/internship');
            });
          }}
        >
          <div className="form-card__section">
            <FormGrid>
              <TextField
                label="University"
                value={values.university}
                onChange={(value) => setField('university', value)}
                helper="This pilot supports Cornell University."
                error={errors.university}
              />
              <SelectField
                label="Immigration status"
                value={values.immigrationStatus}
                onChange={(value) => setField('immigrationStatus', value)}
                options={IMMIGRATION_STATUSES.map((status) => ({ value: status, label: status }))}
                error={errors.immigrationStatus}
                helper="The built workflow is piloted for F-1 students. Other statuses are coming."
              />
              <SelectField
                label="Degree level"
                value={values.degreeLevel}
                onChange={(value) => setField('degreeLevel', value as StudentProfile['degreeLevel'])}
                options={DEGREE_LEVELS}
                error={errors.degreeLevel}
              />
              <TextField
                label="Major or field of study"
                value={values.major}
                onChange={(value) => setField('major', value)}
                placeholder="Example: Information Science"
                error={errors.major}
              />
              <SelectField
                label="Academic year"
                value={values.academicYear}
                onChange={(value) =>
                  setField('academicYear', value as StudentProfile['academicYear'])
                }
                options={ACADEMIC_YEARS}
                error={errors.academicYear}
              />
              <TextField
                label="Full-time semesters completed"
                value={values.fullTimeSemestersCompleted}
                onChange={(value) =>
                  setField('fullTimeSemestersCompleted', value.replace(/[^\d]/g, '').slice(0, 2))
                }
                helper="Completed terms only — not the one you are in now."
                inputMode="numeric"
                error={errors.fullTimeSemestersCompleted}
              />
              <FormRow>
                <DateField
                  label="Expected graduation date"
                  value={values.expectedGraduation}
                  onChange={(value) => setField('expectedGraduation', value)}
                  helper="An approximate date is fine — you can change it later."
                  error={errors.expectedGraduation}
                />
              </FormRow>
            </FormGrid>

            {!supportsPilot(values) && (
              <p role="alert">This pilot covers Cornell F-1 students only. Please ask your own
                university adviser for guidance. You can explore the fictional demo from the home page.</p>
            )}
            <p className="privacy-note">
              <LockIcon size={15} className="privacy-note__icon" />
              <span>
                Bridge never asks for your passport number, SSN, SEVIS ID, or any other sensitive
                identifier. Guest profiles stay in this browser. Signed-in profiles use your account.
              </span>
            </p>
          </div>

          <FormActions>
            <LinkButton to="/journeys" variant="ghost">
              Back
            </LinkButton>
            <Button type="submit" disabled={!supportsPilot(values)} withArrow>
              Continue to internship
            </Button>
          </FormActions>
        </form>
      </div>
    </AppShell>
  );
}
