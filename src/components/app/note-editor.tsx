"use client";

import * as React from "react";
import { Check, Heading, List, ListTodo, Minus, Pilcrow } from "lucide-react";
import { blockId, type Block, type BlockType } from "@/lib/notes";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const TOOLS: { type: BlockType; label: string; icon: React.ElementType; typed: string }[] = [
  { type: "p", label: "Text", icon: Pilcrow, typed: "" },
  { type: "h", label: "Heading", icon: Heading, typed: "# space" },
  { type: "todo", label: "To-do", icon: ListTodo, typed: "[] space" },
  { type: "bullet", label: "Bullet", icon: List, typed: "- space" },
  { type: "divider", label: "Divider", icon: Minus, typed: "---" },
];

const SHORTCUTS: [RegExp, BlockType][] = [
  [/^#{1,3} /, "h"],
  [/^\[ ?\] /, "todo"],
  [/^[-*] /, "bullet"],
];

/** Plain document made of simple blocks: type, press Enter, use markdown starters. */
export function NoteEditor({ blocks, onChange }: { blocks: Block[]; onChange: (b: Block[]) => void }) {
  const refs = React.useRef(new Map<string, HTMLTextAreaElement>());
  const [active, setActive] = React.useState<string | null>(null);
  const pending = React.useRef<{ id: string; at: number } | null>(null);

  React.useEffect(() => {
    const p = pending.current;
    if (!p) return;
    const el = refs.current.get(p.id);
    if (el) {
      el.focus();
      el.setSelectionRange(p.at, p.at);
      pending.current = null;
    }
  });

  const patch = (id: string, p: Partial<Block>) => onChange(blocks.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const focus = (id: string, at: number) => { pending.current = { id, at }; };

  const insertAfter = (i: number, ...added: Block[]) => onChange([...blocks.slice(0, i + 1), ...added, ...blocks.slice(i + 1)]);

  const setType = (type: BlockType) => {
    const i = Math.max(0, blocks.findIndex((b) => b.id === active));
    const cur = blocks[i];
    if (type === "divider") {
      const next: Block = { id: blockId(), type: "p", text: "" };
      focus(next.id, 0);
      return insertAfter(i, { id: blockId(), type: "divider", text: "" }, next);
    }
    if (!cur) return;
    focus(cur.id, cur.text.length);
    patch(cur.id, { type });
  };

  const onText = (b: Block, i: number, text: string) => {
    if (b.type === "p") {
      if (text === "---") {
        const next: Block = { id: blockId(), type: "p", text: "" };
        focus(next.id, 0);
        return onChange([...blocks.slice(0, i), { ...b, type: "divider", text: "" }, next, ...blocks.slice(i + 1)]);
      }
      for (const [re, type] of SHORTCUTS) {
        if (re.test(text)) {
          const rest = text.replace(re, "");
          focus(b.id, rest.length);
          return patch(b.id, { type, text: rest });
        }
      }
    }
    patch(b.id, { text });
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>, b: Block, i: number) => {
    const el = e.currentTarget;
    const at = el.selectionStart;
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // Enter on an empty list item leaves the list
      if (!b.text && (b.type === "todo" || b.type === "bullet")) return patch(b.id, { type: "p" });
      const next: Block = { id: blockId(), type: b.type === "todo" || b.type === "bullet" ? b.type : "p", text: b.text.slice(at) };
      focus(next.id, 0);
      onChange([...blocks.slice(0, i), { ...b, text: b.text.slice(0, at) }, next, ...blocks.slice(i + 1)]);
    } else if (e.key === "Backspace" && at === 0 && el.selectionEnd === 0) {
      if (b.type !== "p") { e.preventDefault(); focus(b.id, 0); return patch(b.id, { type: "p" }); }
      const prev = blocks[i - 1];
      if (!prev) return;
      e.preventDefault();
      if (prev.type === "divider") return onChange(blocks.filter((x) => x.id !== prev.id));
      focus(prev.id, prev.text.length);
      onChange(blocks.filter((x) => x.id !== b.id).map((x) => (x.id === prev.id ? { ...x, text: x.text + b.text } : x)));
    } else if ((e.key === "ArrowUp" && at === 0) || (e.key === "ArrowDown" && at === b.text.length)) {
      const step = e.key === "ArrowUp" ? -1 : 1;
      let j = i + step;
      while (blocks[j]?.type === "divider") j += step;
      const to = blocks[j] && refs.current.get(blocks[j].id);
      if (to) { e.preventDefault(); to.focus(); }
    }
  };

  return (
    <div>
      <div className="mb-3 flex gap-1" role="toolbar" aria-label="Block type">
        {TOOLS.map((t) => (
          <Tip key={t.type} label={t.label} hint={t.typed ? `or type ${t.typed}` : undefined} tipKey={`block-${t.type}`}>
            <button
              type="button" aria-label={t.label}
              onMouseDown={(e) => e.preventDefault()} onClick={() => setType(t.type)}
              className={cn("grid size-9 place-items-center rounded-xl border border-border text-muted hover:bg-hover hover:text-text", blocks.find((b) => b.id === active)?.type === t.type && "border-accent text-accent")}
            >
              <t.icon className="size-4" />
            </button>
          </Tip>
        ))}
      </div>
      <div className="space-y-0.5">
        {blocks.map((b, i) =>
          b.type === "divider" ? (
            <hr key={b.id} className="my-3 border-border-strong" />
          ) : (
            <div key={b.id} className="flex items-start gap-2.5">
              {b.type === "todo" && (
                <button role="checkbox" aria-checked={!!b.done} aria-label="Done" onClick={() => patch(b.id, { done: !b.done })}
                  className={cn("mt-1.5 grid size-5 shrink-0 place-items-center rounded-md border-2", b.done ? "border-accent bg-accent text-accent-fg" : "border-dim text-transparent")}>
                  <Check className="size-3.5" strokeWidth={4} />
                </button>
              )}
              {b.type === "bullet" && <span className="mt-[13px] size-1.5 shrink-0 rounded-full bg-text" />}
              <textarea
                ref={(el) => { if (el) refs.current.set(b.id, el); else refs.current.delete(b.id); }}
                rows={1} value={b.text}
                onFocus={() => setActive(b.id)}
                onChange={(e) => onText(b, i, e.target.value)}
                onKeyDown={(e) => onKey(e, b, i)}
                aria-label={b.type === "h" ? "Heading" : "Note text"}
                placeholder={b.type === "h" ? "Heading" : blocks.length === 1 ? "Start writing…" : ""}
                className={cn(
                  "field-sizing-content w-full resize-none bg-transparent py-1 outline-none placeholder:text-dim",
                  b.type === "h" ? "pt-3 text-[21px] font-bold leading-7" : "text-[16px] leading-6",
                  b.type === "todo" && b.done && "text-dim line-through",
                )}
              />
            </div>
          ),
        )}
      </div>
    </div>
  );
}
