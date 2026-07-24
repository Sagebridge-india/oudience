import Link from "next/link";
import { redirect } from "next/navigation";
import ServiceEditForm from "@/components/vendor/ServiceEditForm";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditVendorServicePage({ params }: PageProps) {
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

  const { id } = await params;

  const service = await prisma.service.findFirst({
    where: {
      id,
      vendorId: vendor.id,
    },
    select: {
      id: true,
      title: true,
      categoryId: true,
      description: true,
      price: true,
      currency: true,
      duration: true,
      status: true,
      images: true,
    },
  });

  if (!service) {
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
    <main className="min-h-screen bg-white px-6 py-10 text-black lg:px-20">
      <div className="mx-auto max-w-[960px]">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-gray-200 pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Vendor Dashboard
            </p>

            <h1 className="mt-2 font-heading text-4xl uppercase tracking-wide">
              Edit Service
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              Update the service details below.
            </p>
          </div>

          <Link
            href="/vendor/dashboard"
            className="rounded-full bg-black px-5 py-3 text-sm font-medium text-white"
          >
            Back to Vendor Dashboard
          </Link>
        </div>

        <ServiceEditForm
          categories={categories}
          service={{
            id: service.id,
            title: service.title,
            categoryId: service.categoryId,
            description: service.description || "",
            price: Number(service.price),
            currency: service.currency,
            duration: service.duration,
            status: service.status,
            images: service.images,
          }}
        />
      </div>
    </main>
  );
}