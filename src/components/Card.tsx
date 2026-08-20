import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  variant?: 'default' | 'sunken' | 'quiet' | 'raised';
  flush?: boolean;
  className?: string;
  id?: string;
}

export function Card({ children, variant = 'default', flush, className, id }: CardProps) {
  const classes = [
    'card',
    variant !== 'default' ? `card--${variant}` : '',
    flush ? 'card--flush' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={classes} id={id}>
      {children}
    </section>
  );
}

export function CardHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <header className="card__header">
      <h3 className="card__title">{title}</h3>
      {action}
    </header>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div className="section-heading__text">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2>{title}</h2>
        {description ? <p className="muted small measure">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
