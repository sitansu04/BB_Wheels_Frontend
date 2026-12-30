'use client';

import * as React from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { ChevronDown, Check } from 'lucide-react';

export { BaseSelect as Select };

export interface SelectOption {
  value: string;
  label: string;
}

export interface UiSelectProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (val: string) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  name?: string;
}

export function UiSelect({
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder = 'Select...',
  disabled = false,
  className = '',
  triggerClassName = '',
  name,
}: UiSelectProps) {
  const normalizedOptions: SelectOption[] = React.useMemo(() => {
    return options.map(opt =>
      typeof opt === 'string' ? { value: opt, label: opt } : opt
    );
  }, [options]);

  return (
    <div className={`relative inline-block w-full ${className}`}>
      <BaseSelect.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={(val) => {
          if (onValueChange && typeof val === 'string') {
            onValueChange(val);
          }
        }}
        disabled={disabled}
        name={name}
      >
        <BaseSelect.Trigger
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 transition-colors shadow-2xs hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/30 focus-visible:border-sky-500 disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed ${triggerClassName}`}
        >
          <BaseSelect.Value placeholder={<span className="text-slate-400">{placeholder}</span>} />
          <BaseSelect.Icon className="text-slate-400 shrink-0">
            <ChevronDown className="w-3.5 h-3.5" />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>

        <BaseSelect.Portal>
          <BaseSelect.Positioner alignItemWithTrigger={false} side="bottom" align="start" sideOffset={4} className="z-50">
            <BaseSelect.Popup className="w-(--anchor-width) min-w-[140px] max-h-[min(18rem,var(--available-height))] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-xl p-1 text-xs text-slate-700 animate-in fade-in-0 zoom-in-95 focus:outline-none">
              <BaseSelect.List>
                {normalizedOptions.map((opt) => (
                  <BaseSelect.Item
                    key={opt.value}
                    value={opt.value}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg select-none cursor-pointer outline-none hover:bg-sky-50 hover:text-sky-900 data-[highlighted]:bg-sky-50 data-[highlighted]:text-sky-900 data-[selected]:font-semibold data-[selected]:text-sky-700 data-disabled:opacity-40 data-disabled:cursor-not-allowed"
                  >
                    <BaseSelect.ItemText>{opt.label}</BaseSelect.ItemText>
                    <BaseSelect.ItemIndicator className="text-sky-600">
                      <Check className="w-3.5 h-3.5" />
                    </BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
}
