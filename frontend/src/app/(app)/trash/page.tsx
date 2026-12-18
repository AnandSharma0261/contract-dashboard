import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractList } from "@/components/contracts/ContractList";
import { AdminOnly } from "@/components/AdminOnly";
import { PageLoader } from "@/components/ui/States";

export const metadata: Metadata = { title: "Trash" };

export default function TrashPage() {
  return (
    <AdminOnly>
      <Suspense fallback={<PageLoader />}>
        <ContractList trash />
      </Suspense>
    </AdminOnly>
  );
}
