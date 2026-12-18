"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { ArrowRightLeft, Clock, FilePlus2, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { AuditAction, AuditLog, Pagination } from "@/lib/types";
import { formatDateTime, timeAgo } from "@/lib/format";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";

const ICONS: Record<AuditAction, { icon: typeof Clock; tone: string }> = {
  CREATED: { icon: FilePlus2, tone: "bg-brand-50 text-brand-600" },
  UPDATED: { icon: Pencil, tone: "bg-sky-50 text-sky-600" },
  STATUS_CHANGED: { icon: ArrowRightLeft, tone: "bg-violet-50 text-violet-600" },
  DELETED: { icon: Trash2, tone: "bg-red-50 text-red-600" },
  RESTORED: { icon: RotateCcw, tone: "bg-emerald-50 text-emerald-600" },
  AUTO_EXPIRED: { icon: Clock, tone: "bg-amber-50 text-amber-600" },
};

export function ActivityTimeline({ contractId }: { contractId: string }) {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const reqKey = `${page}#${retry}`;
  const [state, setState] = useState<{ key: string; items: AuditLog[]; pagination: Pagination | null; error: string | null }>({
    key: "",
    items: [],
    pagination: null,
    error: null,
  });

  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get<AuditLog[]>(`/contracts/${contractId}/activity`, { page, limit: 15 }, ctrl.signal)
      .then((res) =>
        setState((s) => ({
          key: reqKey,
          items: page === 1 ? res.data : [...s.items, ...res.data],
          pagination: res.pagination || null,
          error: null,
        }))
      )
      .catch((err) => {
        if (err.name !== "AbortError") setState((s) => ({ ...s, key: reqKey, error: errorMessage(err) }));
      });
    return () => ctrl.abort();
  }, [contractId, page, reqKey]);

  const { items, pagination, error } = state;
  const loading = state.key !== reqKey;

  if (error && !items.length) return <ErrorState error={error} onRetry={() => setRetry((n) => n + 1)} />;
  if (loading && !items.length)
    return (
      <div className="space-y-4 p-5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  if (!items.length) return <EmptyState title="No activity yet" />;

  return (
    <div className="p-5">
      <ol className="relative">
        {items.map((log, i) => {
          const { icon: Icon, tone } = ICONS[log.action] || ICONS.UPDATED;
          const last = i === items.length - 1;
          return (
            <li key={log.id} className="relative flex gap-4 pb-6 last:pb-0">
              {!last && <span className="absolute left-4 top-9 -ml-px h-[calc(100%-2.25rem)] w-px bg-slate-200" />}
              <span className={clsx("relative flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white", tone)}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <p className="text-sm text-slate-900">
                  <span className="font-medium">{log.actor?.name || "System"}</span>{" "}
                  <span className="text-slate-600">{log.message?.charAt(0).toLowerCase() + log.message?.slice(1)}</span>
                </p>
                {log.meta?.note && <p className="mt-1 rounded-md bg-slate-50 px-2.5 py-1.5 text-xs italic text-slate-600">“{log.meta.note}”</p>}
                <p className="mt-1 text-xs text-slate-400" title={formatDateTime(log.createdAt)}>
                  {timeAgo(log.createdAt)}
                  {log.meta?.version ? ` · v${log.meta.version}` : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {pagination && pagination.page < pagination.totalPages && (
        <div className="mt-6 text-center">
          <Button variant="secondary" size="sm" loading={loading} onClick={() => setPage(pagination.page + 1)}>
            Load older activity
          </Button>
        </div>
      )}
    </div>
  );
}
