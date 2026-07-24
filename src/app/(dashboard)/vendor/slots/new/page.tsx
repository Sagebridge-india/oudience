import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AppointmentSlotForm from "@/components/vendor/AppointmentSlotForm";

export const dynamic = "force-dynamic";

function getDashboardPath(role: string) {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "VENDOR") return "/vendor/dashboard";
  return "/customer";
}

function getStatusClass(status: string) {
  if (status === "APPROVED" || status === "ACTIVE") {
    return "bg-green-50 text-green-700";
  }

  if (status === "PENDING" || status === "DRAFT") {
    return "bg-yellow-50 text-yellow-700";
  }

  if (status === "REJECTED" || status === "SUSPENDED" || status === "INACTIVE") {
    return "bg-red-50 text-red-700";
  }

  return "bg-gray-50 text-gray-700";
}

export default async function VendorAddSlotPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "VENDOR") {
    redirect(getDashboardPath(user.role));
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
    redirect("/vendor/register");
  }

  const services = await prisma.service.findMany({
    where: {
      vendorId: vendor.id,
    },
    select: {
      id: true,
      title: true,
      status: true,
      duration: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl text-gray-900 dark:text-white">
            Add Appointment Slot
          </h1>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Create available booking slot for your services.
          </p>
        </div>

        <Link
          href="/vendor/slots"
          className="inline-flex items-center justify-center rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300"
        >
          Back to Slots
        </Link>
      </div>

      <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Vendor
            </p>

            <h2 className="mt-1 font-heading text-lg text-gray-900 dark:text-white">
              {vendor.businessName}
            </h2>
          </div>

          <span
            className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
              vendor.status
            )}`}
          >
            {vendor.status}
          </span>
        </div>
      </div>

      {vendor.status !== "APPROVED" ? (
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-5 text-sm text-yellow-800">
          Only approved vendors can create appointment slots. Please wait for
          admin approval.

          <div className="mt-4">
            <Link
              href="/vendor/dashboard"
              className="inline-flex rounded-lg bg-yellow-600 px-4 py-2 text-sm font-medium text-white"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <AppointmentSlotForm services={services} />
      )}
    </div>
  );
}