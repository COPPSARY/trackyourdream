import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { Shell } from "@/components/app/shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/");
  const name = (user.user_metadata?.full_name ?? user.user_metadata?.name ?? null) as string | null;
  return <Shell user={{ id: user.id, name: name ?? (user.is_anonymous ? "Guest" : null), email: user.email ?? null }}>{children}</Shell>;
}
