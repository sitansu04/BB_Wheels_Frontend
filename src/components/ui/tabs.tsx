'use client';

import * as React from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';

export { BaseTabs as Tabs };

export const TabsRoot = BaseTabs.Root;

export const TabsList = React.forwardRef<HTMLDivElement, React.ComponentProps<typeof BaseTabs.List>>(
  function TabsList({ className = '', ...props }, ref) {
    return (
      <BaseTabs.List
        ref={ref}
        className={`flex items-center gap-1.5 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/80 ${className}`}
        {...props}
      />
    );
  }
);
TabsList.displayName = 'TabsList';

export const TabsTab = React.forwardRef<HTMLButtonElement, React.ComponentProps<typeof BaseTabs.Tab>>(
  function TabsTab({ className = '', ...props }, ref) {
    return (
      <BaseTabs.Tab
        ref={ref}
        className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 transition-all flex items-center gap-1.5 cursor-pointer outline-none hover:text-slate-900 hover:bg-slate-200/60 data-[selected]:bg-sky-600 data-[selected]:text-white data-[selected]:shadow-sm focus-visible:ring-2 focus-visible:ring-sky-500/50 ${className}`}
        {...props}
      />
    );
  }
);
TabsTab.displayName = 'TabsTab';

export const TabsPanel = React.forwardRef<HTMLDivElement, React.ComponentProps<typeof BaseTabs.Panel>>(
  function TabsPanel({ className = '', ...props }, ref) {
    return (
      <BaseTabs.Panel
        ref={ref}
        className={`outline-none mt-4 focus-visible:ring-0 ${className}`}
        {...props}
      />
    );
  }
);
TabsPanel.displayName = 'TabsPanel';
