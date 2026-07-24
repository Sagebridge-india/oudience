import Link from "next/link";
import { redirect } from "next/navigation";
import VendorRestaurantCreateForm from "@/components/vendor/restaurants/VendorRestaurantCreateForm";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CreateVendorRestaurantPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "VENDOR") {
    redirect("/");
  }

  const vendor = await prisma.vendorProfile.findUnique({
    where: {
      userId: user.id,
    },
    select: {
      id: true,
      businessName: true,
      status: true,
    },
  });

  if (!vendor) {
    redirect("/vendor/dashboard");
  }

  return (
    <div className="mx-auto max-w-screen-2xl p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 text-sm font-medium text-brand-500">
            Restaurant
          </p>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">
            Add Restaurant
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Add restaurant details, reservation settings, and contact
            information.
          </p>
        </div>

        <Link
          href="/vendor/restaurants"
          className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03]"
        >
          Back to Restaurants
        </Link>
      </div>

      <VendorRestaurantCreateForm
        vendor={{
          id: vendor.id,
          businessName: vendor.businessName,
          status: vendor.status,
        }}
      />
    </div>
  );
}