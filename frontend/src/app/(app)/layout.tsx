import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageLoader } from "@/components/ui/States";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
