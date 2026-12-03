"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Command } from "cmdk";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type PickerItem<T extends string | number> = {
  value: T;
  label: string;
  icon?: React.ReactNode;
  hint?: string;
  keys?: string;
};

/** Linear-style type-to-filter popover. cmdk handles ↑↓ Enter. */
export function Picker<T extends string | number>({
  trigger, items, value, onSelect, placeholder = "Filter…", open, onOpenChange, align = "start", footer,
}: {
  trigger: React.ReactNode;
  items: PickerItem<T>[];
  value?: T | null;
  onSelect: (v: T) => void;
  placeholder?: string;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  align?: "start" | "center" | "end";
  footer?: React.ReactNode;
}) {
  const [o, setO] = React.useState(false);
  const isOpen = open ?? o;
  const set = (v: boolean) => (onOpenChange ?? setO)(v);
  return (
    <Popover.Root open={isOpen} onOpenChange={set}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
          className="z-[90] w-[240px] origin-[var(--radix-popover-content-transform-origin)] overflow-hidden rounded-lg border border-border-strong bg-surface shadow-pop data-[state=open]:animate-[tip-in_90ms_ease-out]"
        >
          <Command loop>
            <Command.Input
              autoFocus
              placeholder={placeholder}
              className="h-9 w-full border-b border-border bg-transparent px-3 text-[15px] outline-none placeholder:text-dim"
            />
            <Command.List className="max-h-[280px] overflow-auto p-1">
              <Command.Empty className="px-3 py-2 text-[14px] text-dim">No results</Command.Empty>
              {items.map((it) => (
                <Command.Item
                  key={String(it.value)}
                  value={`${it.label} ${it.keys ?? ""}`}
                  onSelect={() => {
                    onSelect(it.value);
                    set(false);
                  }}
                  className={cn(
                    "flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[15px]",
                    "data-[selected=true]:bg-hover",
                  )}
                >
                  {it.icon}
                  <span className="flex-1 truncate">{it.label}</span>
                  {it.hint ? <span className="font-mono text-[13px] text-dim">{it.hint}</span> : null}
                  {value === it.value ? <Check className="size-3.5 text-muted" /> : null}
                </Command.Item>
              ))}
            </Command.List>
            {footer}
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
