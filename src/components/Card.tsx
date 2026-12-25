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
      <h2 className="card__title">{title}</h2>
      {action}
    </header>
  );
}
