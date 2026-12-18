import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractList } from "@/components/contracts/ContractList";
import { PageLoader } from "@/components/ui/States";

export const metadata: Metadata = { title: "Contracts" };

export default function ContractsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ContractList />
    </Suspense>
  );
}
