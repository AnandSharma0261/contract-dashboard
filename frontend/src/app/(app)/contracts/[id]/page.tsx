import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractDetail } from "@/components/contracts/ContractDetail";
import { PageLoader } from "@/components/ui/States";

export const metadata: Metadata = { title: "Contract" };

export default function ContractPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ContractDetail />
    </Suspense>
  );
}
