import { useId, type ReactNode } from 'react';
import { AlertIcon, SparkIcon } from './Icon';

interface FieldShellProps {
  label: string;
  helper?: ReactNode;
  error?: string;
  optional?: boolean;
  prefillNote?: string | null;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

function FieldShell({ label, helper, error, optional, prefillNote, children }: FieldShellProps) {
  const id = useId();
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;
  const describedBy = [helper ? helperId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {label}
        {optional ? <span className="field__optional">Optional</span> : null}
      </label>
      {helper ? (
        <p className="field__helper" id={helperId}>
          {helper}
        </p>
      ) : null}
      {children({ id, describedBy: describedBy || undefined, invalid: Boolean(error) })}
      {prefillNote ? (
        <span className="field__prefill">
          <SparkIcon size={12} />
          Prefilled from {prefillNote}
        </span>
      ) : null}
      {error ? (
        <p className="field__error" id={errorId} role="alert">
          <AlertIcon size={13} style={{ marginTop: 2, flex: 'none' }} />
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface BaseFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  helper?: ReactNode;
  error?: string;
  placeholder?: string;
  optional?: boolean;
  disabled?: boolean;
  prefillNote?: string | null;
}

export function TextField({
  label,
  value,
  onChange,
  helper,
  error,
  placeholder,
  optional,
  disabled,
  prefillNote,
  inputMode,
  autoComplete,
}: BaseFieldProps & {
  inputMode?: 'text' | 'numeric';
  autoComplete?: string;
}) {
  return (
    <FieldShell
      label={label}
      helper={helper}
      error={error}
      optional={optional}
      prefillNote={prefillNote}
    >
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          className="field__control"
          type="text"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          inputMode={inputMode}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  );
}

export function DateField({
  label,
  value,
  onChange,
  helper,
  error,
  optional,
  min,
  max,
}: BaseFieldProps & { min?: string; max?: string }) {
  return (
    <FieldShell label={label} helper={helper} error={error} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          className="field__control"
          type="date"
          value={value}
          min={min}
          max={max}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  helper,
  error,
  placeholder,
  optional,
  rows = 4,
  prefillNote,
}: BaseFieldProps & { rows?: number }) {
  return (
    <FieldShell
      label={label}
      helper={helper}
      error={error}
      optional={optional}
      prefillNote={prefillNote}
    >
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          className="field__control"
          rows={rows}
          value={value}
          placeholder={placeholder}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  helper,
  error,
  placeholder = 'Select…',
  optional,
  disabled,
  prefillNote,
}: BaseFieldProps & { options: SelectOption[] }) {
  return (
    <FieldShell
      label={label}
      helper={helper}
      error={error}
      optional={optional}
      prefillNote={prefillNote}
    >
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          className="field__control"
          value={value}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

export function RadioField({
  label,
  value,
  onChange,
  options,
  helper,
  error,
  inline,
  prefillNote,
}: Omit<BaseFieldProps, 'placeholder'> & { options: SelectOption[]; inline?: boolean }) {
  const name = useId();
  const errorId = `${name}-error`;

  return (
    <fieldset
      className={`field${error ? ' field--invalid' : ''}`}
      style={{ border: 0, padding: 0, margin: 0 }}
    >
      <legend
        id={name + '-label'}
        className="field__label"
        style={{ padding: 0, marginBottom: helper ? 4 : 8 }}
      >
        {label}
      </legend>
      {helper ? (
        <p className="field__helper" id={name + '-helper'}>
          {helper}
        </p>
      ) : null}
      <div
        className={`radio-group${inline ? ' radio-group--inline' : ''}`}
        role="radiogroup"
        aria-labelledby={name + '-label'}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [helper ? name + '-helper' : null, error ? errorId : null].filter(Boolean).join(' ') ||
          undefined
        }
      >
        {options.map((option) => (
          <label className="radio" key={option.value}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className="radio__label">{option.label}</span>
          </label>
        ))}
      </div>
      {prefillNote ? (
        <span className="field__prefill" style={{ marginTop: 8 }}>
          <SparkIcon size={12} />
          Prefilled from {prefillNote}
        </span>
      ) : null}
      {error ? (
        <p className="field__error" id={errorId} role="alert" style={{ marginTop: 8 }}>
          <AlertIcon size={13} style={{ marginTop: 2, flex: 'none' }} />
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="form-grid">{children}</div>;
}

export function FormRow({ children }: { children: ReactNode }) {
  return <div className="form-grid__full">{children}</div>;
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="form-actions">{children}</div>;
}
