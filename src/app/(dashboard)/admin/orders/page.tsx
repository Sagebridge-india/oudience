import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type OrderItemVariationSnapshot = {
  variantTitle?: string | null;
  variantSku?: string | null;
  variantOptions?: Prisma.JsonValue | null;
  variantImage?: string | null;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatMoney(currency: string, amount: unknown) {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

function formatLineTotal(currency: string, price: unknown, quantity: number) {
  return `${currency} ${(Number(price || 0) * quantity).toFixed(2)}`;
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function getStatusClass(status: string) {
  if (status === "PAID" || status === "COMPLETED" || status === "DELIVERED") {
    return "bg-green-50 text-green-700";
  }

  if (
    status === "PROCESSING" ||
    status === "PENDING" ||
    status === "ACCEPTED" ||
    status === "READY" ||
    status === "OUT_FOR_DELIVERY"
  ) {
    return "bg-yellow-50 text-yellow-700";
  }

  if (status === "CANCELLED" || status === "FAILED" || status === "REFUNDED") {
    return "bg-red-50 text-red-700";
  }

  return "bg-gray-50 text-gray-700";
}

function getDashboardPath(role: string) {
  if (role === "ADMIN") {
    return "/admin/dashboard";
  }

  if (role === "VENDOR") {
    return "/vendor/dashboard";
  }

  return "/customer";
}

function getVariantOptions(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const optionRecord = value as Record<string, unknown>;
  const options: Record<string, string> = {};

  Object.entries(optionRecord).forEach(([name, selectedValue]) => {
    const optionName = String(name || "").trim();
    const optionValue = String(selectedValue || "").trim();

    if (!optionName || !optionValue) {
      return;
    }

    options[optionName] = optionValue;
  });

  return options;
}

function getVariantEntries(value: unknown) {
  return Object.entries(getVariantOptions(value));
}

function getOrderItemImage(
  item: OrderItemVariationSnapshot & {
    product?: {
      images?: string[] | null;
    } | null;
  }
) {
  if (item.variantImage) {
    return item.variantImage;
  }

  if (item.product?.images?.[0]) {
    return item.product.images[0];
  }

  return null;
}

export default async function AdminOrdersPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    redirect(getDashboardPath(user.role));
  }

  const orders = await prisma.order.findMany({
    include: {
      customer: {
        select: {
          name: true,
          email: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              title: true,
              images: true,
              vendor: {
                select: {
                  businessName: true,
                },
              },
            },
          },
          service: {
            select: {
              title: true,
              vendor: {
                select: {
                  businessName: true,
                },
              },
            },
          },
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
            Orders
          </h1>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage all real product, service, and appointment orders.
          </p>
        </div>

        <div className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
          Total Orders: {orders.length}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-heading text-lg text-gray-900 dark:text-white">
            Real Orders List
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800">
                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Order
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Customer
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Vendor
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Items
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Amount
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Payment
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Status
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Date
                </th>

                <th className="px-4 py-3 text-sm font-medium text-gray-500">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-sm text-gray-500"
                  >
                    No orders found.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const vendorNames = Array.from(
                    new Set(
                      order.items.flatMap((item) =>
                        [
                          item.product?.vendor?.businessName,
                          item.service?.vendor?.businessName,
                        ].filter(Boolean)
                      )
                    )
                  ).join(", ");

                  return (
                    <tr
                      key={order.id}
                      className="border-b border-gray-100 last:border-b-0 dark:border-gray-800"
                    >
                      <td className="px-4 py-4 align-top">
                        <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                          {order.id.slice(0, 12)}...
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {order.items.length} item
                          {order.items.length === 1 ? "" : "s"}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <p className="text-sm text-gray-800 dark:text-white/90">
                          {order.customer.name}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {order.customer.email}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top text-sm text-gray-700 dark:text-gray-300">
                        {vendorNames || "N/A"}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="space-y-4">
                          {order.items.map((item) => {
                            const orderItem = item as typeof item &
                              OrderItemVariationSnapshot;

                            const itemTitle =
                              orderItem.title ||
                              orderItem.product?.title ||
                              orderItem.service?.title ||
                              "Order Item";

                            const itemType = orderItem.productId
                              ? "Product"
                              : orderItem.serviceId
                                ? "Service"
                                : "Item";

                            const itemImage = getOrderItemImage(orderItem);

                            const variantEntries = getVariantEntries(
                              orderItem.variantOptions
                            );

                            const hasVariationDetails =
                              Boolean(orderItem.variantTitle) ||
                              Boolean(orderItem.variantSku) ||
                              variantEntries.length > 0;

                            return (
                              <div
                                key={orderItem.id}
                                className="flex min-w-[360px] gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-900"
                              >
                                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
                                  {itemImage ? (
                                    <img
                                      src={itemImage}
                                      alt={itemTitle}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-gray-400">
                                      No Image
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                      {itemType}
                                    </span>

                                    {hasVariationDetails ? (
                                      <span className="rounded-full bg-black px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                                        Variation
                                      </span>
                                    ) : null}
                                  </div>

                                  <p className="mt-2 text-sm font-medium text-gray-800 dark:text-white/90">
                                    {itemTitle}
                                  </p>

                                  <p className="mt-1 text-xs text-gray-500">
                                    Quantity: {orderItem.quantity} ×{" "}
                                    {formatMoney(
                                      orderItem.currency,
                                      orderItem.price
                                    )}
                                  </p>

                                  <p className="mt-1 text-xs font-semibold text-gray-700 dark:text-gray-300">
                                    Line Total:{" "}
                                    {formatLineTotal(
                                      orderItem.currency,
                                      orderItem.price,
                                      orderItem.quantity
                                    )}
                                  </p>

                                  {hasVariationDetails ? (
                                    <div className="mt-2 rounded-xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-950">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400">
                                          Selected Variation
                                        </span>

                                        {orderItem.variantTitle ? (
                                          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                                            {orderItem.variantTitle}
                                          </span>
                                        ) : null}
                                      </div>

                                      {variantEntries.length > 0 ? (
                                        <div className="mt-2 flex flex-wrap gap-2">
                                          {variantEntries.map(
                                            ([name, value]) => (
                                              <span
                                                key={`${orderItem.id}-${name}-${value}`}
                                                className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                                              >
                                                {name}: {value}
                                              </span>
                                            )
                                          )}
                                        </div>
                                      ) : null}

                                      {orderItem.variantSku ? (
                                        <p className="mt-2 text-[11px] text-gray-500">
                                          SKU: {orderItem.variantSku}
                                        </p>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top text-sm font-medium text-gray-800 dark:text-white/90">
                        {formatMoney(order.currency, order.total)}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
                            String(order.paymentStatus)
                          )}`}
                        >
                          {formatStatus(String(order.paymentStatus))}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
                            String(order.status)
                          )}`}
                        >
                          {formatStatus(String(order.status))}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-top text-sm text-gray-500">
                        {formatDate(order.createdAt)}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}