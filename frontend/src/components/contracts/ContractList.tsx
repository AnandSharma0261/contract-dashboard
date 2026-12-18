"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDownUp, CalendarRange, Download, FileSearch, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, toQueryString } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { useDebounce } from "@/hooks/useDebounce";
import { useRealtime } from "@/store/realtime";
import { useIsAdmin } from "@/store/auth";
import { STATUSES, type Contract, type ContractStatus } from "@/lib/types";
import { formatDate, timeAgo } from "@/lib/format";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { StatusBadge, statusStyles } from "@/components/ui/StatusBadge";
import { Pagination } from "@/components/ui/Pagination";
import { Button, buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/Modal";
import { PageHeader } from "@/components/layout/PageHeader";

const SORTS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "updatedAt:desc", label: "Recently updated" },
  { value: "updatedAt:asc", label: "Least recently updated" },
  { value: "title:asc", label: "Title A–Z" },
  { value: "endDate:asc", label: "Ending soonest" },
];

const DATE_FIELDS = [
  { value: "startDate", label: "Start date" },
  { value: "endDate", label: "End date" },
  { value: "createdAt", label: "Created date" },
];

export function ContractList({ trash = false }: { trash?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const isAdmin = useIsAdmin();
  const tick = useRealtime((s) => s.tick);

  // filters live in the url so links and refresh keep them
  const filters = useMemo(
    () => ({
      search: params.get("search") || "",
      status: (params.get("status")?.split(",").filter((s) => STATUSES.includes(s as ContractStatus)) || []) as ContractStatus[],
      dateField: params.get("dateField") || "startDate",
      from: params.get("from") || "",
      to: params.get("to") || "",
      sortBy: params.get("sortBy") || (trash ? "updatedAt" : "createdAt"),
      order: params.get("order") || "desc",
      mine: params.get("mine") === "true",
      page: Math.max(1, Number(params.get("page")) || 1),
      limit: Number(params.get("limit")) || 10,
    }),
    [params, trash]
  );

  const [searchText, setSearchText] = useState(filters.search);
  const debouncedSearch = useDebounce(searchText.trim(), 400);
  const [restoreTarget, setRestoreTarget] = useState<Contract | null>(null);
  const [restoring, setRestoring] = useState(false);

  const update = (patch: Record<string, string | number | boolean | string[] | undefined>, resetPage = true) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      const val = Array.isArray(v) ? v.join(",") : v === undefined || v === false ? "" : String(v);
      if (val) next.set(k, val);
      else next.delete(k);
    }
    if (resetPage) next.delete("page");
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  // push the debounced search into the url
  useEffect(() => {
    if (debouncedSearch !== filters.search) update({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const query = {
    page: filters.page,
    limit: filters.limit,
    search: filters.search || undefined,
    status: filters.status,
    dateField: filters.from || filters.to ? filters.dateField : undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    sortBy: filters.sortBy,
    order: filters.order,
    mine: filters.mine ? "true" : undefined,
    deleted: trash ? "only" : undefined,
  };
  const queryKey = JSON.stringify(query);

  const { data, pagination, loading, error, refetch } = useApi(
    (signal) => api.get<Contract[]>("/contracts", query, signal),
    [queryKey]
  );

  useEffect(() => {
    if (tick) refetch();
  }, [tick, refetch]);

  // went past the last page (e.g. after deletes), jump back
  useEffect(() => {
    if (pagination && pagination.total > 0 && filters.page > pagination.totalPages) update({ page: pagination.totalPages }, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination, filters.page]);

  const hasFilters = Boolean(filters.search || filters.status.length || filters.from || filters.to || filters.mine);

  const clearAll = () => {
    setSearchText("");
    router.replace(pathname, { scroll: false });
  };

  const toggleStatus = (s: ContractStatus) =>
    update({ status: filters.status.includes(s) ? filters.status.filter((x) => x !== s) : [...filters.status, s] });

  const exportHref = `/api/contracts/export/csv${toQueryString({ ...query, page: undefined, limit: undefined })}`;

  const doRestore = async () => {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      await api.post(`/contracts/${restoreTarget.id}/restore`);
      toast.success("Contract restored");
      setRestoreTarget(null);
      refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRestoring(false);
    }
  };

  const items = data || [];
  const firstLoad = loading && !data;

  return (
    <>
      <PageHeader
        title={trash ? "Trash" : "Contracts"}
        description={trash ? "Deleted contracts. Restore them to bring them back." : "Search, filter and manage all your contracts."}
        actions={
          !trash && (
            <>
              <a href={exportHref} className={buttonClass("secondary")} download>
                <Download className="size-4" /> Export CSV
              </a>
              <Link href="/contracts/new" className={buttonClass()}>
                <Plus className="size-4" /> New contract
              </Link>
            </>
          )
        }
      />

      <Card>
        {/* toolbar */}
        <div className="space-y-3 border-b border-slate-100 p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by title or party name…"
                className={inputClass(undefined, "h-10 w-full pl-9 pr-9")}
                aria-label="Search contracts"
                maxLength={100}
              />
              {searchText && (
                <button onClick={() => setSearchText("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600" aria-label="Clear search">
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <CalendarRange className="size-4 text-slate-400" />
                <select value={filters.dateField} onChange={(e) => update({ dateField: e.target.value })} className={inputClass(undefined, "h-10 w-auto")} aria-label="Date field">
                  {DATE_FIELDS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => update({ from: e.target.value })} className={inputClass(undefined, "h-10 w-36")} aria-label="From date" />
                <span className="text-sm text-slate-400">to</span>
                <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => update({ to: e.target.value })} className={inputClass(undefined, "h-10 w-36")} aria-label="To date" />
              </div>
              <div className="flex items-center gap-1.5">
                <ArrowDownUp className="size-4 text-slate-400" />
                <select
                  value={`${filters.sortBy}:${filters.order}`}
                  onChange={(e) => {
                    const [sortBy, order] = e.target.value.split(":");
                    update({ sortBy, order });
                  }}
                  className={inputClass(undefined, "h-10 w-auto")}
                  aria-label="Sort"
                >
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STATUSES.map((s) => {
              const on = filters.status.includes(s);
              return (
                <button
                  key={s}
                  onClick={() => toggleStatus(s)}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition",
                    on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  )}
                  aria-pressed={on}
                >
                  <span className={clsx("size-1.5 rounded-full", statusStyles[s].dot)} />
                  {s}
                </button>
              );
            })}
            {isAdmin && !trash && (
              <label className="ml-1 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                <input type="checkbox" checked={filters.mine} onChange={(e) => update({ mine: e.target.checked })} className="size-3.5 rounded border-slate-300 accent-brand-600" />
                Only mine
              </label>
            )}
            {hasFilters && (
              <button onClick={clearAll} className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                <X className="size-3.5" /> Clear filters
              </button>
            )}
          </div>
        </div>

        {/* body */}
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : firstLoad ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={<FileSearch className="size-6" />}
              title="No contracts match your filters"
              message="Try a different search or clear the filters."
              action={<Button variant="secondary" size="sm" onClick={clearAll}>Clear filters</Button>}
            />
          ) : trash ? (
            <EmptyState icon={<Trash2 className="size-6" />} title="Trash is empty" message="Deleted contracts will show up here." />
          ) : (
            <EmptyState
              title="No contracts yet"
              message="Create your first contract to get started."
              action={
                <Link href="/contracts/new" className={buttonClass("primary", "sm")}>
                  <Plus className="size-4" /> New contract
                </Link>
              }
            />
          )
        ) : (
          <div className={clsx("transition-opacity", loading && "pointer-events-none opacity-60")}>
            {/* desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3">Contract</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">{trash ? "Deleted" : "Updated"}</th>
                    {trash && <th className="px-4 py-3" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr
                      key={c.id}
                      className="group cursor-pointer hover:bg-slate-50"
                      onClick={() => router.push(`/contracts/${c.id}`)}
                    >
                      <td className="max-w-sm px-4 py-3">
                        <Link href={`/contracts/${c.id}`} className="block truncate font-medium text-slate-900 group-hover:text-brand-700" onClick={(e) => e.stopPropagation()}>
                          {c.title}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{c.parties.map((p) => p.name).join(" · ")}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(c.startDate)} <span className="text-slate-400">→</span> {formatDate(c.endDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{c.owner?.name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500" title={c.updatedAt}>
                        {timeAgo(trash && c.deletedAt ? c.deletedAt : c.updatedAt)}
                      </td>
                      {trash && (
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<RotateCcw className="size-3.5" />}
                            onClick={(e) => {
                              e.stopPropagation();
                              setRestoreTarget(c);
                            }}
                          >
                            Restore
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* mobile cards */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {items.map((c) => (
                <li key={c.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/contracts/${c.id}`} className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{c.title}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{c.parties.map((p) => p.name).join(" · ")}</p>
                    </Link>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {formatDate(c.startDate)} → {formatDate(c.endDate)}
                    </span>
                    {trash ? (
                      <Button size="sm" variant="secondary" onClick={() => setRestoreTarget(c)} icon={<RotateCcw className="size-3.5" />}>
                        Restore
                      </Button>
                    ) : (
                      <span>{timeAgo(c.updatedAt)}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {pagination && (
              <Pagination
                pagination={pagination}
                onPage={(page) => update({ page }, false)}
                onLimit={(limit) => update({ limit })}
              />
            )}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!restoreTarget}
        title="Restore contract?"
        message={`“${restoreTarget?.title}” will be visible again to everyone who had access.`}
        confirmLabel="Restore"
        loading={restoring}
        onConfirm={doRestore}
        onClose={() => setRestoreTarget(null)}
      />
    </>
  );
}
