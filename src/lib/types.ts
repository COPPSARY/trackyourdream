export const STATUSES = ["todo", "in_progress", "done", "canceled"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  canceled: "Canceled",
};

export const PRIORITIES = [0, 1, 2, 3, 4] as const; // 0 none, 1 urgent … 4 low (Linear order)
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABEL: Record<Priority, string> = {
  0: "No priority",
  1: "Urgent",
  2: "High",
  3: "Medium",
  4: "Low",
};

export type Resource = { id: string; url: string; title: string };
export type Subtask = { id: string; title: string; done: boolean };

export type Task = {
  id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  projectId: string | null;
  dueAt: string | null; // ISO
  hasTime: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  lastWorkedAt: string | null;
  resumeNote: string;
  nextStep: string;
  resources: Resource[];
  subtasks: Subtask[];
  createdBy: "user" | "hiro" | "telegram";
  hiroFlag: string | null; // reason Hiro flagged it
};

export type Project = { id: string; name: string; color: string };

export type HiroSettings = {
  name: string;
  avatar: import("@/components/hiro/hiro").HiroAvatar;
  tone: "concise" | "friendly" | "direct" | "coach";
  autonomy: "ask" | "do_tell" | "silent";
  staleDays: number;
  briefingTime: string;
  customPrompt: string;
};
