"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { useState, type ReactNode } from "react";

export interface TabsProps<T extends string> {
  /** Names the tab list for screen readers. */
  label: string;
  tabs: { value: T; label: string; content: ReactNode }[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
}

export function Tabs<T extends string>({ label, tabs, value, defaultValue, onValueChange }: TabsProps<T>) {
  const [own, setOwn] = useState<T>(defaultValue ?? tabs[0].value);
  const current = value ?? own;
  const index = Math.max(0, tabs.findIndex((tab) => tab.value === current));

  return (
    <BaseTabs.Root
      value={current}
      onValueChange={(next) => {
        setOwn(next as T);
        onValueChange?.(next as T);
      }}
    >
      <BaseTabs.List activateOnFocus aria-label={label} className="relative grid auto-cols-fr grid-flow-col shadow-[inset_0_-1px_0_rgb(255_255_255/0.12)]">
        {tabs.map((tab) => (
          <BaseTabs.Tab
            key={tab.value}
            value={tab.value}
            className="min-h-11 min-w-0 px-2 text-sm leading-tight font-medium text-chalk-soft wrap-break-word hover:text-chalk focus-visible:-outline-offset-3 data-active:text-chalk"
          >
            {tab.label}
          </BaseTabs.Tab>
        ))}
        <span
          aria-hidden
          className="ease-out-strong absolute bottom-0 left-0 h-0.5 bg-chalk transition-transform duration-200 motion-reduce:transition-none"
          style={{ width: `${100 / tabs.length}%`, transform: `translateX(${index * 100}%)` }}
        />
      </BaseTabs.List>
      {tabs.map((tab) => (
        <BaseTabs.Panel key={tab.value} value={tab.value} className="pt-3">
          {tab.content}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}
