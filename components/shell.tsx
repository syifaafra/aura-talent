import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { logout } from "@/lib/actions";
import { ROLE_LABEL, fmtDateTime, roleGroup, type RoleKey } from "@/lib/db";
import { NAV } from "@/lib/nav";
import { notificationsFor, unreadCount } from "@/lib/queries";
import { readSession } from "@/lib/session";
import { NavLinks } from "./nav-links";
import { NotificationBell, type NotifItem } from "./notification-bell";

function notifHref(role: RoleKey, proposalId?: string) {
  if (!proposalId) return undefined;
  switch (roleGroup(role)) {
    case "approver":
      return `/approver/usulan/${proposalId}`;
    case "hr":
      return `/hr/persetujuan/${proposalId}`;
    case "karyawan":
      return "/karyawan/status";
    case "atasan":
      return "/atasan/status";
  }
}

export function Footer() {
  return (
    <footer className="flex min-h-14 shrink-0 flex-col items-start justify-center gap-1 border-t border-line bg-white px-4 py-3 text-base text-muted sm:flex-row sm:items-center sm:justify-between lg:px-10">
      <span>© 2026 AURA Talent · PT Pupuk Sriwidjaja Palembang</span>
      <span>Pusat bantuan</span>
    </footer>
  );
}

function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-3 lg:gap-6">
      <Link href="/" aria-label="AURA Talent" className="flex w-44 shrink-0 items-center pl-3 sm:w-56 lg:w-72 lg:pl-6">
        <Image
          src="/brand/logo-header.png"
          alt="Pupuk Sriwidjaja Palembang"
          width={504}
          height={119}
          priority
          className="h-[3.2rem] w-auto max-w-full object-contain object-left lg:h-[3.9rem]"
        />
      </Link>
      <span className="text-[1.35rem] font-semibold text-white sm:text-[1.75rem]">AURA Talent</span>
    </div>
  );
}

/** Header for screens that are shown after login but before a role is chosen. */
export async function SessionHeader() {
  const session = await readSession();
  if (!session) redirect("/login");
  return (
    <header className="flex min-h-[5.4rem] shrink-0 flex-wrap items-center justify-between gap-y-1 bg-brand py-2 pr-3 text-white lg:pr-8">
      <Brand />
      <div className="flex items-center gap-2 text-base font-medium lg:gap-6 lg:text-[1.2rem]">
        <span className="hidden sm:inline">{session.user.name}</span>
        <form action={logout}>
          <button type="submit" className="rounded-lg px-3 py-2 hover:bg-white/10">
            Keluar
          </button>
        </form>
      </div>
    </header>
  );
}

export async function Shell({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (!session) redirect("/login");
  if (!session.role) redirect("/peran");

  const { user, role } = session;
  const group = roleGroup(role);
  const items: NotifItem[] = notificationsFor(role).map((n) => ({
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    time: fmtDateTime(n.at),
    read: n.read,
    href: notifHref(role, n.proposalId),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex min-h-[5.4rem] shrink-0 flex-wrap items-center justify-between gap-y-1 bg-brand py-2 pr-3 text-white lg:pr-8">
        <Brand />
        <div className="flex flex-wrap items-center justify-end gap-1 text-base font-medium lg:gap-4 lg:text-[1.2rem]">
          <NotificationBell items={items} unread={unreadCount(role)} />
          <span className="hidden text-white/90 xl:inline">{user.name}</span>
          {user.roles.length > 1 ? (
            <Link href="/peran" className="rounded-lg px-2 py-2 hover:bg-white/10 lg:px-3" title="Ganti peran">
              <span className="hidden sm:inline">Peran: </span>
              {ROLE_LABEL[role]}
            </Link>
          ) : (
            <span className="px-2 lg:px-3">
              <span className="hidden sm:inline">Peran: </span>
              {ROLE_LABEL[role]}
            </span>
          )}
          <form action={logout}>
            <button type="submit" className="rounded-lg px-2 py-2 hover:bg-white/10 lg:px-3">
              Keluar
            </button>
          </form>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="w-full shrink-0 border-b border-line bg-white px-3 py-2 lg:w-80 lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
          <p className="mb-4 hidden px-3 text-sm font-semibold uppercase tracking-wide text-muted lg:block">Ruang kerja</p>
          <NavLinks items={NAV[group]} />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:pb-8 lg:pt-10">{children}</main>
      </div>
      <Footer />
    </div>
  );
}

export function ShellFallback() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="h-[5.4rem] bg-brand" />
      <div className="flex flex-1">
        <div className="hidden w-80 border-r border-line bg-white lg:block" />
        <div className="flex-1 p-8 text-muted">Memuat…</div>
      </div>
    </div>
  );
}
