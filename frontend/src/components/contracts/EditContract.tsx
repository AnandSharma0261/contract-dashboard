"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import type { Contract } from "@/lib/types";
import { Card, EmptyState, ErrorState, PageLoader } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/layout/PageHeader";
import { ContractForm } from "./ContractForm";

export function EditContract() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, refetch } = useApi((signal) => api.get<Contract>(`/contracts/${id}`, undefined, signal), [id]);

  if (error) return <Card><ErrorState error={error} onRetry={refetch} /></Card>;
  if (loading || !data) return <PageLoader />;

  const locked = data.status === "Executed" || data.status === "Expired";
  if (!data.permissions.canEdit || locked) {
    return (
      <Card>
        <EmptyState
          icon={<Lock className="size-6" />}
          title="This contract can't be edited"
          message={locked ? `${data.status} contracts are locked.` : "Only the owner or an admin can edit it."}
          action={<Link href={`/contracts/${id}`} className={buttonClass("secondary", "sm")}>Back to contract</Link>}
        />
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={`/contracts/${id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Back to contract
      </Link>
      <PageHeader title="Edit contract" description={data.title} />
      <ContractForm contract={data} />
    </div>
  );
}
