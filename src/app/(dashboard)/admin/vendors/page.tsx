import Link from "next/link";
import { redirect } from "next/navigation";
import VendorStatusActions from "@/components/admin/VendorStatusActions";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type VendorStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

type AdminVendorRow = {
  id: string;
  businessName: string;
  status: VendorStatus;
  phone: string | null;
  city: string | null;
  country: string | null;
  address: string | null;
  addressLine1: string | null;
  createdAt: Date;
  user: {
    name: string | null;
    email: string;
  };
  products: {
    id: string;
  }[];
  services: {
    id: string;
  }[];
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export default async function AdminVendorsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    if (user.role === "VENDOR") {
      redirect("/vendor/dashboard");
    }

    redirect("/customer");
  }

  const vendors = (await prisma.vendorProfile.findMany({
    include: {
      user: {
        select: {
          name: true,
          email: true,
        },
      },
      products: {
        select: {
          id: true,
        },
      },
      services: {
        select: {
          id: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  })) as unknown as AdminVendorRow[];

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-black lg:px-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-gray-200 pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Admin Panel
            </p>

            <h1 className="mt-2 font-heading text-4xl uppercase tracking-wide">
              Vendor Approvals
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              Review vendor registrations and approve, reject, or suspend vendor
              accounts.
            </p>
          </div>

          <Link
            href="/admin/dashboard"
            className="rounded-full bg-black px-5 py-3 text-sm font-medium text-white"
          >
            Back to Admin
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5">
          {vendors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center">
              <h2 className="text-xl font-semibold">No vendors found</h2>

              <p className="mt-2 text-sm text-gray-500">
                There are currently no vendor registrations.
              </p>
            </div>
          ) : (
            vendors.map((vendor) => (
              <div
                key={vendor.id}
                className="rounded-[26px] border border-gray-200 p-6"
              >
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-semibold">
                        {vendor.businessName}
                      </h2>

                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">
                        {vendor.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 text-sm text-gray-600 md:grid-cols-2">
                      <p>
                        <strong className="text-black">Owner:</strong>{" "}
                        {vendor.user.name || "Not available"}
                      </p>

                      <p>
                        <strong className="text-black">Email:</strong>{" "}
                        {vendor.user.email}
                      </p>

                      <p>
                        <strong className="text-black">Phone:</strong>{" "}
                        {vendor.phone || "Not available"}
                      </p>

                      <p>
                        <strong className="text-black">City:</strong>{" "}
                        {vendor.city || "Not available"}
                      </p>

                      <p>
                        <strong className="text-black">Country:</strong>{" "}
                        {vendor.country || "Not available"}
                      </p>

                      <p>
                        <strong className="text-black">Products:</strong>{" "}
                        {vendor.products.length}
                      </p>

                      <p>
                        <strong className="text-black">Services:</strong>{" "}
                        {vendor.services.length}
                      </p>

                      <p>
                        <strong className="text-black">Created:</strong>{" "}
                        {formatDate(vendor.createdAt)}
                      </p>
                    </div>

                    <p className="mt-4 text-sm text-gray-500">
                      Address:{" "}
                      {vendor.addressLine1 ||
                        vendor.address ||
                        "Not available"}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between gap-5 rounded-2xl bg-gray-50 p-5">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gray-500">
                        Available Actions
                      </p>

                      <p className="mt-2 text-sm text-gray-600">
                        Review the complete vendor profile before changing the
                        account status.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/vendors/${vendor.id}`}
                        className="rounded-full bg-black px-4 py-2 text-xs font-semibold text-white"
                      >
                        View Profile
                      </Link>

                      <VendorStatusActions
                        vendorId={vendor.id}
                        currentStatus={vendor.status}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}