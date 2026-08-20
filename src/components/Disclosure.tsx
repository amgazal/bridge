import { useId, useState, type ReactNode } from 'react';
import { ChevronDownIcon } from './Icon';

interface DisclosureProps {
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
}

export function Disclosure({ label, children, defaultOpen = false }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div className="disclosure" data-open={open}>
      <button
        type="button"
        className="disclosure__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{label}</span>
        <ChevronDownIcon className="disclosure__icon" />
      </button>
      {open ? (
        <div className="disclosure__panel" id={panelId}>
          {children}
        </div>
      ) : null}
    </div>
  );
}
