import Link from "next/link";
import { redirect } from "next/navigation";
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
  if (!user) redirect("/login");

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
