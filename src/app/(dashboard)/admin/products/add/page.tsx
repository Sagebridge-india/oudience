import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

export default function AddAdminProductPage() {
  return (
    <MarketplaceFormPage
      title="Add Product"
      description="Create a marketplace product on behalf of a vendor."
      backLink="/admin/products"
      submitText="Save Product"
      fields={[
        {
          name: "name",
          label: "Product Name",
          placeholder: "Enter product name",
        },
        {
          name: "vendor",
          label: "Vendor",
          type: "select",
          options: [
            { label: "Beautdeluxe Salon", value: "beautdeluxe-salon" },
            { label: "Fashion Store", value: "fashion-store" },
            { label: "Tech Store", value: "tech-store" },
          ],
        },
        {
          name: "category",
          label: "Category",
          type: "select",
          options: [
            { label: "Beauty", value: "beauty" },
            { label: "Fashion", value: "fashion" },
            { label: "Electronics", value: "electronics" },
            { label: "Home Care", value: "home-care" },
          ],
        },
        {
          name: "price",
          label: "Price",
          type: "number",
          placeholder: "Enter product price",
        },
        {
          name: "stock",
          label: "Stock",
          type: "number",
          placeholder: "Enter stock quantity",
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
          name: "image",
          label: "Product Image URL",
          placeholder: "Paste image URL",
        },
        {
          name: "description",
          label: "Description",
          type: "textarea",
          placeholder: "Enter product description",
        },
      ]}
    />
  );
}