import Link from "next/link";
import { redirect } from "next/navigation";
import ProductForm from "@/components/vendor/ProductForm";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NewVendorProductPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "VENDOR") {
    if (user.role === "ADMIN") {
      redirect("/admin/dashboard");
    }

    redirect("/customer");
  }

  const vendor = await prisma.vendorProfile.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (!vendor) {
    redirect("/login");
  }

  if (vendor.status !== "APPROVED") {
    redirect("/vendor/dashboard");
  }

  const categories = await prisma.category.findMany({
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
    },
  });

  return (
    <main className="mx-auto max-w-(--breakpoint-2xl) p-4 md:p-6">
      <div className="mx-auto max-w-screen-2xl">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-gray-200 pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Vendor Dashboard
            </p>

            <h1 className="mt-2 font-heading text-4xl uppercase tracking-wide">
              Add Product
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              After creating a product, it will appear in your vendor dashboard.
            </p>
          </div>

          <Link
            href="/vendor/dashboard"
            className="rounded-full bg-black px-5 py-3 text-sm font-medium text-white"
          >
            Back to Vendor Dashboard
          </Link>
        </div>

        <ProductForm categories={categories} />
      </div>
    </main>
  );
}