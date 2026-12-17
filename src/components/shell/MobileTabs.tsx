"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";
import { PRIMARY_NAV, SECONDARY_NAV } from "./navigation";

export function MobileTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Sections" className="mobile-tabs fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-[color-mix(in_srgb,var(--panel)_94%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
        const Icon = item.icon; const active = item.match(pathname);
        return (
          <Link key={item.id} href={item.href} aria-current={active ? "page" : undefined}
            className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] no-underline", active ? "text-accent-ink" : "text-muted")}>
            <Icon size={19} strokeWidth={active ? 2.2 : 1.8} />{item.label}
          </Link>
        );
      })}
    </nav>
  );
}
