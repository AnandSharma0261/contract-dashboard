import clsx from "clsx";
import type { ContractStatus } from "@/lib/types";

export const statusStyles: Record<ContractStatus, { badge: string; dot: string; bar: string }> = {
  Draft: { badge: "bg-slate-100 text-slate-700 ring-slate-500/20", dot: "bg-slate-400", bar: "bg-slate-400" },
  Active: { badge: "bg-blue-50 text-blue-700 ring-blue-600/20", dot: "bg-blue-500", bar: "bg-blue-500" },
  Executed: { badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500", bar: "bg-emerald-500" },
  Expired: { badge: "bg-amber-50 text-amber-800 ring-amber-600/20", dot: "bg-amber-500", bar: "bg-amber-500" },
};

export function StatusBadge({ status, className }: { status: ContractStatus; className?: string }) {
  const s = statusStyles[status];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        s.badge,
        className
      )}
    >
      <span className={clsx("size-1.5 rounded-full", s.dot)} />
      {status}
    </span>
  );
}
