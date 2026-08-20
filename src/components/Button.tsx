import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface CommonProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  withArrow?: boolean;
  children: ReactNode;
  className?: string;
}

type StyleProps = Pick<CommonProps, 'variant' | 'size' | 'block' | 'className'>;

function classes({ variant = 'primary', size = 'md', block, className }: StyleProps): string {
  return [
    'btn',
    `btn--${variant}`,
    size !== 'md' ? `btn--${size}` : '',
    block ? 'btn--block' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant,
  size,
  block,
  withArrow,
  children,
  className,
  ...rest
}: ButtonProps) {
  return (
    <button className={classes({ variant, size, block, className })} {...rest}>
      {children}
      {withArrow ? <ArrowRightIcon className="btn__arrow" /> : null}
    </button>
  );
}

type LinkButtonProps = CommonProps & { to: string };

export function LinkButton({
  to,
  variant,
  size,
  block,
  withArrow,
  children,
  className,
}: LinkButtonProps) {
  return (
    <Link to={to} className={classes({ variant, size, block, className })}>
      {children}
      {withArrow ? <ArrowRightIcon className="btn__arrow" /> : null}
    </Link>
  );
}
