import MarketplaceDetailPage from "@/components/marketplace/MarketplaceDetailPage";
import { adminAppointments } from "@/data/marketplaceData";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function AdminAppointmentDetailPage({
  params,
}: PageProps) {
  const { id } = await params;
  const appointment = adminAppointments.find((item) => item.id === id);

  return (
    <MarketplaceDetailPage
      title={`Appointment Details - ${id}`}
      description="View complete appointment booking information."
      record={appointment}
      backLink="/admin/appointments"
      editLink={`/admin/appointments/${id}/edit`}
    />
  );
}