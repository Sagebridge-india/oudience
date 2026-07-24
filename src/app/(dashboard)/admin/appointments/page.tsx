import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatBookingDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

function formatMoney(currency: string, amount: unknown) {
  return `${currency} ${Number(amount).toFixed(2)}`;
}

function getStatusClass(status: string) {
  if (status === "CONFIRMED" || status === "COMPLETED" || status === "PAID") {
    return "bg-green-50 text-green-700";
  }

  if (status === "PENDING") {
    return "bg-yellow-50 text-yellow-700";
  }

  if (
    status === "REJECTED" ||
    status === "CANCELLED" ||
    status === "FAILED" ||
    status === "REFUNDED"
  ) {
    return "bg-red-50 text-red-700";
  }

  return "bg-gray-50 text-gray-700";
}

function getDashboardPath(role: string) {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "VENDOR") return "/vendor/dashboard";
  return "/customer";
}

export default async function AdminAppointmentsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    redirect(getDashboardPath(user.role));
  }

  const bookings = await prisma.booking.findMany({
    include: {
      customer: {
        select: {
          name: true,
          email: true,
          phone: true,
        },
      },
      vendor: {
        select: {
          businessName: true,
          user: {
            select: {
              email: true,
            },
          },
        },
      },
      service: {
        select: {
          title: true,
          slug: true,
        },
      },
      slot: {
        select: {
          date: true,
          startTime: true,
          endTime: true,
          capacity: true,
          bookedCount: true,
          isActive: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl text-gray-900 dark:text-white">
            Appointments
          </h1>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage all real service appointments and bookings.
          </p>
        </div>

        <div className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
          Total Appointments: {bookings.length}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-heading text-lg text-gray-900 dark:text-white">
            Real Appointments List
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800">
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Booking
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Customer
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Vendor
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Service
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Date / Time
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Amount
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Booking Status
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Payment
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Created
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {bookings.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-sm text-gray-500"
                  >
                    No appointments found.
                  </td>
                </tr>
              ) : (
                bookings.map((booking) => (
                  <tr
                    key={booking.id}
                    className="border-b border-gray-100 last:border-b-0 dark:border-gray-800"
                  >
                    <td className="px-4 py-4 align-top">
                      <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                        {booking.id.slice(0, 12)}...
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Slot: {booking.slotId.slice(0, 10)}...
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="text-sm text-gray-800 dark:text-white/90">
                        {booking.customer.name}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {booking.customer.email}
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="text-sm text-gray-800 dark:text-white/90">
                        {booking.vendor.businessName}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {booking.vendor.user.email}
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="text-sm text-gray-800 dark:text-white/90">
                        {booking.service.title}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {booking.service.slug}
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="text-sm text-gray-800 dark:text-white/90">
                        {formatBookingDate(booking.bookingDate)}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {booking.startTime} - {booking.endTime}
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top text-sm font-medium text-gray-800 dark:text-white/90">
                      {formatMoney(booking.currency, booking.amount)}
                    </td>

                    <td className="px-4 py-4 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
                          booking.status
                        )}`}
                      >
                        {booking.status}
                      </span>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
                          booking.paymentStatus
                        )}`}
                      >
                        {booking.paymentStatus}
                      </span>
                    </td>

                    <td className="px-4 py-4 align-top text-sm text-gray-500">
                      {formatDate(booking.createdAt)}
                    </td>

                    <td className="px-4 py-4 align-top">
                      <Link
                        href={`/admin/appointments/${booking.id}`}
                        className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}