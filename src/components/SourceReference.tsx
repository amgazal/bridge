import type { Source } from '../workflows/types';
import { DocumentIcon, ExternalLinkIcon } from './Icon';

/**
 * Where a requirement comes from. Bridge deliberately points at the authority
 * rather than restating rules as if they were its own.
 */
export function SourceReference({ source }: { source: Source }) {
  return (
    <li className="source">
      <DocumentIcon size={14} className="source__icon" />
      <div>
        <p className="source__label">
          {source.url ? (
            <a
              className="source__link"
              href={source.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              {source.label}
              <ExternalLinkIcon size={11} />
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : (
            source.label
          )}
        </p>
        <p className="source__detail">{source.detail}</p>
      </div>
    </li>
  );
}

export function SourceList({ sources, title = 'Where to verify this' }: { sources: Source[]; title?: string }) {
  if (sources.length === 0) return null;

  return (
    <div className="source-list">
      <p className="eyebrow">{title}</p>
      <ul>
        {sources.map((source) => (
          <SourceReference key={source.id} source={source} />
        ))}
      </ul>
    </div>
  );
}
