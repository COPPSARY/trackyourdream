import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { GCAL_COOKIE, cookieOptions, seal } from "@/lib/google";
import { GOOGLE_CALENDAR } from "@/lib/features";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const jar = await cookies();
      const next = jar.get("tyd_next")?.value === "calendar" ? "/app/calendar" : "/app/today";
      const res = NextResponse.redirect(`${origin}${next}`);
      res.cookies.delete("tyd_next");
      const s = data.session;
      if (GOOGLE_CALENDAR && s?.provider_token) {
        res.cookies.set(GCAL_COOKIE, seal({ uid: s.user.id, access: s.provider_token, refresh: s.provider_refresh_token ?? null, exp: Date.now() + 55 * 60 * 1000 }), cookieOptions);
      }
      return res;
    }
  }
  return NextResponse.redirect(`${origin}/?error=auth`);
}
