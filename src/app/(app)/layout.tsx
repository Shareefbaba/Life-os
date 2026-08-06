import Link from "next/link";
import { LogOutIcon } from "lucide-react";

import { signOut } from "@/app/(auth)/actions";
import { BottomNav, SidebarNav } from "@/components/layout/nav";
import { ServiceWorkerRegister } from "@/components/layout/sw-register";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getUser();

  // Login wall is disabled for now (see middleware.ts). Every page's data is
  // scoped to auth.uid() via RLS, so without a signed-in user there's simply
  // nothing to query — show that plainly instead of letting each page crash
  // on a null user.
  if (!user) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-lg font-semibold">Sign in to see your Life OS</h1>
        <p className="text-muted-foreground max-w-sm text-sm">
          Your data (tasks, habits, wellbeing, and everything else) is
          private per account, so there&apos;s nothing to show until you sign
          in.
        </p>
        <Button asChild>
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <ServiceWorkerRegister />
      {/* Desktop sidebar */}
      <aside className="bg-card/50 sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-4 border-r py-4 md:flex">
        <Link href="/" className="px-6 text-lg font-semibold tracking-tight">
          Aurelius
        </Link>
        <SidebarNav />
        <div className="mt-auto flex items-center justify-between px-4">
          <ThemeToggle />
          <form action={signOut}>
            <Button variant="ghost" size="icon" aria-label="Sign out">
              <LogOutIcon className="size-4" />
            </Button>
          </form>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="bg-background/95 sticky top-0 z-30 flex items-center justify-between border-b px-4 py-2 backdrop-blur md:hidden">
          <Link href="/" className="text-base font-semibold tracking-tight">
            Aurelius
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <form action={signOut}>
              <Button variant="ghost" size="icon" aria-label="Sign out">
                <LogOutIcon className="size-4" />
              </Button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 sm:px-6 md:pb-8">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
