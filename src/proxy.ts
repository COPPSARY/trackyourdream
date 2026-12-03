import type { NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|.*\.(?:svg|png|jpg|jpeg|gif|webp|otf|woff2?)$).*)"],
};
