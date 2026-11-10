import { CatalogPage } from "../catalog-page";

export const metadata = { title: "Oprema za dogodke" };

export default function EventGearPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <CatalogPage type="event" searchParams={searchParams} />;
}
