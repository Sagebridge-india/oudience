import MarketplaceFormPage from "@/components/marketplace/MarketplaceFormPage";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditAdminProductPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <MarketplaceFormPage
      title={`Edit Product - ${id}`}
      description="Update marketplace product details."
      backLink={`/admin/products/${id}`}
      submitText="Update Product"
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
          name: "description",
          label: "Description",
          type: "textarea",
          placeholder: "Enter product description",
        },
      ]}
    />
  );
}