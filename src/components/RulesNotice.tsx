import { CPT_NOTICE, RULES_CHECKED_ON } from '../rules/cornell';
import { formatDateLong } from '../utils/format';
import { AlertIcon } from './Icon';

/** What changed recently, and when Bridge last read the official pages. */
export function RulesNotice() {
  return (
    <section className="notice" aria-labelledby="rules-notice">
      <AlertIcon size={18} className="notice__icon" />
      <div>
        <h2 className="notice__title" id="rules-notice">
          {CPT_NOTICE.title}
        </h2>
        <p>{CPT_NOTICE.body}</p>
        <ul className="notice__links">
          {CPT_NOTICE.links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer noopener">
                {link.label}
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
        <RulesChecked />
      </div>
    </section>
  );
}

export function RulesChecked() {
  return (
    <p className="small muted">
      Bridge last checked the official pages on {formatDateLong(RULES_CHECKED_ON)}. If they say
      something different, go with them.
    </p>
  );
}
