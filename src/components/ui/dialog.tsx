'use client';

import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';

export { BaseDialog as Dialog };

export const DialogRoot = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;
export const DialogPortal = BaseDialog.Portal;

export const DialogBackdrop = React.forwardRef<HTMLDivElement, React.ComponentProps<typeof BaseDialog.Backdrop>>(
  function DialogBackdrop({ className = '', ...props }, ref) {
    return (
      <BaseDialog.Backdrop
        ref={ref}
        className={`fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in-0 ${className}`}
        {...props}
      />
    );
  }
);
DialogBackdrop.displayName = 'DialogBackdrop';

export const DialogPopup = React.forwardRef<HTMLDivElement, React.ComponentProps<typeof BaseDialog.Popup>>(
  function DialogPopup({ className = '', children, ...props }, ref) {
    return (
      <BaseDialog.Popup
        ref={ref}
        className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[calc(100%-2rem)] ${String(className).includes("max-w-") ? "" : "max-w-lg"} bg-white rounded-2xl border border-slate-200/80 shadow-2xl p-6 transition-all duration-200 animate-in fade-in-0 zoom-in-95 focus:outline-none ${className}`}
        {...props}
      >
        {children}
      </BaseDialog.Popup>
    );
  }
);
DialogPopup.displayName = 'DialogPopup';

export const DialogTitle = React.forwardRef<HTMLHeadingElement, React.ComponentProps<typeof BaseDialog.Title>>(
  function DialogTitle({ className = '', ...props }, ref) {
    return (
      <BaseDialog.Title
        ref={ref}
        className={`text-lg font-bold text-slate-900 ${className}`}
        {...props}
      />
    );
  }
);
DialogTitle.displayName = 'DialogTitle';

export const DialogDescription = React.forwardRef<HTMLParagraphElement, React.ComponentProps<typeof BaseDialog.Description>>(
  function DialogDescription({ className = '', ...props }, ref) {
    return (
      <BaseDialog.Description
        ref={ref}
        className={`text-xs text-slate-500 mt-1 ${className}`}
        {...props}
      />
    );
  }
);
DialogDescription.displayName = 'DialogDescription';

export const DialogClose = React.forwardRef<HTMLButtonElement, React.ComponentProps<typeof BaseDialog.Close>>(
  function DialogClose({ className = '', children, ...props }, ref) {
    return (
      <BaseDialog.Close
        ref={ref}
        className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 ${className}`}
        {...props}
      >
        {children || <X className="w-4 h-4" />}
      </BaseDialog.Close>
    );
  }
);
DialogClose.displayName = 'DialogClose';
