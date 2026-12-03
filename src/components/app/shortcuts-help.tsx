"use client";

import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { useStore } from "@/lib/store";
import { Kbd } from "@/components/ui/tooltip";

const GROUPS: { title: string; rows: [string, string[]][] }[] = [
  { title: "Anywhere", rows: [["New task", ["C"]], ["Talk to Hiro", ["/"]], ["Show or hide chat", ["]"]], ["Show or hide sidebar", ["["]], ["Switch theme", ["Ctrl", "Shift", "L"]], ["This list", ["?"]]] },
  { title: "Go to", rows: [["Today", ["G", "T"]], ["Calendar", ["G", "L"]], ["Notes", ["G", "N"]], ["Inbox", ["G", "I"]], ["Upcoming", ["G", "U"]], ["All tasks", ["G", "A"]]] },
  { title: "In a task list", rows: [["Move down / up", ["J", "K"]], ["Open task", ["Enter"]], ["Mark done", ["X"]], ["Set due date", ["D"]], ["Set priority", ["P"]], ["Priority directly", ["0–4"]], ["Change status", ["S"]], ["Delete", ["⌫"]], ["Close or clear", ["Esc"]]] },
  { title: "Adding a task", rows: [["Save", ["Enter"]], ["Save and add another", ["Shift", "Enter"]], ["Save and open", ["Ctrl", "Enter"]]] },
  { title: "In a note", rows: [["Heading", ["#", "Space"]], ["To-do", ["[]", "Space"]], ["Bullet", ["-", "Space"]], ["Divider", ["---"]], ["New line in same block", ["Shift", "Enter"]]] },
];

export function ShortcutsHelp() {
  const open = useStore((s) => s.helpOpen);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => useStore.getState().set({ helpOpen: o })}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[8vh] z-[81] max-h-[84vh] w-[min(720px,calc(100vw-24px))] -translate-x-1/2 overflow-y-auto rounded-2xl border border-border-strong bg-surface p-5 shadow-pop">
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-[19px] font-bold">Keyboard shortcuts</Dialog.Title>
            <Dialog.Close aria-label="Close" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover"><X className="size-4" /></Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Every keyboard shortcut in the app.</Dialog.Description>
          <div className="gap-6 sm:columns-2">
            {GROUPS.map((g) => (
              <section key={g.title} className="mb-5 break-inside-avoid">
                <h3 className="mb-1 text-[13px] font-bold text-muted">{g.title}</h3>
                {g.rows.map(([label, keys]) => (
                  <div key={label} className="flex items-center justify-between gap-3 border-b border-border py-1.5 text-[14px]">
                    <span>{label}</span>
                    <span className="flex gap-1">{keys.map((k) => <Kbd key={k} className="h-6 min-w-6 text-[12px]">{k}</Kbd>)}</span>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
