import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditVendorSlotPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <MarketplaceFormPage
      title={`Edit Slot - ${id}`}
      description="Update booking slot day, time and capacity."
      backLink={`/vendor/slots/${id}`}
      submitText="Update Slot"
      fields={[
        {
          name: "day",
          label: "Day",
          type: "select",
          options: [
            { label: "Monday", value: "monday" },
            { label: "Tuesday", value: "tuesday" },
            { label: "Wednesday", value: "wednesday" },
            { label: "Thursday", value: "thursday" },
            { label: "Friday", value: "friday" },
            { label: "Saturday", value: "saturday" },
            { label: "Sunday", value: "sunday" },
          ],
        },
        {
          name: "startTime",
          label: "Start Time",
          type: "time",
        },
        {
          name: "endTime",
          label: "End Time",
          type: "time",
        },
        {
          name: "capacity",
          label: "Capacity",
          type: "number",
          placeholder: "Enter booking capacity",
        },
        {
          name: "status",
          label: "Status",
          type: "select",
          options: [
            { label: "Available", value: "available" },
            { label: "Blocked", value: "blocked" },
          ],
        },
      ]}
    />
  );
}