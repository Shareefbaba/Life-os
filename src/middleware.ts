import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * LOGIN WALL DISABLED (temporary — re-enable by restoring the
 * "!user && !isPublic" redirect block below, removed on request).
 * Routes are no longer force-redirected to /login. Pages that need a
 * signed-in user (almost all of them — data is RLS-scoped per user) fall
 * back to a friendly "sign in to see this" message instead of crashing;
 * see src/app/(app)/layout.tsx.
 */
export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: keep getUser() between client creation and returning the
  // response — it refreshes expired sessions for RSCs.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (user && (pathname === "/login" || pathname === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and the PWA files. API routes are
     * included on purpose: cron/ingest routes get their own token auth in
     * Phase 2 and live under /api which we exclude here.
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icon-.*\\.png|api/).*)",
  ],
};
