import { FileText } from "lucide-react";
import clsx from "clsx";

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
        <FileText className="size-4.5" />
      </div>
      <span className={clsx("text-[15px] font-semibold tracking-tight", light ? "text-white" : "text-slate-900")}>
        ContractHub
      </span>
    </div>
  );
}
