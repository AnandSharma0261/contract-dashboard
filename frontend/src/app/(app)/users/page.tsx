import type { Metadata } from "next";
import { UsersAdmin } from "@/components/UsersAdmin";
import { AdminOnly } from "@/components/AdminOnly";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage() {
  return (
    <AdminOnly>
      <UsersAdmin />
    </AdminOnly>
  );
}
