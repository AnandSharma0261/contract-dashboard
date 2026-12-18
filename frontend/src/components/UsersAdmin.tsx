"use client";

import { useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { useDebounce } from "@/hooks/useDebounce";
import { useAuth } from "@/store/auth";
import type { Role, User } from "@/lib/types";
import { formatDate, initials, timeAgo } from "@/lib/format";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { inputClass } from "@/components/ui/Field";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader } from "@/components/layout/PageHeader";

export function UsersAdmin() {
  const me = useAuth((s) => s.user);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search.trim(), 400);
  const [savingId, setSavingId] = useState<string | null>(null);

  const { data, pagination, loading, error, refetch, setData } = useApi(
    (signal) => api.get<User[]>("/users", { page, limit: 10, search: q || undefined }, signal),
    [page, q]
  );

  const save = async (u: User, patch: { role?: Role; isActive?: boolean }) => {
    setSavingId(u.id);
    try {
      const { data: updated } = await api.patch<User>(`/users/${u.id}`, patch);
      setData((data || []).map((x) => (x.id === u.id ? updated : x)));
      toast.success(`${updated.name} updated`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <PageHeader title="Users" description="Manage roles and access. New signups are always normal users." />
      <Card>
        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email…"
              className={inputClass(undefined, "h-10 w-full pl-9")}
            />
          </div>
        </div>
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : loading && !data ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data?.length ? (
          <EmptyState title="No users found" />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.map((u) => {
                const isMe = u.id === me?.id;
                return (
                  <li key={u.id} className={clsx("flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center", !u.isActive && "opacity-60")}>
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{initials(u.name)}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {u.name} {isMe && <span className="text-xs font-normal text-slate-400">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                    <div className="hidden w-40 text-xs text-slate-500 md:block">
                      <p>Joined {formatDate(u.createdAt)}</p>
                      <p>{u.lastLoginAt ? `Last seen ${timeAgo(u.lastLoginAt)}` : "Never logged in"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={u.role}
                        disabled={isMe || savingId === u.id}
                        onChange={(e) => save(u, { role: e.target.value as Role })}
                        className={inputClass(undefined, "h-9 w-28")}
                        aria-label={`Role for ${u.name}`}
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button
                        disabled={isMe || savingId === u.id}
                        onClick={() => save(u, { isActive: !u.isActive })}
                        className={clsx(
                          "h-9 w-24 rounded-lg border text-sm font-medium transition disabled:opacity-50",
                          u.isActive ? "border-slate-300 text-slate-700 hover:bg-slate-50" : "border-emerald-300 bg-emerald-50 text-emerald-700"
                        )}
                      >
                        {u.isActive ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {pagination && <Pagination pagination={pagination} onPage={setPage} />}
          </>
        )}
      </Card>
    </>
  );
}
