import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

export default function AddAdminServicePage() {
  return (
    <MarketplaceFormPage
      title="Add Service"
      description="Create a marketplace service on behalf of a vendor."
      backLink="/admin/services"
      submitText="Save Service"
      fields={[
        {
          name: "name",
          label: "Service Name",
          placeholder: "Enter service name",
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
          name: "category",
          label: "Category",
          type: "select",
          options: [
            { label: "Beauty", value: "beauty" },
            { label: "Salon", value: "salon" },
            { label: "Cleaning", value: "cleaning" },
            { label: "Repair", value: "repair" },
          ],
        },
        {
          name: "duration",
          label: "Duration",
          placeholder: "Example: 60 min",
        },
        {
          name: "price",
          label: "Price",
          type: "number",
          placeholder: "Enter service price",
        },
        {
          name: "status",
          label: "Status",
          type: "select",
          options: [
            { label: "Active", value: "active" },
            { label: "Pending", value: "pending" },
            { label: "Draft", value: "draft" },
          ],
        },
        {
          name: "description",
          label: "Description",
          type: "textarea",
          placeholder: "Enter service description",
        },
      ]}
    />
  );
}