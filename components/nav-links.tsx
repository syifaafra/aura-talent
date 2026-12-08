"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/nav";
import { cn } from "./ui";

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  // The first item is the section home and must only match exactly.
  const home = items[0]?.href;
  return (
    <ul className="flex gap-1.5 overflow-x-auto pb-1 lg:block lg:space-y-1.5 lg:overflow-visible lg:pb-0">
      {items.map((item) => {
        const active =
          item.href === home
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href} className="shrink-0 lg:shrink">
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "block whitespace-nowrap rounded-xl px-4 py-2.5 text-[1.2rem] leading-snug lg:whitespace-normal lg:py-3.5 lg:text-[1.3rem]",
                active
                  ? "bg-brand-soft font-semibold text-brand"
                  : "font-medium text-ink hover:bg-canvas",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
