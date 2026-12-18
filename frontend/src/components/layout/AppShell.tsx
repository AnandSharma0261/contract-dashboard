"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { FileText, LayoutDashboard, LogOut, Menu, Trash2, Users, X, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/store/auth";
import { useRealtime } from "@/store/realtime";
import { setUnauthorizedHandler } from "@/lib/api";
import { initials } from "@/lib/format";
import { PageLoader } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/Button";
import { Logo } from "./Logo";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/contracts", label: "Contracts", icon: FileText },
  { href: "/trash", label: "Trash", icon: Trash2, admin: true },
  { href: "/users", label: "Users", icon: Users, admin: true },
];

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, status, loadMe, logout, clear } = useAuth();
  const { connected, connect, disconnect, lastEvent } = useRealtime();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clear();
    });
    if (useAuth.getState().status === "idle") loadMe();
  }, [loadMe, clear]);

  useEffect(() => {
    if (status === "guest") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  useEffect(() => {
    if (status !== "authed") return;
    connect();
    return () => disconnect();
  }, [status, connect, disconnect]);

  // small toast when someone else changes a contract
  useEffect(() => {
    if (!lastEvent || !user || lastEvent.actor?.id === user.id) return;
    const who = lastEvent.actor?.name || "System";
    toast.info(`${who} ${lastEvent.type} “${lastEvent.title}”`, { id: `${lastEvent.contractId}-${lastEvent.version}-${lastEvent.type}` });
  }, [lastEvent, user]);

  if (status !== "authed" || !user) return <PageLoader />;

  const isAdmin = user.role === "admin";
  const links = NAV.filter((n) => !n.admin || isAdmin);

  const onLogout = async () => {
    await logout();
    disconnect();
    router.replace("/login");
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo light />
        <button className="text-slate-400 lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu">
          <X className="size-5" />
        </button>
      </div>
      <div className="px-3 pb-2">
        <Link href="/contracts/new" onClick={() => setMenuOpen(false)} className={buttonClass("primary", "md", "w-full")}>
          <Plus className="size-4" /> New contract
        </Link>
      </div>
      <nav className="mt-2 flex-1 space-y-1 px-3">
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href) && !(href === "/contracts" && pathname === "/contracts/new"));
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className={clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
              )}
            >
              <Icon className="size-4.5" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-sm font-semibold text-brand-100">
            {initials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
          <button onClick={onLogout} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="Log out" aria-label="Log out">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-slate-900 lg:block">{sidebar}</aside>

      {/* mobile sidebar */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMenuOpen(false)} />
          <aside className="animate-in absolute inset-y-0 left-0 w-72 bg-slate-900">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur sm:px-6">
          <button className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <div className="flex-1" />
          <span
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
              connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
            )}
            title={connected ? "Live updates are on" : "Live updates are off"}
          >
            <span className={clsx("size-1.5 rounded-full", connected ? "animate-pulse bg-emerald-500" : "bg-slate-400")} />
            {connected ? "Live" : "Offline"}
          </span>
          <span
            className={clsx(
              "rounded-full px-2.5 py-1 text-xs font-medium capitalize",
              isAdmin ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-600"
            )}
          >
            {user.role}
          </span>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
