import { useEffect, useRef } from 'react';
import { Button } from './Button';
import { PersonIcon } from './Icon';
import type { GuidedGuidance } from '../types';

interface HelpDrawerProps {
  title: string;
  guidance: GuidedGuidance;
  authorityLabel: string;
  open: boolean;
  onClose: () => void;
  /** Lets the student mark the item to raise with an adviser. */
  flagged: boolean;
  onResolve?: () => void;
  onToggleFlag: () => void;
}

const CLOSE_KEY = 'Escape';

/**
 * One panel holding every explanation for a question — a side panel on desktop
 * and a bottom sheet on mobile. Replaces the four stacked accordions that made
 * the worksheet unscannable.
 */
export function HelpDrawer({
  title,
  guidance,
  authorityLabel,
  open,
  onClose,
  flagged,
  onResolve,
  onToggleFlag,
}: HelpDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === CLOSE_KEY) onClose();
      if (event.key !== 'Tab' || !drawer.current) return;
      const controls = drawer.current.querySelectorAll<HTMLElement>(
        'button:enabled, input:enabled',
      );
      // Some browsers skip form controls on Tab. Keep the full cycle inside the dialog.
      const index = Array.from(controls).findIndex((control) => control === document.activeElement);
      if (!controls.length) return;
      event.preventDefault();
      const next =
        index < 0 ? 0 : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next].focus();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      previouslyFocused.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const items: { term: string; body: string }[] = [
    { term: 'What does this mean?', body: guidance.whatItMeans },
    { term: 'Why is this needed?', body: guidance.whyNeeded },
    { term: 'Where do I find this information?', body: guidance.whereToFind },
  ];

  return (
    <>
      <div className="drawer__backdrop" onClick={onClose} />
      <div
        ref={drawer}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Help — ${title}`}
      >
        <header className="drawer__header">
          <div>
            <p className="eyebrow">Need help?</p>
            <h2 className="drawer__title">{title}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="drawer__close"
            onClick={onClose}
            aria-label="Close help"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="drawer__body">
          {items.map((item) => (
            <div className="drawer__item" key={item.term}>
              <p className="drawer__term">{item.term}</p>
              <p className="drawer__text">{item.body}</p>
            </div>
          ))}

          <div className="drawer__item">
            <p className="drawer__term">Does someone need to confirm this?</p>
            {guidance.authorityConfirmation ? (
              <div className="drawer__authority">
                <PersonIcon size={15} className="drawer__authority-icon" />
                <p>
                  <strong>Yes — {authorityLabel} confirms this.</strong>{' '}
                  {guidance.authorityConfirmation}
                </p>
              </div>
            ) : (
              <p className="drawer__text">
                No — you can answer this yourself from your offer letter and your own records.
              </p>
            )}

            <label className="drawer__flag">
              <input type="checkbox" checked={flagged} onChange={onToggleFlag} />
              Flag this to raise with my adviser
            </label>
            {flagged && onResolve && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onResolve();
                  onClose();
                }}
              >
                Mark discussion resolved
              </Button>
            )}
          </div>
        </div>

        <footer className="drawer__footer">
          <Button variant="secondary" block onClick={onClose}>
            Close
          </Button>
        </footer>
      </div>
    </>
  );
}
