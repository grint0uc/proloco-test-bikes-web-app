import { Catalog } from "@/components/catalog";
import { catalogData, penaltyRate, toCatalogItem } from "@/server/booking";

export async function CatalogPage({ type }: { type: "bike" | "event" }) {
  const [data, rate] = await Promise.all([catalogData(), penaltyRate()]);
  return (
    <Catalog
      type={type}
      items={data.items.map(toCatalogItem)}
      occupancy={data.occupancy}
      blocks={data.blocks}
      today={data.today}
      penaltyRateCents={rate}
    />
  );
}
