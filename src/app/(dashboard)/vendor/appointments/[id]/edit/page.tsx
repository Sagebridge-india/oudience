import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditVendorAppointmentPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <MarketplaceFormPage
      title={`Edit Appointment - ${id}`}
      description="Update appointment date, time and booking status."
      backLink={`/vendor/appointments/${id}`}
      submitText="Update Appointment"
      fields={[
        {
          name: "customer",
          label: "Customer Name",
          placeholder: "Enter customer name",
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