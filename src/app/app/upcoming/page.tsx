import type { Metadata } from "next";
import { TaskView } from "@/components/app/task-view";

export const metadata: Metadata = { title: "Upcoming" };

export default function Page() {
  return <TaskView view="upcoming" />;
}
