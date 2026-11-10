import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { items } from "@/db/schema";
import { createItem } from "@/app/admin/actions";
import { ItemForm } from "@/components/item-form";

export const metadata = { title: "Nov artikel" };

export default async function NewItemPage() {
  const categories = (await db.selectDistinct({ c: items.category }).from(items)).map((r) => r.c).sort();
  return (
    <main className="page stack-lg">
      <Link href="/admin/artikli" className="btn btn-quiet btn-sm" style={{ justifySelf: "start" }}><ArrowLeft size={15} />Artikli</Link>
      <h1 className="display">Nov artikel</h1>
      <div style={{ maxWidth: 820 }}><ItemForm action={createItem} categories={categories} /></div>
    </main>
  );
}
