import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faBagShopping,
  faCheck,
  faClock,
  faCreditCard,
  faLocationDot,
  faReceipt,
  faTruck,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const orderTrackingInclude = {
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

type TrackingOrder = Prisma.OrderGetPayload<{
  include: typeof orderTrackingInclude;
}>;

type TrackingOrderItem = TrackingOrder["items"][number];

type TrackingOrderItemWithVariation = TrackingOrderItem & {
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

type TrackingStep = {
  key: string;
  title: string;
  description: string;
};

const trackingSteps: TrackingStep[] = [
  {
    key: "PROCESSING",
    title: "Processing",
    description: "Your order has been received and is being reviewed.",
  },
  {
    key: "ACCEPTED",
    title: "Accepted",
    description: "Your order has been accepted and will be prepared shortly.",
  },
  {
    key: "OUT_FOR_DELIVERY",
    title: "Out for Delivery",
    description: "Your order is out for delivery or fulfillment.",
  },
  {
    key: "COMPLETED",
    title: "Completed / Rejected",
    description: "Your order will be completed as delivered or rejected.",
  },
];

function getDashboardPath(role: string) {
  if (role === "ADMIN") {
    return "/admin/dashboard";
  }

  if (role === "VENDOR") {
    return "/vendor/dashboard";
  }

  return "/customer";
}

function formatDateStable(date: Date) {
  const day = String(date.getDate()).padStart(2, "0");

  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const month = months[date.getMonth()];
  const year = date.getFullYear();

  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const period = hours >= 12 ? "PM" : "AM";

  hours = hours % 12;
  hours = hours === 0 ? 12 : hours;

  return `${day}-${month}-${year}, ${hours}:${minutes} ${period}`;
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatAmount(currency: string, amount: number) {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

function getPaymentStatusClass(status: string) {
  if (status === "PAID") {
    return "border-green-200 bg-green-50 text-green-700";
  }

  if (status === "FAILED" || status === "REFUNDED") {
    return "border-red-200 bg-red-50 text-red-700";
  }

  return "border-yellow-200 bg-yellow-50 text-yellow-700";
}

function getOrderStatusClass(status: string) {
  if (status === "DELIVERED") {
    return "border-green-200 bg-green-50 text-green-700";
  }

  if (status === "REJECTED" || status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }

  if (
    status === "ACCEPTED" ||
    status === "PROCESSING" ||
    status === "PREPARING" ||
    status === "READY" ||
    status === "OUT_FOR_DELIVERY"
  ) {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }

  return "border-yellow-200 bg-yellow-50 text-yellow-700";
}

function getCurrentStepIndex(status: string) {
  if (
    status === "PENDING" ||
    status === "PROCESSING" ||
    status === "PREPARING"
  ) {
    return 0;
  }

  if (status === "ACCEPTED" || status === "READY") {
    return 1;
  }

  if (status === "OUT_FOR_DELIVERY") {
    return 2;
  }

  if (status === "DELIVERED" || status === "REJECTED") {
    return 3;
  }

  return 0;
}

function getStepState(status: string, index: number) {
  const currentIndex = getCurrentStepIndex(status);

  if (status === "REJECTED") {
    if (index < 3) {
      return "completed";
    }

    return "rejected";
  }

  if (index < currentIndex) {
    return "completed";
  }

  if (index === currentIndex) {
    return "active";
  }

  return "pending";
}

function getStepCircleClass(state: string) {
  if (state === "completed") {
    return "border-green-600 bg-green-600 text-white";
  }

  if (state === "active") {
    return "border-black bg-black text-white";
  }

  if (state === "rejected") {
    return "border-red-600 bg-red-600 text-white";
  }

  return "border-gray-300 bg-white text-gray-400";
}

function getStepTextClass(state: string) {
  if (state === "completed") {
    return "text-green-700";
  }

  if (state === "active") {
    return "text-black";
  }

  if (state === "rejected") {
    return "text-red-700";
  }

  return "text-gray-400";
}

function getItemType(item: TrackingOrderItem) {
  if (item.productId) {
    return "Product";
  }

  if (item.serviceId) {
    return "Service";
  }

  return "Item";
}

function getItemVendorName(item: TrackingOrderItem) {
  if (item.product) {
    return item.product.vendor.businessName;
  }

  if (item.service) {
    return item.service.vendor.businessName;
  }

  return "Vendor";
}

function getTrackingMessage(status: string) {
  if (status === "PENDING") {
    return "Your order has been placed and is awaiting review.";
  }

  if (status === "PROCESSING") {
    return "Your order is being processed.";
  }

  if (status === "ACCEPTED") {
    return "Your order has been accepted and will be fulfilled shortly.";
  }

  if (status === "PREPARING") {
    return "Your order is currently being prepared.";
  }

  if (status === "READY") {
    return "Your order is ready for the next step.";
  }

  if (status === "OUT_FOR_DELIVERY") {
    return "Your order is out for delivery.";
  }

  if (status === "DELIVERED") {
    return "Your order has been delivered successfully.";
  }

  if (status === "REJECTED") {
    return "Your order has been rejected.";
  }

  if (status === "CANCELLED") {
    return "Your order has been cancelled.";
  }

  return "Your order status is being updated.";
}

function getGoogleMapOpenUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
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

function getOrderItemImage(item: TrackingOrderItemWithVariation) {
  if (item.variantImage) {
    return item.variantImage;
  }

  if (item.product?.images?.[0]) {
    return item.product.images[0];
  }

  return null;
}

export default async function CustomerOrderTrackingPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?redirect=/customer/orders");
  }

  if (user.role !== "CUSTOMER") {
    redirect(getDashboardPath(user.role));
  }

  const { orderId } = await params;

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      customerId: user.id,
    },
    include: orderTrackingInclude,
  });

  if (!order) {
    notFound();
  }

  const orderWithDelivery = order as TrackingOrder & OrderDeliveryFields;

  const orderStatus = String(orderWithDelivery.status);
  const paymentStatus = String(orderWithDelivery.paymentStatus);
  const paymentMethod = orderWithDelivery.payment?.method
    ? formatStatus(String(orderWithDelivery.payment.method))
    : "Pending";

  const isPaid = paymentStatus === "PAID";
  const amountLabel = isPaid ? "Total Paid" : "Amount to Pay";

  const deliveryLatitude = orderWithDelivery.deliveryLatitude
    ? orderWithDelivery.deliveryLatitude.toString()
    : "";

  const deliveryLongitude = orderWithDelivery.deliveryLongitude
    ? orderWithDelivery.deliveryLongitude.toString()
    : "";

  const hasDeliveryCoordinates = Boolean(deliveryLatitude && deliveryLongitude);

  const hasDeliveryDetails = Boolean(
    orderWithDelivery.deliveryFullName ||
      orderWithDelivery.deliveryPhone ||
      orderWithDelivery.deliveryEmail ||
      orderWithDelivery.deliveryAddress ||
      orderWithDelivery.deliveryAddressLine1 ||
      orderWithDelivery.deliveryAddressLine2 ||
      orderWithDelivery.deliveryCountry ||
      orderWithDelivery.deliveryState ||
      orderWithDelivery.deliveryCity ||
      orderWithDelivery.deliveryArea ||
      orderWithDelivery.deliveryZipCode ||
      orderWithDelivery.deliveryNote
  );

  return (
    <main className="min-h-screen bg-white text-black">
      <section className="mx-auto max-w-[1440px] px-6 py-10 lg:px-20">
        <div className="mb-8">
          <Link
            href="/customer/orders"
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-black"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
            Back to Orders
          </Link>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="rounded-[30px] border border-gray-200 p-6 shadow-sm">
              <div className="flex flex-col gap-5 border-b border-gray-100 pb-6 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="mb-3 flex flex-wrap gap-2">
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

                  <h1 className="break-all font-heading text-3xl uppercase tracking-wide">
                    Track Order
                  </h1>

                  <p className="mt-2 break-all text-sm text-gray-500">
                    Order #{orderWithDelivery.id}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-500">
                    <span className="inline-flex items-center gap-2">
                      <FontAwesomeIcon icon={faClock} className="h-4 w-4" />
                      {formatDateStable(orderWithDelivery.createdAt)}
                    </span>

                    <span className="inline-flex items-center gap-2">
                      <FontAwesomeIcon
                        icon={faCreditCard}
                        className="h-4 w-4"
                      />
                      {paymentMethod}
                    </span>

                    <span className="inline-flex items-center gap-2">
                      <FontAwesomeIcon
                        icon={faBagShopping}
                        className="h-4 w-4"
                      />
                      {orderWithDelivery.items.length} item
                      {orderWithDelivery.items.length === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl bg-gray-50 p-4 md:min-w-[210px] md:text-right">
                  <p className="text-sm text-gray-500">{amountLabel}</p>

                  <p className="mt-1 text-2xl font-semibold">
                    {formatAmount(
                      orderWithDelivery.currency,
                      Number(orderWithDelivery.total)
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 p-5">
                <p className="text-sm font-semibold text-gray-500">
                  Current Update
                </p>

                <p className="mt-2 text-lg font-semibold">
                  {getTrackingMessage(orderStatus)}
                </p>
              </div>
            </div>

            <div className="rounded-[30px] border border-gray-200 p-6 shadow-sm">
              <h2 className="font-heading text-2xl uppercase">
                Order Tracking
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                The latest progress of your order will appear here.
              </p>

              <div className="mt-8 space-y-6">
                {trackingSteps.map((step, index) => {
                  const state = getStepState(orderStatus, index);
                  const isLast = index === trackingSteps.length - 1;

                  return (
                    <div key={step.key} className="relative flex gap-4">
                      {!isLast && (
                        <div
                          className={`absolute left-6 top-12 h-[calc(100%+8px)] w-[2px] ${
                            state === "completed"
                              ? "bg-green-600"
                              : "bg-gray-200"
                          }`}
                        />
                      )}

                      <div
                        className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 ${getStepCircleClass(
                          state
                        )}`}
                      >
                        {state === "completed" ? (
                          <FontAwesomeIcon icon={faCheck} className="h-4 w-4" />
                        ) : state === "rejected" ? (
                          <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
                        ) : step.key === "OUT_FOR_DELIVERY" ? (
                          <FontAwesomeIcon icon={faTruck} className="h-4 w-4" />
                        ) : (
                          <span className="text-sm font-bold">{index + 1}</span>
                        )}
                      </div>

                      <div className="pb-3">
                        <h3
                          className={`text-base font-bold ${getStepTextClass(
                            state
                          )}`}
                        >
                          {index === 3 && orderStatus === "REJECTED"
                            ? "Rejected"
                            : index === 3 && orderStatus === "DELIVERED"
                              ? "Delivered"
                              : step.title}
                        </h3>

                        <p className="mt-1 text-sm text-gray-500">
                          {index === 3 && orderStatus === "REJECTED"
                            ? "This order has been rejected."
                            : index === 3 && orderStatus === "DELIVERED"
                              ? "This order has been delivered successfully."
                              : step.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[30px] border border-gray-200 p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-3">
                <FontAwesomeIcon icon={faLocationDot} className="h-5 w-5" />

                <h2 className="font-heading text-2xl uppercase">
                  Delivery Details
                </h2>
              </div>

              {hasDeliveryDetails ? (
                <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
                  <div>
                    <p className="text-gray-500">Full Name</p>
                    <p className="mt-1 font-semibold">
                      {orderWithDelivery.deliveryFullName || "Not added"}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">Phone Number</p>
                    <p className="mt-1 font-semibold">
                      {orderWithDelivery.deliveryPhone || "Not added"}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">Email Address</p>
                    <p className="mt-1 font-semibold">
                      {orderWithDelivery.deliveryEmail || "Not added"}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500">City / Area</p>
                    <p className="mt-1 font-semibold">
                      {[
                        orderWithDelivery.deliveryCity,
                        orderWithDelivery.deliveryArea,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Not added"}
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <p className="text-gray-500">Full Address</p>
                    <p className="mt-1 font-semibold leading-6">
                      {orderWithDelivery.deliveryAddress || "Not added"}
                    </p>
                  </div>

                  {(orderWithDelivery.deliveryAddressLine1 ||
                    orderWithDelivery.deliveryAddressLine2 ||
                    orderWithDelivery.deliveryState ||
                    orderWithDelivery.deliveryCountry ||
                    orderWithDelivery.deliveryZipCode) && (
                    <div className="md:col-span-2">
                      <p className="text-gray-500">Address Details</p>
                      <p className="mt-1 font-semibold leading-6">
                        {[
                          orderWithDelivery.deliveryAddressLine1,
                          orderWithDelivery.deliveryAddressLine2,
                          orderWithDelivery.deliveryState,
                          orderWithDelivery.deliveryCountry,
                          orderWithDelivery.deliveryZipCode,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                  )}

                  {orderWithDelivery.deliveryNote && (
                    <div className="md:col-span-2">
                      <p className="text-gray-500">Order Note</p>
                      <p className="mt-1 font-semibold leading-6">
                        {orderWithDelivery.deliveryNote}
                      </p>
                    </div>
                  )}

                  {hasDeliveryCoordinates && (
                    <div className="md:col-span-2">
                      <p className="text-gray-500">Delivery Location</p>

                      <Link
                        href={getGoogleMapOpenUrl(
                          deliveryLatitude,
                          deliveryLongitude
                        )}
                        target="_blank"
                        className="mt-1 inline-block text-sm font-semibold underline"
                      >
                        Open delivery location in Google Maps
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  Delivery details were not found for this order.
                </p>
              )}
            </div>

            <div className="rounded-[30px] border border-gray-200 p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-3">
                <FontAwesomeIcon icon={faReceipt} className="h-5 w-5" />

                <h2 className="font-heading text-2xl uppercase">
                  Ordered Items
                </h2>
              </div>

              <div className="space-y-4">
                {orderWithDelivery.items.map((item) => {
                  const orderItem = item as TrackingOrderItemWithVariation;

                  const itemType = getItemType(orderItem);
                  const vendorName = getItemVendorName(orderItem);
                  const lineTotal =
                    Number(orderItem.price) * Number(orderItem.quantity);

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
          </div>

          <aside className="h-fit rounded-[30px] border border-gray-200 p-6 shadow-sm">
            <h2 className="font-heading text-2xl uppercase">
              Payment Summary
            </h2>

            <div className="mt-6 space-y-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-semibold">
                  {formatAmount(
                    orderWithDelivery.currency,
                    Number(orderWithDelivery.subtotal)
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Shipping / Delivery</span>
                <span className="font-semibold">
                  {formatAmount(
                    orderWithDelivery.currency,
                    Number(orderWithDelivery.shipping)
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Tax</span>
                <span className="font-semibold">
                  {formatAmount(
                    orderWithDelivery.currency,
                    Number(orderWithDelivery.tax)
                  )}
                </span>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500">{amountLabel}</span>
                  <span className="text-xl font-bold">
                    {formatAmount(
                      orderWithDelivery.currency,
                      Number(orderWithDelivery.total)
                    )}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50 p-4">
                <p className="text-gray-500">Payment Method</p>
                <p className="mt-1 font-semibold">{paymentMethod}</p>
              </div>

              {!isPaid && (
                <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-yellow-800">
                  This is a Cash on Delivery order. Payment will be collected at
                  the time of delivery.
                </div>
              )}
            </div>

            <div className="mt-6 space-y-3">
              <Link
                href={`/checkout/success?orderId=${orderWithDelivery.id}`}
                className="flex w-full items-center justify-center rounded-full bg-black px-6 py-3 text-sm font-semibold text-white"
              >
                View Receipt
              </Link>

              <Link
                href="/"
                className="flex w-full items-center justify-center rounded-full border border-gray-300 px-6 py-3 text-sm font-semibold hover:bg-gray-100"
              >
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}