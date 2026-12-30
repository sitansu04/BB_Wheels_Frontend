'use client';

import * as React from 'react';
import { Input as BaseInput, type InputProps as BaseInputProps } from '@base-ui/react/input';

export interface InputProps extends BaseInputProps {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLElement, InputProps>(function Input(
  {
    className = '',
    error = false,
    ...props
  },
  ref
) {
  return (
    <BaseInput
      ref={ref}
      className={`w-full px-3 py-2 text-xs bg-white border rounded-xl text-slate-800 placeholder-slate-400 transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed ${
        error
          ? 'border-rose-400 focus-visible:ring-rose-500 focus-visible:border-rose-500'
          : 'border-slate-200 hover:border-slate-300 focus-visible:border-sky-500 focus-visible:ring-sky-500/30'
      } ${className}`}
      {...props}
    />
  );
});

Input.displayName = 'Input';
