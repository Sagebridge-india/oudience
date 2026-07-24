import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditAdminAppointmentPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <MarketplaceFormPage
      title={`Edit Appointment - ${id}`}
      description="Update appointment booking details and status."
      backLink={`/admin/appointments/${id}`}
      submitText="Update Appointment"
      fields={[
        {
          name: "customer",
          label: "Customer Name",
          placeholder: "Enter customer name",
        },
        {
          name: "vendor",
          label: "Vendor",
          type: "select",
          options: [
            { label: "Beautdeluxe Salon", value: "beautdeluxe-salon" },
            { label: "Home Cleaning Pro", value: "home-cleaning-pro" },
            { label: "Spa At Home", value: "spa-at-home" },
          ],
        },
        {
          name: "service",
          label: "Service",
          placeholder: "Enter service name",
        },
        {
          name: "date",
          label: "Date",
          type: "date",
        },
        {
          name: "time",
          label: "Time",
          type: "time",
        },
        {
          name: "status",
          label: "Status",
          type: "select",
          options: [
            { label: "Confirmed", value: "confirmed" },
            { label: "Pending", value: "pending" },
            { label: "Completed", value: "completed" },
            { label: "Cancelled", value: "cancelled" },
          ],
        },
      ]}
    />
  );
}