import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

export default function GeneralSettingsPage() {
  return (
    <MarketplaceFormPage
      title="General Settings"
      description="Manage basic marketplace information and platform settings."
      backLink="/admin/dashboard"
      submitText="Save Settings"
      fields={[
        {
          name: "marketplaceName",
          label: "Marketplace Name",
          placeholder: "Enter marketplace name",
        },
        {
          name: "supportEmail",
          label: "Support Email",
          type: "email",
          placeholder: "support@example.com",
        },
        {
          name: "supportPhone",
          label: "Support Phone",
          placeholder: "+91 9876543210",
        },
        {
          name: "defaultCurrency",
          label: "Default Currency",
          type: "select",
          options: [
            { label: "INR - Indian Rupee", value: "INR" },
            { label: "AED - UAE Dirham", value: "AED" },
            { label: "USD - US Dollar", value: "USD" },
          ],
        },
        {
          name: "defaultLanguage",
          label: "Default Language",
          type: "select",
          options: [
            { label: "English", value: "en" },
            { label: "Hindi", value: "hi" },
            { label: "Arabic", value: "ar" },
          ],
        },
        {
          name: "status",
          label: "Marketplace Status",
          type: "select",
          options: [
            { label: "Active", value: "active" },
            { label: "Maintenance Mode", value: "maintenance" },
          ],
        },
        {
          name: "address",
          label: "Business Address",
          type: "textarea",
          placeholder: "Enter marketplace business address",
        },
      ]}
    />
  );
}