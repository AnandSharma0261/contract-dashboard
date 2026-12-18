import { ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import type { Pagination as P } from "@/lib/types";

interface Props {
  pagination: P;
  onPage: (page: number) => void;
  onLimit?: (limit: number) => void;
}

// page numbers with dots, like 1 … 4 5 6 … 10
function pages(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current, current - 1, current + 1]);
  const list = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

export function Pagination({ pagination, onPage, onLimit }: Props) {
  const { page, totalPages, total, limit } = pagination;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const btn = "inline-flex size-8 items-center justify-center rounded-lg text-sm transition";

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row">
      <div className="flex items-center gap-3 text-sm text-slate-500">
        <span>
          Showing <span className="font-medium text-slate-700">{from}</span>–<span className="font-medium text-slate-700">{to}</span> of{" "}
          <span className="font-medium text-slate-700">{total}</span>
        </span>
        {onLimit && (
          <select
            value={limit}
            onChange={(e) => onLimit(Number(e.target.value))}
            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-sm"
            aria-label="Rows per page"
          >
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        )}
      </div>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button className={clsx(btn, "text-slate-500 hover:bg-slate-100 disabled:opacity-40")} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        {pages(page, totalPages).map((p, i) =>
          p === "…" ? (
            <span key={`d${i}`} className="px-1 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              className={clsx(btn, p === page ? "bg-brand-600 font-medium text-white" : "text-slate-600 hover:bg-slate-100")}
              aria-current={p === page ? "page" : undefined}
            >
              {p}
            </button>
          )
        )}
        <button className={clsx(btn, "text-slate-500 hover:bg-slate-100 disabled:opacity-40")} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="size-4" />
        </button>
      </nav>
    </div>
  );
}
