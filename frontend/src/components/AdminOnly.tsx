"use client";

import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useIsAdmin } from "@/store/auth";
import { Card, EmptyState } from "@/components/ui/States";

export function AdminOnly({ children }: { children: ReactNode }) {
  const isAdmin = useIsAdmin();
  if (!isAdmin)
    return (
      <Card>
        <EmptyState icon={<ShieldAlert className="size-6" />} title="Admins only" message="You don't have access to this page." />
      </Card>
    );
  return <>{children}</>;
}
