import { useCallback, useState } from 'react';
import type { Errors } from '../utils/validation';

interface UseFormState<T> {
  values: T;
  errors: Errors<T>;
  setField: <K extends keyof T>(field: K, value: T[K]) => void;
  /** Runs validation and returns the values when they pass. */
  submit: (onValid: (values: T) => void) => void;
  showErrors: boolean;
}

/**
 * Small form helper: fields update freely, errors only appear after a submit
 * attempt, and a field's error clears as soon as it is edited.
 */
export function useFormState<T extends object>(
  initial: T,
  validate: (values: T) => Errors<T>,
): UseFormState<T> {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Errors<T>>({});
  const [showErrors, setShowErrors] = useState(false);

  const setField = useCallback(
    <K extends keyof T>(field: K, value: T[K]) => {
      setValues((prev) => {
        const next = { ...prev, [field]: value };
        if (showErrors) setErrors(validate(next));
        return next;
      });
    },
    [showErrors, validate],
  );

  const submit = useCallback(
    (onValid: (values: T) => void) => {
      const nextErrors = validate(values);
      setErrors(nextErrors);
      setShowErrors(true);
      if (Object.keys(nextErrors).length === 0) {
        onValid(values);
        return;
      }
      // Take the student to the first problem, which may be off screen.
      requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>('.field--invalid input, .field--invalid select, .field--invalid textarea')
          ?.focus();
      });
    },
    [validate, values],
  );

  return { values, errors: showErrors ? errors : {}, setField, submit, showErrors };
}
