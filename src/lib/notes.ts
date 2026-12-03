export type BlockType = "p" | "h" | "todo" | "bullet" | "divider";
export type Block = { id: string; type: BlockType; text: string; done?: boolean };
/** The original file a note was made from; kept on this device and, when `path` is set, in Supabase Storage. */
export type NoteFile = { id: string; name: string; mime: string; size: number; path?: string };
export type Note = { id: string; title: string; blocks: Block[]; files?: NoteFile[]; createdAt: string; updatedAt: string };

export type NoteAnalysis = {
  kind: "meeting" | "notes";
  summary: string;
  decisions: string[];
  tasks: { title: string; due: string | null; has_time: boolean; priority: number; owner: string | null }[];
};

export const blockId = () => Math.random().toString(36).slice(2, 10);

export function textToBlocks(text: string): Block[] {
  const blocks = text.replaceAll("**", "").split("\n").map((l) => l.trim()).filter(Boolean).map((line): Block => {
    const id = blockId();
    if (/^-{3,}$/.test(line)) return { id, type: "divider", text: "" };
    const todo = line.match(/^(?:[-*•]\s*)?\[([ xX]?)\]\s*(.*)$/);
    if (todo) return { id, type: "todo", text: todo[2], done: todo[1].toLowerCase() === "x" };
    if (/^#{1,6}\s/.test(line)) return { id, type: "h", text: line.replace(/^#+\s*/, "") };
    if (/^[-*•]\s/.test(line)) return { id, type: "bullet", text: line.replace(/^[-*•]\s*/, "") };
    return { id, type: "p", text: line };
  });
  return blocks.length ? blocks : [{ id: blockId(), type: "p", text: "" }];
}

export function noteToText(n: Note) {
  const lines = n.blocks.map((b) =>
    b.type === "h" ? `## ${b.text}` : b.type === "todo" ? `[${b.done ? "x" : " "}] ${b.text}` : b.type === "bullet" ? `- ${b.text}` : b.type === "divider" ? "---" : b.text,
  );
  return [`# ${n.title || "Untitled"}`, ...lines].join("\n").trim();
}
