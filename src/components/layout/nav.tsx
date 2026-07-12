"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3Icon,
  BookOpenIcon,
  CheckSquareIcon,
  GraduationCapIcon,
  HomeIcon,
  NotebookPenIcon,
  RepeatIcon,
  SettingsIcon,
  SparklesIcon,
  TargetIcon,
  WalletIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/tasks", label: "Tasks", icon: CheckSquareIcon },
  { href: "/goals", label: "Goals", icon: TargetIcon },
  { href: "/habits", label: "Habits", icon: RepeatIcon },
  { href: "/wellbeing", label: "Wellbeing", icon: SparklesIcon },
  { href: "/money", label: "Money", icon: WalletIcon },
  { href: "/learning", label: "Learning", icon: GraduationCapIcon },
  { href: "/journal", label: "Journal", icon: NotebookPenIcon },
  { href: "/reviews", label: "Reviews", icon: BookOpenIcon },
  { href: "/insights", label: "Insights", icon: BarChart3Icon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
] as const;

// Most-used destinations for the mobile bottom bar.
const MOBILE_ITEMS = NAV_ITEMS.filter((i) =>
  ["/", "/tasks", "/habits", "/wellbeing", "/journal"].includes(i.href)
);

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(pathname, href)
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          )}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="flex items-stretch justify-around">
        {MOBILE_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium",
              isActive(pathname, href)
                ? "text-primary"
                : "text-muted-foreground"
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
