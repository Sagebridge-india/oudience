import MarketplaceDetailPage from "@/components/marketplace/MarketplaceDetailPage";
import { vendorAppointments } from "@/data/marketplaceData";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function VendorAppointmentDetailPage({
  params,
}: PageProps) {
  const { id } = await params;
  const appointment = vendorAppointments.find((item) => item.id === id);

  return (
    <MarketplaceDetailPage
      title={`Appointment Details - ${id}`}
      description="View vendor appointment booking information."
      record={appointment}
      backLink="/vendor/appointments"
      editLink={`/vendor/appointments/${id}/edit`}
    />
  );
}