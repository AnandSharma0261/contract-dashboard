"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRightLeft, Calendar, Check, Download, Lock, Pencil, RefreshCw, RotateCcw, Trash2, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { useRealtime } from "@/store/realtime";
import { useAuth } from "@/store/auth";
import type { Contract, ContractStatus } from "@/lib/types";
import { daysLeft, formatDate, formatDateTime, initials, timeAgo } from "@/lib/format";
import { Card, ErrorState, PageLoader } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button, buttonClass } from "@/components/ui/Button";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Field, Input } from "@/components/ui/Field";
import { ActivityTimeline } from "./ActivityTimeline";
import { VersionHistory } from "./VersionHistory";

const FLOW: ContractStatus[] = ["Draft", "Active", "Executed", "Expired"];
const TABS = ["Overview", "Activity", "Versions"] as const;

function StatusStepper({ status }: { status: ContractStatus }) {
  const current = FLOW.indexOf(status);
  return (
    <ol className="flex items-center">
      {FLOW.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={s} className={clsx("flex items-center", i < FLOW.length - 1 && "flex-1")}>
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={clsx(
                  "flex size-7 items-center justify-center rounded-full text-xs font-semibold",
                  done && "bg-brand-600 text-white",
                  now && "bg-brand-600 text-white ring-4 ring-brand-100",
                  !done && !now && "bg-slate-100 text-slate-400"
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className={clsx("text-xs", now ? "font-semibold text-slate-900" : "text-slate-500")}>{s}</span>
            </div>
            {i < FLOW.length - 1 && <div className={clsx("mx-2 mb-5 h-0.5 flex-1 rounded", i < current ? "bg-brand-600" : "bg-slate-200")} />}
          </li>
        );
      })}
    </ol>
  );
}

export function ContractDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const me = useAuth((s) => s.user);
  const lastEvent = useRealtime((s) => s.lastEvent);
  const { data: c, loading, error, refetch, setData } = useApi((signal) => api.get<Contract>(`/contracts/${id}`, undefined, signal), [id]);

  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [refreshKey, setRefreshKey] = useState(0);
  const [handledEvent, setHandledEvent] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<ContractStatus | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const reload = () => {
    setHandledEvent(lastEvent?.at || null);
    refetch();
    setRefreshKey((k) => k + 1);
  };

  if (error) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <Card>
        <ErrorState
          error={notFound ? "This contract doesn't exist or you don't have access to it." : error}
          onRetry={notFound ? undefined : refetch}
        />
        {notFound && (
          <div className="pb-10 text-center">
            <Link href="/contracts" className={buttonClass("secondary", "sm")}>
              Back to contracts
            </Link>
          </div>
        )}
      </Card>
    );
  }
  if (loading && !c) return <PageLoader />;
  if (!c) return null;

  // someone else changed this contract while we are looking at it
  let staleBy: string | null = null;
  if (lastEvent && lastEvent.contractId === c.id && lastEvent.actor?.id !== me?.id && lastEvent.at !== handledEvent) {
    const who = lastEvent.actor?.name || "System";
    if (lastEvent.type === "deleted" && !c.isDeleted) staleBy = `${who} deleted this contract`;
    else if (lastEvent.version > c.version || (lastEvent.type === "restored" && c.isDeleted)) staleBy = `${who} updated this contract`;
  }

  const left = daysLeft(c.endDate);
  const locked = c.status === "Executed" || c.status === "Expired";
  const canEditContent = c.permissions.canEdit && !locked;

  const changeStatus = async () => {
    if (!statusTarget) return;
    setBusy(true);
    try {
      const { data } = await api.patch<Contract>(`/contracts/${c.id}/status`, {
        status: statusTarget,
        version: c.version,
        note: statusNote.trim() || undefined,
      });
      setData(data);
      setRefreshKey((k) => k + 1);
      toast.success(`Status changed to ${statusTarget}`);
      setStatusTarget(null);
      setStatusNote("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error("Someone else changed this contract. Reloaded the latest version.");
        setStatusTarget(null);
        reload();
      } else if (err instanceof ApiError && Array.isArray(err.details)) {
        toast.error(err.message, { description: (err.details as { message: string }[]).map((d) => d.message).join(". ") });
      } else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/contracts/${c.id}`);
      toast.success("Contract moved to trash");
      router.push("/contracts");
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    try {
      const { data } = await api.post<Contract>(`/contracts/${c.id}/restore`);
      setData(data);
      setRefreshKey((k) => k + 1);
      toast.success("Contract restored");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link href="/contracts" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> All contracts
      </Link>

      {staleBy && (
        <div className="animate-in mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>{staleBy}. You are looking at an older copy.</span>
          <Button size="sm" variant="secondary" icon={<RefreshCw className="size-4" />} onClick={reload}>
            Reload
          </Button>
        </div>
      )}

      {c.isDeleted && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
          <span>This contract is in the trash (deleted {formatDateTime(c.deletedAt)}).</span>
          {c.permissions.canRestore && (
            <Button size="sm" variant="secondary" icon={<RotateCcw className="size-4" />} loading={busy} onClick={restore}>
              Restore
            </Button>
          )}
        </div>
      )}

      {/* header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{c.title}</h1>
            <StatusBadge status={c.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Version {c.version} · updated {timeAgo(c.updatedAt)}
            {c.updatedBy?.name ? ` by ${c.updatedBy.name}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/contracts/${c.id}/export/pdf`} className={buttonClass("secondary")} download>
            <Download className="size-4" /> PDF
          </a>
          {c.permissions.canEdit && (c.allowedTransitions?.length ?? 0) > 0 && (
            <div className="relative">
              <select
                value=""
                onChange={(e) => setStatusTarget(e.target.value as ContractStatus)}
                className={clsx(buttonClass("secondary"), "appearance-none pl-9 pr-4")}
                aria-label="Change status"
              >
                <option value="" disabled>
                  Change status
                </option>
                {c.allowedTransitions!.map((s) => (
                  <option key={s} value={s}>
                    Move to {s}
                  </option>
                ))}
              </select>
              <ArrowRightLeft className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            </div>
          )}
          {canEditContent && (
            <Link href={`/contracts/${c.id}/edit`} className={buttonClass("primary")}>
              <Pencil className="size-4" /> Edit
            </Link>
          )}
          {c.permissions.canDelete && (
            <Button variant="ghost" className="text-red-600 hover:bg-red-50" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          )}
        </div>
      </div>

      <Card className="mb-6 p-5">
        <StatusStepper status={c.status} />
        {locked && !c.isDeleted && (
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Lock className="size-3.5" /> {c.status} contracts are locked. Only the status can change now.
          </p>
        )}
        {!c.permissions.canEdit && !c.isDeleted && (
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Lock className="size-3.5" /> You are a party on this contract, so you can view it but not change it.
          </p>
        )}
      </Card>

      {/* tabs */}
      <div className="mb-4 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={clsx(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition",
              tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">Description</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {c.description || <span className="italic text-slate-400">No description added.</span>}
              </p>
            </Card>
            <Card>
              <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-semibold text-slate-900">Parties ({c.parties.length})</h2>
              <ul className="divide-y divide-slate-100">
                {c.parties.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(p.name)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                      {p.email && <p className="truncate text-xs text-slate-500">{p.email}</p>}
                    </div>
                    {p.role && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{p.role}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <Card className="h-fit p-5">
            <h2 className="text-sm font-semibold text-slate-900">Details</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Duration</dt>
                  <dd className="font-medium text-slate-900">
                    {formatDate(c.startDate)} → {formatDate(c.endDate)}
                  </dd>
                  {left !== null && c.status !== "Expired" && c.status !== "Draft" && (
                    <dd className={clsx("mt-0.5 text-xs", left < 0 ? "text-red-600" : left <= 30 ? "text-amber-600" : "text-slate-500")}>
                      {left < 0 ? `Ended ${-left} days ago` : `${left} days left`}
                    </dd>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <UserIcon className="mt-0.5 size-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Owner</dt>
                  <dd className="font-medium text-slate-900">{c.owner?.name}</dd>
                  <dd className="text-xs text-slate-500">{c.owner?.email}</dd>
                </div>
              </div>
              <div className="border-t border-slate-100 pt-4 text-xs text-slate-500">
                <p>Created {formatDateTime(c.createdAt)}</p>
                <p className="mt-1">Last updated {formatDateTime(c.updatedAt)}</p>
              </div>
            </dl>
          </Card>
        </div>
      )}

      {tab === "Activity" && (
        <Card>
          <ActivityTimeline key={`${refreshKey}-${c.version}`} contractId={c.id} />
        </Card>
      )}

      {tab === "Versions" && (
        <Card>
          <VersionHistory key={`${refreshKey}-${c.version}`} contractId={c.id} />
        </Card>
      )}

      <Modal
        open={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        title={`Move to ${statusTarget}?`}
        description={`Status will change from ${c.status} to ${statusTarget}.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setStatusTarget(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={changeStatus}>
              Change status
            </Button>
          </>
        }
      >
        {(statusTarget === "Executed" || statusTarget === "Expired") && (
          <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            After this the contract details will be locked and can&apos;t be edited.
          </p>
        )}
        <Field label="Note" hint="Optional, shows up in the activity timeline">
          <Input value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="e.g. Signed by both parties" maxLength={300} />
        </Field>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this contract?"
        message="It will move to the trash. An admin can restore it later."
        confirmLabel="Delete"
        danger
        loading={busy}
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
