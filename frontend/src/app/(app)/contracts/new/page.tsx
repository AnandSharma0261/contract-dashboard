import type { Metadata } from "next";
import { ContractForm } from "@/components/contracts/ContractForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "New contract" };

export default function NewContractPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="New contract" description="Fill in the details. You can save it as a draft and finish later." />
      <ContractForm />
    </div>
  );
}
