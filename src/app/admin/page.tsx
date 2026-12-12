import Link from "next/link";
import { AdminContent } from "@/features/imports/admin-content";

export const metadata = { title: "Quản lý ngân hàng đề" };
export const dynamic = "force-dynamic";

export default async function AdminPage({searchParams}:PageProps<"/admin">) {
  const query = await searchParams;
  return (
    <section className="admin-layout section-space">
      <header className="page-heading"><h1>Quản lý ngân hàng đề</h1></header>
      <Link href="/admin/ai-explanations">Studio lời giải AI</Link>
      <AdminContent editVersion={typeof query.version==="string"?query.version:undefined}
        editQuestion={typeof query.question==="string"?Number(query.question):undefined} />
      <Link href="/dashboard">Về tổng quan</Link>
    </section>
  );
}
