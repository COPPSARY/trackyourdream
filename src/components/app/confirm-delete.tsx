"use client";

import * as React from "react";
import { AlertDialog } from "radix-ui";
import { TriangleAlert } from "lucide-react";

const WAIT = 3;

/** Mounted only while the dialog is open, so the countdown starts over every time. */
function CountdownButton({ onConfirm }: { onConfirm: () => void }) {
  const [left, setLeft] = React.useState(WAIT);
  React.useEffect(() => {
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <AlertDialog.Action asChild>
      <button onClick={onConfirm} disabled={left > 0} className="relative h-11 flex-1 overflow-hidden rounded-xl bg-danger px-4 text-[14px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
        <span aria-live="polite" className="tabular-nums">{left > 0 ? `Delete forever (${left})` : "Delete forever"}</span>
      </button>
    </AlertDialog.Action>
  );
}

/** For deletions that can't be undone: says so plainly and holds the button for three seconds. */
export function ConfirmDelete({ title, description, onConfirm, children }: { title: string; description: string; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>{children}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-black/60" />
        <AlertDialog.Content
          onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}
          className="fixed left-1/2 top-1/2 z-[61] w-[min(380px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border-strong bg-surface p-5 text-center shadow-pop outline-none"
        >
          <div className="mx-auto grid size-14 place-items-center rounded-full border-2 border-danger text-danger"><TriangleAlert className="size-7" /></div>
          <AlertDialog.Title className="mt-3 break-words text-[19px] font-bold tracking-tight">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] leading-6 text-muted">
            {description} <strong className="text-danger">This is irreversible. You can&apos;t get it back.</strong>
          </AlertDialog.Description>
          <div className="mt-5 flex gap-2">
            <AlertDialog.Cancel className="h-11 flex-1 rounded-xl border border-border-strong px-4 text-[14px] font-bold hover:bg-hover">Keep it</AlertDialog.Cancel>
            <CountdownButton onConfirm={onConfirm} />
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
