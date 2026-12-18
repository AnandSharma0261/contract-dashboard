"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, FilePen, FileText, Hourglass, Plus } from "lucide-react";
import clsx from "clsx";
import { useEffect } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/store/auth";
import { useRealtime } from "@/store/realtime";
import { STATUSES, type Stats } from "@/lib/types";
import { daysLeft, formatDate, timeAgo } from "@/lib/format";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { StatusBadge, statusStyles } from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/layout/PageHeader";

const CARDS = [
  { key: "total", label: "Total contracts", icon: FileText, tone: "bg-brand-50 text-brand-600" },
  { key: "Active", label: "Active", icon: FilePen, tone: "bg-blue-50 text-blue-600" },
  { key: "Executed", label: "Executed", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600" },
  { key: "expiringSoon", label: "Ending in 30 days", icon: CalendarClock, tone: "bg-amber-50 text-amber-600" },
] as const;

export function Dashboard() {
  const user = useAuth((s) => s.user);
  const tick = useRealtime((s) => s.tick);
  const { data, loading, error, refetch } = useApi((signal) => api.get<Stats>("/contracts/stats", undefined, signal), []);

  // refresh numbers when something changes live
  useEffect(() => {
    if (tick) refetch();
  }, [tick, refetch]);

  const value = (key: (typeof CARDS)[number]["key"]) => {
    if (!data) return 0;
    if (key === "total") return data.total;
    if (key === "expiringSoon") return data.expiringSoon;
    return data.byStatus[key];
  };

  return (
    <>
      <PageHeader
        title={`Hello, ${user?.name.split(" ")[0]} 👋`}
        description={user?.role === "admin" ? "Here is what is happening across all contracts." : "Here is what is happening with your contracts."}
        actions={
          <Link href="/contracts/new" className={buttonClass()}>
            <Plus className="size-4" /> New contract
          </Link>
        }
      />

      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CARDS.map(({ key, label, icon: Icon, tone }) => (
              <Card key={key} className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">{label}</p>
                  <span className={clsx("flex size-9 items-center justify-center rounded-lg", tone)}>
                    <Icon className="size-4.5" />
                  </span>
                </div>
                {loading && !data ? <Skeleton className="mt-3 h-8 w-16" /> : <p className="mt-2 text-3xl font-semibold tracking-tight">{value(key)}</p>}
              </Card>
            ))}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <Card className="p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold text-slate-900">Status breakdown</h2>
              {loading && !data ? (
                <Skeleton className="mt-5 h-3 w-full" />
              ) : data && data.total > 0 ? (
                <>
                  <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-100">
                    {STATUSES.map((s) =>
                      data.byStatus[s] ? (
                        <div key={s} className={statusStyles[s].bar} style={{ width: `${(data.byStatus[s] / data.total) * 100}%` }} title={`${s}: ${data.byStatus[s]}`} />
                      ) : null
                    )}
                  </div>
                  <ul className="mt-5 space-y-3">
                    {STATUSES.map((s) => (
                      <li key={s}>
                        <Link href={`/contracts?status=${s}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                          <span className="flex items-center gap-2 text-slate-600">
                            <span className={clsx("size-2.5 rounded-full", statusStyles[s].dot)} />
                            {s}
                          </span>
                          <span className="font-medium text-slate-900">
                            {data.byStatus[s]}
                            <span className="ml-2 text-xs font-normal text-slate-400">{Math.round((data.byStatus[s] / data.total) * 100)}%</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <EmptyState title="No contracts yet" message="Create your first contract to see stats here." />
              )}
            </Card>

            <Card className="lg:col-span-3">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-semibold text-slate-900">Recently updated</h2>
                <Link href="/contracts?sortBy=updatedAt" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
                  View all <ArrowRight className="size-4" />
                </Link>
              </div>
              {loading && !data ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : data?.recent.length ? (
                <ul className="divide-y divide-slate-100">
                  {data.recent.map((c) => {
                    const left = daysLeft(c.endDate);
                    return (
                      <li key={c.id}>
                        <Link href={`/contracts/${c.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">{c.title}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                              <Hourglass className="size-3" />
                              {c.endDate ? `Ends ${formatDate(c.endDate)}` : "No end date"}
                              {left !== null && left >= 0 && left <= 30 && c.status !== "Expired" && (
                                <span className="ml-1 font-medium text-amber-600">· {left} days left</span>
                              )}
                            </p>
                          </div>
                          <StatusBadge status={c.status} />
                          <span className="hidden w-24 text-right text-xs text-slate-400 sm:block">{timeAgo(c.updatedAt)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState title="Nothing here yet" message="Recently changed contracts will show up here." />
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
