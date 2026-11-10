import { Catalog } from "@/components/catalog";
import { catalogData, penaltyRate, toCatalogItem } from "@/server/booking";
import { isDay } from "@/lib/dates";

export async function CatalogPage({ type, searchParams }: { type: "bike" | "event"; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const data = await catalogData();
  const od = typeof params.od === "string" && isDay(params.od) && params.od >= data.today ? params.od : data.today;
  const doDay = typeof params.do === "string" && isDay(params.do) && params.do >= od ? params.do : od;
  const rate = await penaltyRate();
  return (
    <Catalog
      type={type}
      items={data.items.map(toCatalogItem)}
      occupancy={data.occupancy}
      blocks={data.blocks}
      today={data.today}
      from={od}
      to={doDay}
      penaltyRateCents={rate}
    />
  );
}
