import { LiquidReveal } from "@/components/ui/LiquidMotion";
import { getActiveIndexingPartners } from "@/lib/journal-data";
import { IndexingPartnerTile } from "@/components/home/IndexingPartnerTile";

export async function IndexingStrip() {
  const partners = await getActiveIndexingPartners();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {partners.map((partner, idx) => (
        <LiquidReveal key={partner.id} delayMs={(idx % 6) * 45}>
          <IndexingPartnerTile partner={partner} variant="home" />
        </LiquidReveal>
      ))}
    </div>
  );
}
