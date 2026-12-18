import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/layout/Logo";

const POINTS = [
  "Track every contract from draft to signed",
  "Full version history with side by side diff",
  "Live updates when your team makes changes",
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-900 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 size-[24rem] rounded-full bg-violet-600/20 blur-3xl" />
        <Logo light />
        <div className="relative">
          <h2 className="max-w-md text-3xl font-semibold leading-tight text-white">All your contracts, one clean dashboard.</h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-slate-300">
                <CheckCircle2 className="size-5 text-brand-500" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-500">Contract management, made simple.</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
