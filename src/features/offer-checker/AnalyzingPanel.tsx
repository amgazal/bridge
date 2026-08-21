import { SparkIcon } from '../../components/Icon';

/**
 * Loading state for the results column. Shaped like the result it replaces so
 * the layout does not jump when the analysis lands.
 */
export function AnalyzingPanel({ checkCount }: { checkCount: number }) {
  return (
    <div className="analyzing" role="status" aria-live="polite">
      <div className="analyzing__head">
        <span className="analyzing__dial" aria-hidden="true" />
        <div>
          <p className="analyzing__title">
            <SparkIcon size={13} />
            Reading your letter
          </p>
          <p className="analyzing__body">
            Checking all {checkCount} requirements and pulling the exact wording that supports each
            one.
          </p>
        </div>
      </div>

      <ul className="analyzing__rows">
        {Array.from({ length: 4 }, (_, index) => (
          <li className="analyzing__row" key={index}>
            <span className="analyzing__bar analyzing__bar--title" />
            <span className="analyzing__bar analyzing__bar--body" />
          </li>
        ))}
      </ul>
    </div>
  );
}
