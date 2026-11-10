import { CatalogPage } from "./catalog-page";

export const metadata = { title: "Testna kolesa" };

export default function BikesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <CatalogPage type="bike" searchParams={searchParams} />;
}
