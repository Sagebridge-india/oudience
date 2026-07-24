import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBagShopping,
  faBoxOpen,
  faChevronRight,
  faClock,
  faCreditCard,
  faLocationDot,
  faReceipt,
} from "@fortawesome/free-solid-svg-icons";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const customerOrderInclude = {
  payment: true,
  items: {
    include: {
      product: {
        include: {
          vendor: true,
        },
      },
      service: {
        include: {
          vendor: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type CustomerOrder = Prisma.OrderGetPayload<{
  include: typeof customerOrderInclude;
}>;

type CustomerOrderItem = CustomerOrder["items"][number];

type CustomerOrderItemWithVariation = CustomerOrderItem & {
  variantTitle?: string | null;
  variantSku?: string | null;
  variantOptions?: Prisma.JsonValue | null;
  variantImage?: string | null;
};

type OrderDeliveryFields = {
  deliveryFullName: string | null;
  deliveryPhone: string | null;
  deliveryEmail: string | null;

  deliveryAddress: string | null;
  deliveryAddressLine1: string | null;
  deliveryAddressLine2: string | null;
  deliveryCountry: string | null;
  deliveryState: string | null;
  deliveryCity: string | null;
  deliveryArea: string | null;
  deliveryZipCode: string | null;

  deliveryLatitude: { toString: () => string } | null;
  deliveryLongitude: { toString: () => string } | null;

  deliveryNote: string | null;
};

function getDashboardPath(role: string) {
  if (role === "ADMIN") {
    return "/admin/dashboard";
  }

  if (role === "VENDOR") {
    return "/vendor/dashboard";
  }

  return "/customer";
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatAmount(currency: string, amount: number) {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

function getOrderStatusClass(status: string) {
  if (status === "DELIVERED" || status === "COMPLETED") {
    return "bg-green-50 text-green-700 border-green-200";
  }

  if (
    status === "ACCEPTED" ||
    status === "PROCESSING" ||
    status === "PREPARING" ||
    status === "READY" ||
    status === "OUT_FOR_DELIVERY"
  ) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }

  if (status === "CANCELLED" || status === "REJECTED") {
    return "bg-red-50 text-red-700 border-red-200";
  }

  return "bg-yellow-50 text-yellow-700 border-yellow-200";
}

function getPaymentStatusClass(status: string) {
  if (status === "PAID") {
    return "bg-green-50 text-green-700 border-green-200";
  }

  if (status === "FAILED" || status === "REFUNDED") {
    return "bg-red-50 text-red-700 border-red-200";
  }

  return "bg-yellow-50 text-yellow-700 border-yellow-200";
}

function getItemType(item: CustomerOrderItem) {
  if (item.productId) {
    return "Product";
  }

  if (item.serviceId) {
    return "Service";
  }

  return "Item";
}

function getItemVendorName(item: CustomerOrderItem) {
  if (item.product) {
    return item.product.vendor.businessName;
  }

  if (item.service) {
    return item.service.vendor.businessName;
  }

  return "Vendor";
}

function getShortAddress(order: CustomerOrder & OrderDeliveryFields) {
  if (order.deliveryAddress) {
    return order.deliveryAddress;
  }

  return [
    order.deliveryAddressLine1,
    order.deliveryAddressLine2,
    order.deliveryArea,
    order.deliveryCity,
    order.deliveryState,
    order.deliveryCountry,
    order.deliveryZipCode,
  ]
    .filter(Boolean)
    .join(", ");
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

function getOrderItemImage(item: CustomerOrderItemWithVariation) {
  if (item.variantImage) {
    return item.variantImage;
  }

  if (item.product?.images?.[0]) {
    return item.product.images[0];
  }

  return null;
}

export default async function CustomerOrdersPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?redirect=/customer/orders");
  }

  if (user.role !== "CUSTOMER") {
    redirect(getDashboardPath(user.role));
  }

  const orders = await prisma.order.findMany({
    where: {
      customerId: user.id,
    },
    orderBy: {
      createdAt: "desc",
    },
    include: customerOrderInclude,
  });

  return (
    <main className="min-h-screen bg-white text-black">
      <section className="mx-auto max-w-[1440px] px-6 py-10 lg:px-20">
        <div className="mb-10 flex flex-col gap-4 border-b border-gray-200 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Customer Orders
            </p>

            <h1 className="mt-2 font-heading text-4xl uppercase tracking-wide">
              My Orders
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              Welcome, {user.name}. Your placed orders will appear here.
            </p>
          </div>

          <Link
            href="/"
            className="w-fit rounded-full bg-black px-6 py-3 text-sm font-semibold text-white"
          >
            Continue Shopping
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center">
            <FontAwesomeIcon
              icon={faBoxOpen}
              className="mx-auto h-12 w-12 text-gray-400"
            />

            <h2 className="mt-5 font-heading text-2xl uppercase">
              No Orders Yet
            </h2>

            <p className="mt-3 text-sm text-gray-500">
              You have not placed any orders yet.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/"
                className="rounded-full bg-black px-8 py-3 text-sm font-medium text-white"
              >
                Start Shopping
              </Link>

              <Link
                href="/customer"
                className="rounded-full border border-gray-300 px-8 py-3 text-sm font-medium text-black hover:bg-gray-100"
              >
                Go to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => {
              const orderWithDelivery = order as CustomerOrder &
                OrderDeliveryFields;

              const orderStatus = String(orderWithDelivery.status);
              const paymentStatus = String(orderWithDelivery.paymentStatus);
              const paymentMethod = orderWithDelivery.payment?.method
                ? formatStatus(String(orderWithDelivery.payment.method))
                : "Pending";

              const isPaid = paymentStatus === "PAID";
              const totalLabel = isPaid ? "Total Paid" : "Amount to Pay";

              const deliveryCityArea = [
                orderWithDelivery.deliveryCity,
                orderWithDelivery.deliveryArea,
              ]
                .filter(Boolean)
                .join(", ");

              const shortAddress = getShortAddress(orderWithDelivery);

              const hasDeliveryInfo = Boolean(
                deliveryCityArea ||
                  shortAddress ||
                  orderWithDelivery.deliveryPhone
              );

              return (
                <article
                  key={orderWithDelivery.id}
                  className="rounded-[28px] border border-gray-200 p-5 shadow-sm md:p-6"
                >
                  <div className="flex flex-col gap-5 border-b border-gray-100 pb-5 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${getOrderStatusClass(
                            orderStatus
                          )}`}
                        >
                          {formatStatus(orderStatus)}
                        </span>

                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${getPaymentStatusClass(
                            paymentStatus
                          )}`}
                        >
                          Payment {formatStatus(paymentStatus)}
                        </span>
                      </div>

                      <h2 className="break-all font-heading text-2xl uppercase">
                        Order #{orderWithDelivery.id}
                      </h2>

                      <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-500">
                        <span className="inline-flex items-center gap-2">
                          <FontAwesomeIcon icon={faClock} className="h-4 w-4" />
                          {formatDate(orderWithDelivery.createdAt)}
                        </span>

                        <span className="inline-flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={faBagShopping}
                            className="h-4 w-4"
                          />
                          {orderWithDelivery.items.length} item
                          {orderWithDelivery.items.length === 1 ? "" : "s"}
                        </span>

                        <span className="inline-flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={faCreditCard}
                            className="h-4 w-4"
                          />
                          {paymentMethod}
                        </span>

                        {deliveryCityArea && (
                          <span className="inline-flex items-center gap-2">
                            <FontAwesomeIcon
                              icon={faLocationDot}
                              className="h-4 w-4"
                            />
                            {deliveryCityArea}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-gray-50 p-4 text-left lg:min-w-[220px] lg:text-right">
                      <p className="text-sm text-gray-500">{totalLabel}</p>

                      <p className="mt-1 text-2xl font-semibold">
                        {formatAmount(
                          orderWithDelivery.currency,
                          Number(orderWithDelivery.total)
                        )}
                      </p>
                    </div>
                  </div>

                  {hasDeliveryInfo && (
                    <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm">
                      <div className="mb-3 flex items-center gap-2">
                        <FontAwesomeIcon
                          icon={faLocationDot}
                          className="h-4 w-4"
                        />

                        <h3 className="font-semibold uppercase tracking-wide">
                          Delivery Information
                        </h3>
                      </div>

                      <div className="grid gap-3 md:grid-cols-3">
                        <div>
                          <p className="text-gray-500">City / Area</p>
                          <p className="mt-1 font-semibold">
                            {deliveryCityArea || "Not added"}
                          </p>
                        </div>

                        <div>
                          <p className="text-gray-500">Phone Number</p>
                          <p className="mt-1 font-semibold">
                            {orderWithDelivery.deliveryPhone || "Not added"}
                          </p>
                        </div>

                        <div>
                          <p className="text-gray-500">Name</p>
                          <p className="mt-1 font-semibold">
                            {orderWithDelivery.deliveryFullName || user.name}
                          </p>
                        </div>
                      </div>

                      {shortAddress && (
                        <div className="mt-3">
                          <p className="text-gray-500">Address</p>
                          <p className="mt-1 line-clamp-2 font-semibold leading-6">
                            {shortAddress}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-5">
                    <div className="mb-4 flex items-center gap-3">
                      <FontAwesomeIcon icon={faReceipt} className="h-5 w-5" />

                      <h3 className="font-heading text-xl uppercase">
                        Ordered Items
                      </h3>
                    </div>

                    <div className="space-y-4">
                      {orderWithDelivery.items.map((item) => {
                        const orderItem =
                          item as CustomerOrderItemWithVariation;

                        const itemType = getItemType(orderItem);
                        const vendorName = getItemVendorName(orderItem);
                        const lineTotal =
                          Number(orderItem.price) *
                          Number(orderItem.quantity);

                        const variantEntries = getVariantEntries(
                          orderItem.variantOptions
                        );
                        const itemImage = getOrderItemImage(orderItem);

                        const hasVariantDetails =
                          Boolean(orderItem.variantTitle) ||
                          Boolean(orderItem.variantSku) ||
                          variantEntries.length > 0;

                        return (
                          <div
                            key={orderItem.id}
                            className="flex flex-col gap-4 rounded-2xl bg-gray-50 p-4 sm:flex-row sm:items-start sm:justify-between"
                          >
                            <div className="flex min-w-0 flex-1 gap-4">
                              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                                {itemImage ? (
                                  <img
                                    src={itemImage}
                                    alt={orderItem.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center">
                                    <FontAwesomeIcon
                                      icon={faBagShopping}
                                      className="h-6 w-6 text-gray-300"
                                    />
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
                                    {itemType}
                                  </span>

                                  {hasVariantDetails ? (
                                    <span className="rounded-full bg-black px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                                      Variation
                                    </span>
                                  ) : null}
                                </div>

                                <p className="text-sm font-semibold">
                                  {orderItem.title}
                                </p>

                                <p className="mt-1 text-xs text-gray-500">
                                  Vendor: {vendorName}
                                </p>

                                {hasVariantDetails ? (
                                  <div className="mt-3 rounded-2xl border border-gray-200 bg-white p-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                                        Selected Variation
                                      </p>

                                      {orderItem.variantTitle ? (
                                        <span className="rounded-full bg-gray-100 px-3 py-1 text-[11px] font-medium text-gray-700">
                                          {orderItem.variantTitle}
                                        </span>
                                      ) : null}
                                    </div>

                                    {variantEntries.length > 0 ? (
                                      <div className="mt-2 flex flex-wrap gap-2">
                                        {variantEntries.map(([name, value]) => (
                                          <span
                                            key={`${orderItem.id}-${name}-${value}`}
                                            className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-[11px] font-medium text-gray-700"
                                          >
                                            {name}: {value}
                                          </span>
                                        ))}
                                      </div>
                                    ) : null}

                                    {orderItem.variantSku ? (
                                      <p className="mt-2 text-[11px] text-gray-500">
                                        SKU: {orderItem.variantSku}
                                      </p>
                                    ) : null}
                                  </div>
                                ) : null}

                                <p className="mt-3 text-xs text-gray-500">
                                  Quantity: {orderItem.quantity} ×{" "}
                                  {formatAmount(
                                    orderItem.currency,
                                    Number(orderItem.price)
                                  )}
                                </p>
                              </div>
                            </div>

                            <p className="shrink-0 text-sm font-semibold">
                              {formatAmount(orderItem.currency, lineTotal)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-6 grid gap-3 rounded-2xl border border-gray-200 p-4 text-sm md:grid-cols-4">
                    <div>
                      <p className="text-gray-500">Subtotal</p>
                      <p className="mt-1 font-semibold">
                        {formatAmount(
                          orderWithDelivery.currency,
                          Number(orderWithDelivery.subtotal)
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Shipping / Delivery</p>
                      <p className="mt-1 font-semibold">
                        {formatAmount(
                          orderWithDelivery.currency,
                          Number(orderWithDelivery.shipping)
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Tax</p>
                      <p className="mt-1 font-semibold">
                        {formatAmount(
                          orderWithDelivery.currency,
                          Number(orderWithDelivery.tax)
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Total</p>
                      <p className="mt-1 font-semibold">
                        {formatAmount(
                          orderWithDelivery.currency,
                          Number(orderWithDelivery.total)
                        )}
                      </p>
                    </div>
                  </div>

                  {!isPaid && (
                    <div className="mt-4 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
                      Payment is pending. For Cash on Delivery orders, payment
                      will be collected at the time of delivery.
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href={`/customer/orders/${orderWithDelivery.id}`}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white"
                    >
                      Track Order
                      <FontAwesomeIcon
                        icon={faChevronRight}
                        className="h-3 w-3"
                      />
                    </Link>

                    <Link
                      href={`/checkout/success?orderId=${orderWithDelivery.id}`}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-gray-300 px-6 py-3 text-sm font-semibold hover:bg-gray-100"
                    >
                      View Receipt
                      <FontAwesomeIcon
                        icon={faChevronRight}
                        className="h-3 w-3"
                      />
                    </Link>

                    <Link
                      href="/"
                      className="inline-flex items-center justify-center rounded-full border border-gray-300 px-6 py-3 text-sm font-semibold hover:bg-gray-100"
                    >
                      Continue Shopping
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}