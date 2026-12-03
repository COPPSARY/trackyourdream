import { TaskView } from "@/components/app/task-view";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaskView view={{ project: id }} />;
}
