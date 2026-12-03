export type BlockType = "p" | "h" | "todo" | "bullet" | "divider";
export type Block = { id: string; type: BlockType; text: string; done?: boolean };
export type Note = { id: string; title: string; blocks: Block[]; createdAt: string; updatedAt: string };

export type NoteAnalysis = {
  kind: "meeting" | "notes";
  summary: string;
  decisions: string[];
  tasks: { title: string; due: string | null; has_time: boolean; priority: number; owner: string | null }[];
};

export const blockId = () => Math.random().toString(36).slice(2, 10);

export function noteToText(n: Note) {
  const lines = n.blocks.map((b) =>
    b.type === "h" ? `## ${b.text}` : b.type === "todo" ? `[${b.done ? "x" : " "}] ${b.text}` : b.type === "bullet" ? `- ${b.text}` : b.type === "divider" ? "---" : b.text,
  );
  return [`# ${n.title || "Untitled"}`, ...lines].join("\n").trim();
}
