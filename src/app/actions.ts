"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { GOOGLE_CALENDAR } from "@/lib/features";

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Google sign-in handled by Supabase. Calendar access is only requested while that feature is on. */
export async function signInWithGoogle(form?: FormData) {
  if (form?.get("next") === "calendar") (await cookies()).set("tyd_next", "calendar", { path: "/", maxAge: 600, httpOnly: true, sameSite: "lax" });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await origin()}/auth/callback`,
      ...(GOOGLE_CALENDAR && {
        scopes: ["calendar.events", "calendar.calendarlist.readonly", "tasks"].map((s) => `https://www.googleapis.com/auth/${s}`).join(" "),
        queryParams: { access_type: "offline", prompt: "consent" },
      }),
    },
  });
  if (error || !data.url) redirect("/?error=google");
  redirect(data.url);
}

/** Dev-only guest login (needs "Allow anonymous sign-ins" enabled in Supabase). */
export async function signInAsGuest() {
  if (process.env.NODE_ENV === "production") redirect("/");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInAnonymously();
  if (error) redirect("/?error=guest");
  redirect("/app/today");
}
