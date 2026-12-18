import type { Metadata } from "next";
import { Suspense } from "react";
import { EditContract } from "@/components/contracts/EditContract";
import { PageLoader } from "@/components/ui/States";

export const metadata: Metadata = { title: "Edit contract" };

export default function EditContractPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <EditContract />
    </Suspense>
  );
}
