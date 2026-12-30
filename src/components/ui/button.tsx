'use client';

import * as React from 'react';
import { Button as BaseButton, type ButtonProps as BaseButtonProps } from '@base-ui/react/button';

export interface ButtonProps extends BaseButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'sky';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  className?: string;
  children?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    className = '',
    children,
    ...props
  },
  ref
) {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] select-none';

  const variantStyles = {
    primary: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20 active:bg-sky-800',
    sky: 'bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 active:bg-sky-700',
    secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-800 active:bg-slate-300',
    outline: 'border border-slate-200 bg-white hover:bg-sky-50/50 hover:border-sky-300 text-slate-700 hover:text-sky-700 active:bg-sky-100/50',
    ghost: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 active:bg-slate-200/80',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20 active:bg-rose-800',
  };

  const sizeStyles = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5 h-8',
    md: 'text-xs px-3.5 py-2 gap-2 h-9',
    lg: 'text-sm px-4 py-2.5 gap-2 h-10',
    icon: 'p-2 w-9 h-9',
  };

  return (
    <BaseButton
      ref={ref}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {children}
    </BaseButton>
  );
});

Button.displayName = 'Button';
