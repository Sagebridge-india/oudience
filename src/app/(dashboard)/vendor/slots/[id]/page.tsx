import MarketplaceDetailPage from "@/components/marketplace/MarketplaceDetailPage";
import { vendorSlots } from "@/data/marketplaceData";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function VendorSlotDetailPage({ params }: PageProps) {
  const { id } = await params;
  const slot = vendorSlots.find((item) => item.id === id);

  return (
    <MarketplaceDetailPage
      title={`Slot Details - ${id}`}
      description="View vendor booking slot information."
      record={slot}
      backLink="/vendor/slots"
      editLink={`/vendor/slots/${id}/edit`}
    />
  );
}