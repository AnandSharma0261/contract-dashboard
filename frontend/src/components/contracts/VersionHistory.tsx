"use client";

import { useState } from "react";
import clsx from "clsx";
import { diffWords } from "diff";
import { Eye, GitCompare, History, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import type { Change, Party, Snapshot, Version } from "@/lib/types";
import { formatDate, formatDateTime, timeAgo } from "@/lib/format";
import { EmptyState, ErrorState, Skeleton, Spinner } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";

const LABELS: Record<string, string> = {
  title: "Title",
  description: "Description",
  parties: "Parties",
  startDate: "Start date",
  endDate: "End date",
  status: "Status",
};

const partyText = (p: Party) => `${p.name}${p.role ? ` (${p.role})` : ""}${p.email ? ` · ${p.email}` : ""}`;

function showValue(field: string, v: unknown) {
  if (v === null || v === undefined || v === "") return <span className="italic text-slate-400">empty</span>;
  if (field === "startDate" || field === "endDate") return formatDate(String(v));
  return String(v);
}

function WordDiff({ from, to }: { from: string; to: string }) {
  const parts = diffWords(from || "", to || "");
  return (
    <p className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700">
      {parts.map((p, i) => (
        <span
          key={i}
          className={clsx(p.added && "rounded bg-emerald-100 text-emerald-900", p.removed && "rounded bg-red-100 text-red-800 line-through")}
        >
          {p.value}
        </span>
      ))}
    </p>
  );
}

function ChangeRow({ change }: { change: Change }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{LABELS[change.field] || change.field}</p>
      {change.field === "description" ? (
        <WordDiff from={String(change.from || "")} to={String(change.to || "")} />
      ) : change.type === "list" ? (
        <ul className="space-y-1.5 text-sm">
          {change.removed?.map((p, i) => (
            <li key={`r${i}`} className="flex items-center gap-2 rounded-md bg-red-50 px-2.5 py-1.5 text-red-800">
              <Minus className="size-3.5" /> {partyText(p)}
            </li>
          ))}
          {change.added?.map((p, i) => (
            <li key={`a${i}`} className="flex items-center gap-2 rounded-md bg-emerald-50 px-2.5 py-1.5 text-emerald-800">
              <Plus className="size-3.5" /> {partyText(p)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-md bg-red-50 px-3 py-2 text-red-800">
            <span className="mr-1 text-xs font-medium text-red-500">Before</span> <span className="line-through decoration-red-300">{showValue(change.field, change.from)}</span>
          </div>
          <div className="rounded-md bg-emerald-50 px-3 py-2 text-emerald-800">
            <span className="mr-1 text-xs font-medium text-emerald-600">After</span> {showValue(change.field, change.to)}
          </div>
        </div>
      )}
    </div>
  );
}

function SnapshotView({ s }: { s: Snapshot }) {
  return (
    <dl className="grid gap-4 text-sm">
      <div>
        <dt className="text-xs font-medium uppercase text-slate-500">Title</dt>
        <dd className="mt-1 font-medium text-slate-900">{s.title}</dd>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <dt className="text-xs font-medium uppercase text-slate-500">Status</dt>
          <dd className="mt-1">
            <StatusBadge status={s.status} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase text-slate-500">Start</dt>
          <dd className="mt-1">{formatDate(s.startDate)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase text-slate-500">End</dt>
          <dd className="mt-1">{formatDate(s.endDate)}</dd>
        </div>
      </div>
      <div>
        <dt className="text-xs font-medium uppercase text-slate-500">Parties</dt>
        <dd className="mt-1 space-y-1">{s.parties.map((p, i) => <p key={i}>{partyText(p)}</p>)}</dd>
      </div>
      <div>
        <dt className="text-xs font-medium uppercase text-slate-500">Description</dt>
        <dd className="mt-1 whitespace-pre-wrap text-slate-700">{s.description || <span className="italic text-slate-400">No description</span>}</dd>
      </div>
    </dl>
  );
}

interface CompareData {
  from: Version;
  to: Version;
  changes: Change[];
}

export function VersionHistory({ contractId }: { contractId: string }) {
  const { data, loading, error, refetch } = useApi((signal) => api.get<Version[]>(`/contracts/${contractId}/versions`, undefined, signal), [contractId]);
  const [selected, setSelected] = useState<number[]>([]);
  const [viewing, setViewing] = useState<Version | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [compare, setCompare] = useState<CompareData | null>(null);
  const [comparing, setComparing] = useState(false);

  const toggle = (v: number) =>
    setSelected((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v].slice(-2)));

  const openVersion = async (v: number) => {
    setViewLoading(true);
    try {
      const res = await api.get<Version>(`/contracts/${contractId}/versions/${v}`);
      setViewing(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setViewLoading(false);
    }
  };

  const runCompare = async (a: number, b: number) => {
    const [from, to] = a < b ? [a, b] : [b, a];
    setComparing(true);
    try {
      const res = await api.get<CompareData>(`/contracts/${contractId}/versions/compare`, { from, to });
      setCompare(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setComparing(false);
    }
  };

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (loading && !data)
    return (
      <div className="space-y-3 p-5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  if (!data?.length) return <EmptyState icon={<History className="size-6" />} title="No versions yet" />;

  return (
    <div>
      <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          {selected.length === 2 ? `Selected v${Math.min(...selected)} and v${Math.max(...selected)}` : "Pick any two versions to compare them."}
        </p>
        <Button size="sm" variant="secondary" icon={<GitCompare className="size-4" />} disabled={selected.length !== 2} loading={comparing} onClick={() => runCompare(selected[0], selected[1])}>
          Compare selected
        </Button>
      </div>
      <ul className="divide-y divide-slate-100">
        {data.map((v, i) => {
          const prev = data[i + 1];
          return (
            <li key={v.id} className={clsx("flex items-start gap-3 px-5 py-4", selected.includes(v.version) && "bg-brand-50/50")}>
              <input
                type="checkbox"
                checked={selected.includes(v.version)}
                onChange={() => toggle(v.version)}
                className="mt-1 size-4 rounded border-slate-300 accent-brand-600"
                aria-label={`Select version ${v.version}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-medium text-white">v{v.version}</span>
                  {i === 0 && <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">Current</span>}
                  <span className="text-sm text-slate-700">
                    by <span className="font-medium">{v.changedBy?.name || "System"}</span>
                  </span>
                  <span className="text-xs text-slate-400" title={formatDateTime(v.createdAt)}>
                    · {timeAgo(v.createdAt)}
                  </span>
                </div>
                {v.note && <p className="mt-1 text-sm text-slate-600">{v.note}</p>}
                {v.version > 1 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {v.changedFields.map((f) => (
                      <span key={f} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                        {LABELS[f] || f}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" icon={<Eye className="size-4" />} onClick={() => openVersion(v.version)} disabled={viewLoading}>
                  <span className="hidden sm:inline">View</span>
                </Button>
                {prev && (
                  <Button size="sm" variant="ghost" icon={<GitCompare className="size-4" />} onClick={() => runCompare(prev.version, v.version)} disabled={comparing}>
                    <span className="hidden sm:inline">Diff</span>
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={`Version ${viewing?.version}`} description={viewing ? `Saved ${formatDateTime(viewing.createdAt)} by ${viewing.changedBy?.name || "System"}` : ""} size="lg">
        {viewing && <SnapshotView s={viewing.snapshot} />}
      </Modal>

      <Modal
        open={!!compare}
        onClose={() => setCompare(null)}
        title={compare ? `Changes from v${compare.from.version} to v${compare.to.version}` : ""}
        description={compare ? `${compare.changes.length} field${compare.changes.length === 1 ? "" : "s"} changed` : ""}
        size="xl"
      >
        {comparing ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : compare?.changes.length ? (
          <div className="space-y-3">
            {compare.changes.map((c) => (
              <ChangeRow key={c.field} change={c} />
            ))}
          </div>
        ) : (
          <EmptyState title="No differences" message="These two versions are the same." />
        )}
      </Modal>
    </div>
  );
}
