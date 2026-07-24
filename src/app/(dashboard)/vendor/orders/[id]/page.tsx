import Link from "next/link";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const vendorStatusOptions: Array<{
  value: OrderStatus;
  label: string;
}> = [
  { value: "PENDING", label: "Pending" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REJECTED", label: "Rejected" },
  { value: "REFUNDED", label: "Refunded" },
];

const paymentStatusOptions: Array<{
  value: PaymentStatus;
  label: string;
}> = [
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "FAILED", label: "Failed" },
  { value: "REFUNDED", label: "Refunded" },
];

const terminalStatuses: OrderStatus[] = [
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "REFUNDED",
];

const vendorOrderInclude = {
  payment: true,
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
          id: true,
          title: true,
          slug: true,
          images: true,
          vendorId: true,
        },
      },
      service: {
        select: {
          id: true,
          title: true,
          slug: true,
          vendorId: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type VendorOrder = Prisma.OrderGetPayload<{
  include: typeof vendorOrderInclude;
}>;

type VendorOrderItem = VendorOrder["items"][number];

type VendorOrderItemWithVariation = VendorOrderItem & {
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

  deliveryNote: string | null;
};

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

function getCleanString(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function getParentOrderStatus(itemStatuses: OrderStatus[]): OrderStatus {
  if (itemStatuses.length === 0) {
    return "PENDING";
  }

  const everyPending = itemStatuses.every((status) => status === "PENDING");
  const everyAccepted = itemStatuses.every((status) => status === "ACCEPTED");
  const everyProcessing = itemStatuses.every(
    (status) => status === "PROCESSING"
  );
  const everyShipped = itemStatuses.every((status) => status === "SHIPPED");
  const everyDelivered = itemStatuses.every((status) => status === "DELIVERED");
  const everyCompleted = itemStatuses.every(
    (status) => status === "COMPLETED"
  );
  const everyCancelled = itemStatuses.every(
    (status) => status === "CANCELLED"
  );
  const everyRejected = itemStatuses.every((status) => status === "REJECTED");
  const everyRefunded = itemStatuses.every((status) => status === "REFUNDED");

  if (everyPending) return "PENDING";
  if (everyAccepted) return "ACCEPTED";
  if (everyProcessing) return "PROCESSING";
  if (everyShipped) return "SHIPPED";
  if (everyDelivered) return "DELIVERED";
  if (everyCompleted) return "COMPLETED";
  if (everyCancelled) return "CANCELLED";
  if (everyRejected) return "REJECTED";
  if (everyRefunded) return "REFUNDED";

  const hasActiveItem = itemStatuses.some(
    (status) => !terminalStatuses.includes(status)
  );

  if (!hasActiveItem) {
    if (itemStatuses.some((status) => status === "COMPLETED")) {
      return "COMPLETED";
    }

    if (itemStatuses.some((status) => status === "REFUNDED")) {
      return "REFUNDED";
    }

    if (itemStatuses.some((status) => status === "CANCELLED")) {
      return "CANCELLED";
    }

    if (itemStatuses.some((status) => status === "REJECTED")) {
      return "REJECTED";
    }
  }

  if (itemStatuses.some((status) => status === "DELIVERED")) {
    return "DELIVERED";
  }

  if (itemStatuses.some((status) => status === "SHIPPED")) {
    return "SHIPPED";
  }

  if (itemStatuses.some((status) => status === "PROCESSING")) {
    return "PROCESSING";
  }

  if (itemStatuses.some((status) => status === "ACCEPTED")) {
    return "ACCEPTED";
  }

  return "PROCESSING";
}

async function getApprovedVendorForCurrentUser() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Authentication is required.");
  }

  if (user.role !== "VENDOR") {
    throw new Error("Only vendors can update vendor order information.");
  }

  const vendor = await prisma.vendorProfile.findUnique({
    where: {
      userId: user.id,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!vendor) {
    throw new Error("Vendor profile was not found.");
  }

  if (vendor.status !== "APPROVED") {
    throw new Error("Only approved vendors can update order information.");
  }

  return vendor;
}

async function getVendorOrderItemIds(orderId: string, vendorId: string) {
  const vendorItems = await prisma.orderItem.findMany({
    where: {
      orderId,
      OR: [
        {
          product: {
            is: {
              vendorId,
            },
          },
        },
        {
          service: {
            is: {
              vendorId,
            },
          },
        },
      ],
    },
    select: {
      id: true,
    },
  });

  return vendorItems.map((item) => item.id);
}

async function updateVendorAssignedOrderStatus(formData: FormData) {
  "use server";

  const vendor = await getApprovedVendorForCurrentUser();

  const orderId = getCleanString(formData.get("orderId"));
  const requestedStatus = getCleanString(formData.get("status")) as OrderStatus;
  const vendorNote = getCleanString(formData.get("vendorNote"));

  if (!orderId) {
    throw new Error("Order ID is required.");
  }

  const allowedStatuses = vendorStatusOptions.map((option) => option.value);

  if (!allowedStatuses.includes(requestedStatus)) {
    throw new Error("Invalid assigned order status.");
  }

  const vendorItemIds = await getVendorOrderItemIds(orderId, vendor.id);

  if (vendorItemIds.length === 0) {
    throw new Error("No assigned order items were found for your vendor account.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.orderItem.updateMany({
      where: {
        id: {
          in: vendorItemIds,
        },
      },
      data: {
        status: requestedStatus,
        vendorNote: vendorNote || null,
      },
    });

    const allOrderItems = await tx.orderItem.findMany({
      where: {
        orderId,
      },
      select: {
        status: true,
      },
    });

    const parentOrderStatus = getParentOrderStatus(
      allOrderItems.map((item) => item.status)
    );

    await tx.order.update({
      where: {
        id: orderId,
      },
      data: {
        status: parentOrderStatus,
      },
    });
  });

  revalidatePath("/vendor/orders");
  revalidatePath(`/vendor/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/reports/orders");
  revalidatePath("/reports/sales");
  revalidatePath("/vendor/reports/orders");
  revalidatePath("/vendor/reports/sales");
}

async function updateVendorPaymentStatus(formData: FormData) {
  "use server";

  const vendor = await getApprovedVendorForCurrentUser();

  const orderId = getCleanString(formData.get("orderId"));
  const paymentStatus = getCleanString(
    formData.get("paymentStatus")
  ) as PaymentStatus;

  if (!orderId) {
    throw new Error("Order ID is required.");
  }

  const allowedStatuses = paymentStatusOptions.map((option) => option.value);

  if (!allowedStatuses.includes(paymentStatus)) {
    throw new Error("Invalid payment status.");
  }

  const vendorItemIds = await getVendorOrderItemIds(orderId, vendor.id);

  if (vendorItemIds.length === 0) {
    throw new Error("No assigned order items were found for your vendor account.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: {
        id: orderId,
      },
      data: {
        paymentStatus,
      },
    });

    const payment = await tx.payment.findUnique({
      where: {
        orderId,
      },
      select: {
        id: true,
      },
    });

    if (payment) {
      await tx.payment.update({
        where: {
          id: payment.id,
        },
        data: {
          status: paymentStatus,
        },
      });
    }
  });

  revalidatePath("/vendor/orders");
  revalidatePath(`/vendor/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/reports/orders");
  revalidatePath("/reports/sales");
  revalidatePath("/vendor/reports/orders");
  revalidatePath("/vendor/reports/sales");
}

async function updateVendorOrderItemStatus(formData: FormData) {
  "use server";

  const vendor = await getApprovedVendorForCurrentUser();

  const orderId = getCleanString(formData.get("orderId"));
  const orderItemId = getCleanString(formData.get("orderItemId"));
  const requestedStatus = getCleanString(formData.get("status")) as OrderStatus;
  const vendorNote = getCleanString(formData.get("vendorNote"));

  if (!orderId) {
    throw new Error("Order ID is required.");
  }

  if (!orderItemId) {
    throw new Error("Order item ID is required.");
  }

  const allowedStatuses = vendorStatusOptions.map((option) => option.value);

  if (!allowedStatuses.includes(requestedStatus)) {
    throw new Error("Invalid vendor order item status.");
  }

  const orderItem = await prisma.orderItem.findUnique({
    where: {
      id: orderItemId,
    },
    include: {
      product: {
        select: {
          vendorId: true,
        },
      },
      service: {
        select: {
          vendorId: true,
        },
      },
    },
  });

  if (!orderItem) {
    throw new Error("Order item was not found.");
  }

  if (orderItem.orderId !== orderId) {
    throw new Error("This order item does not belong to the selected order.");
  }

  const belongsToVendor =
    orderItem.product?.vendorId === vendor.id ||
    orderItem.service?.vendorId === vendor.id;

  if (!belongsToVendor) {
    throw new Error("You can update only your own order items.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.orderItem.update({
      where: {
        id: orderItem.id,
      },
      data: {
        status: requestedStatus,
        vendorNote: vendorNote || null,
      },
    });

    const allOrderItems = await tx.orderItem.findMany({
      where: {
        orderId,
      },
      select: {
        status: true,
      },
    });

    const parentOrderStatus = getParentOrderStatus(
      allOrderItems.map((item) => item.status)
    );

    await tx.order.update({
      where: {
        id: orderId,
      },
      data: {
        status: parentOrderStatus,
      },
    });
  });

  revalidatePath("/vendor/orders");
  revalidatePath(`/vendor/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/reports/orders");
  revalidatePath("/reports/sales");
  revalidatePath("/vendor/reports/orders");
  revalidatePath("/vendor/reports/sales");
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

function formatAmount(currency: string, amount: unknown) {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

function getStatusClass(status: string) {
  if (
    status === "PAID" ||
    status === "COMPLETED" ||
    status === "DELIVERED" ||
    status === "ACCEPTED"
  ) {
    return "border-green-200 bg-green-50 text-green-700";
  }

  if (
    status === "PROCESSING" ||
    status === "PENDING" ||
    status === "SHIPPED"
  ) {
    return "border-yellow-200 bg-yellow-50 text-yellow-700";
  }

  if (
    status === "CANCELLED" ||
    status === "FAILED" ||
    status === "REFUNDED" ||
    status === "REJECTED"
  ) {
    return "border-red-200 bg-red-50 text-red-700";
  }

  return "border-gray-200 bg-gray-50 text-gray-700";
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

function getItemType(item: VendorOrderItem) {
  if (item.productId) {
    return "Product";
  }

  if (item.serviceId) {
    return "Service";
  }

  return "Item";
}

function getItemTitle(item: VendorOrderItem) {
  return (
    item.title || item.product?.title || item.service?.title || "Order Item"
  );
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

function getItemImage(item: VendorOrderItemWithVariation) {
  if (item.variantImage) {
    return item.variantImage;
  }

  if (item.product?.images?.[0]) {
    return item.product.images[0];
  }

  return null;
}

function getShortAddress(order: VendorOrder & OrderDeliveryFields) {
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

export default async function VendorOrderDetailPage({ params }: PageProps) {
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
    redirect("/vendor/dashboard");
  }

  const { id } = await params;

  const order = await prisma.order.findFirst({
    where: {
      id,
      items: {
        some: {
          OR: [
            {
              product: {
                is: {
                  vendorId: vendor.id,
                },
              },
            },
            {
              service: {
                is: {
                  vendorId: vendor.id,
                },
              },
            },
          ],
        },
      },
    },
    include: vendorOrderInclude,
  });

  if (!order) {
    notFound();
  }

  const vendorItems = order.items.filter((item) => {
    return (
      item.product?.vendorId === vendor.id ||
      item.service?.vendorId === vendor.id
    );
  });

  if (vendorItems.length === 0) {
    notFound();
  }

  const orderWithDelivery = order as VendorOrder & OrderDeliveryFields;

  const vendorSubtotal = vendorItems.reduce((total, item) => {
    return total + Number(item.price) * Number(item.quantity);
  }, 0);

  const paymentMethod = order.payment?.method
    ? formatStatus(String(order.payment.method))
    : "Pending";

  const deliveryAddress = getShortAddress(orderWithDelivery);
  const canUpdateStatus = vendor.status === "APPROVED";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Vendor Order Details
          </p>

          <h1 className="mt-2 font-heading text-2xl text-gray-900 dark:text-white">
            Order #{order.id}
          </h1>

          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            View customer order details, assigned vendor items, order status,
            and payment status for {vendor.businessName}.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/vendor/orders"
            className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03]"
          >
            Back to Orders
          </Link>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${getStatusClass(
                      String(order.status)
                    )}`}
                  >
                    {formatStatus(String(order.status))}
                  </span>

                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${getStatusClass(
                      String(order.paymentStatus)
                    )}`}
                  >
                    Payment {formatStatus(String(order.paymentStatus))}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 text-sm md:grid-cols-2">
                  <div>
                    <p className="text-gray-500 dark:text-gray-400">
                      Customer Name
                    </p>
                    <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                      {order.customer.name}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500 dark:text-gray-400">
                      Customer Email
                    </p>
                    <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                      {order.customer.email}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500 dark:text-gray-400">
                      Order Date
                    </p>
                    <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                      {formatDate(order.createdAt)}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500 dark:text-gray-400">
                      Payment Method
                    </p>
                    <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                      {paymentMethod}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-900 lg:min-w-[220px] lg:text-right">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Vendor Items Total
                </p>

                <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                  {formatAmount(order.currency, vendorSubtotal)}
                </p>

                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {vendorItems.length} item{vendorItems.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="mb-5">
              <h2 className="font-heading text-lg text-gray-900 dark:text-white">
                Vendor Order Controls
              </h2>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Update the status of your assigned order items and payment
                status. Assigned order status updates all items that belong to
                your vendor account and recalculates the full order status.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <form
                action={updateVendorAssignedOrderStatus}
                className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900"
              >
                <input type="hidden" name="orderId" value={order.id} />

                <label
                  htmlFor="vendor-assigned-order-status"
                  className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                >
                  Assigned Order Status
                </label>

                <select
                  id="vendor-assigned-order-status"
                  name="status"
                  defaultValue={String(order.status)}
                  disabled={!canUpdateStatus}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                >
                  {vendorStatusOptions.map((option) => (
                    <option
                      key={`assigned-order-${option.value}`}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-3 text-xs leading-5 text-gray-500 dark:text-gray-400">
                  Use this when payment is collected, failed, pending, or
                  refunded. This updates the order payment status and the linked
                  payment record.
                </p>

                {/* <label
                  htmlFor="vendor-assigned-order-note"
                  className="mt-3 block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                >
                  Vendor Note
                </label>

                <input
                  id="vendor-assigned-order-note"
                  name="vendorNote"
                  placeholder="Add an optional note for assigned items"
                  disabled={!canUpdateStatus}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                /> */}

                <button
                  type="submit"
                  disabled={!canUpdateStatus}
                  className="mt-3 w-full rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Update Assigned Order
                </button>
              </form>

              <form
                action={updateVendorPaymentStatus}
                className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900"
              >
                <input type="hidden" name="orderId" value={order.id} />

                <label
                  htmlFor="vendor-payment-status"
                  className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                >
                  Payment Status
                </label>

                <select
                  id="vendor-payment-status"
                  name="paymentStatus"
                  defaultValue={String(order.paymentStatus)}
                  disabled={!canUpdateStatus}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                >
                  {paymentStatusOptions.map((option) => (
                    <option
                      key={`vendor-payment-${option.value}`}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>

                <p className="mt-3 text-xs leading-5 text-gray-500 dark:text-gray-400">
                  Use this when payment is collected, failed, pending, or
                  refunded. This updates the order payment status and the linked
                  payment record.
                </p>

                <button
                  type="submit"
                  disabled={!canUpdateStatus}
                  className="mt-3 w-full rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Update Payment Status
                </button>
              </form>
            </div>

            {!canUpdateStatus ? (
              <p className="mt-4 text-xs text-red-600">
                Your vendor account must be approved before you can update order
                or payment status.
              </p>
            ) : null}
          </section>
{/* 
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="mb-5">
              <h2 className="font-heading text-lg text-gray-900 dark:text-white">
                Vendor Item Controls
              </h2>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Update individual product or service item status assigned to
                your vendor account.
              </p>
            </div>

            <div className="space-y-4">
              {vendorItems.map((item) => {
                const orderItem = item as VendorOrderItemWithVariation;
                const itemTitle = getItemTitle(orderItem);
                const itemType = getItemType(orderItem);

                return (
                  <form
                    key={`status-control-${orderItem.id}`}
                    action={updateVendorOrderItemStatus}
                    className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900"
                  >
                    <input type="hidden" name="orderId" value={order.id} />
                    <input
                      type="hidden"
                      name="orderItemId"
                      value={orderItem.id}
                    />

                    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                            {itemType}
                          </span>

                          <span
                            className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${getStatusClass(
                              String(orderItem.status)
                            )}`}
                          >
                            {formatStatus(String(orderItem.status))}
                          </span>
                        </div>

                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {itemTitle}
                        </p>

                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Item ID: {orderItem.id}
                        </p>
                      </div>

                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {formatAmount(
                          orderItem.currency,
                          Number(orderItem.price) * Number(orderItem.quantity)
                        )}
                      </p>
                    </div>

                    <div className="grid gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
                      <div>
                        <label
                          htmlFor={`top-status-${orderItem.id}`}
                          className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                        >
                          Item Status
                        </label>

                        <select
                          id={`top-status-${orderItem.id}`}
                          name="status"
                          defaultValue={String(orderItem.status)}
                          disabled={!canUpdateStatus}
                          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                        >
                          {vendorStatusOptions.map((option) => (
                            <option
                              key={`top-${orderItem.id}-${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`top-vendor-note-${orderItem.id}`}
                          className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                        >
                          Vendor Note
                        </label>

                        <input
                          id={`top-vendor-note-${orderItem.id}`}
                          name="vendorNote"
                          defaultValue={orderItem.vendorNote || ""}
                          placeholder="Add an optional note for this item"
                          disabled={!canUpdateStatus}
                          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={!canUpdateStatus}
                        className="rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Update Item
                      </button>
                    </div>
                  </form>
                );
              })}
            </div>
          </section> */}

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="mb-5">
              <h2 className="font-heading text-lg text-gray-900 dark:text-white">
                Vendor Items
              </h2>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                These are the products or services from this order that belong
                to your vendor account.
              </p>
            </div>

            <div className="space-y-4">
              {vendorItems.map((item) => {
                const orderItem = item as VendorOrderItemWithVariation;

                const itemType = getItemType(orderItem);
                const itemTitle = getItemTitle(orderItem);
                const itemImage = getItemImage(orderItem);
                const lineTotal =
                  Number(orderItem.price) * Number(orderItem.quantity);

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
                    className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex min-w-0 flex-1 gap-4">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
                          {itemImage ? (
                            <img
                              src={itemImage}
                              alt={itemTitle}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-gray-400">
                              No Image
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                              {itemType}
                            </span>

                            <span
                              className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${getStatusClass(
                                String(orderItem.status)
                              )}`}
                            >
                              {formatStatus(String(orderItem.status))}
                            </span>

                            {hasVariationDetails ? (
                              <span className="rounded-full bg-black px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                                Variation
                              </span>
                            ) : null}
                          </div>

                          <p className="mt-3 text-sm font-semibold text-gray-900 dark:text-white">
                            {itemTitle}
                          </p>

                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Item ID: {orderItem.id}
                          </p>

                          {orderItem.vendorNote ? (
                            <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs text-gray-600 dark:bg-gray-950 dark:text-gray-300">
                              Vendor Note: {orderItem.vendorNote}
                            </p>
                          ) : null}

                          {hasVariationDetails ? (
                            <div className="mt-3 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-950">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-xs font-semibold uppercase tracking-wide text-gray-700 dark:text-gray-300">
                                  Selected Variation
                                </p>

                                {orderItem.variantTitle ? (
                                  <span className="rounded-full bg-gray-100 px-3 py-1 text-[11px] font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                                    {orderItem.variantTitle}
                                  </span>
                                ) : null}
                              </div>

                              {variantEntries.length > 0 ? (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {variantEntries.map(([name, value]) => (
                                    <span
                                      key={`${orderItem.id}-${name}-${value}`}
                                      className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-[11px] font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                                    >
                                      {name}: {value}
                                    </span>
                                  ))}
                                </div>
                              ) : null}

                              {orderItem.variantSku ? (
                                <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">
                                  SKU: {orderItem.variantSku}
                                </p>
                              ) : null}
                            </div>
                          ) : null}

                         
                            <div className="mt-3 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-950">
                                                  <div className="grid gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
                      <div>
                        <label
                          htmlFor={`top-status-${orderItem.id}`}
                          className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                        >
                          Item Status
                        </label>

                        <select
                          id={`top-status-${orderItem.id}`}
                          name="status"
                          defaultValue={String(orderItem.status)}
                          disabled={!canUpdateStatus}
                          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                        >
                          {vendorStatusOptions.map((option) => (
                            <option
                              key={`top-${orderItem.id}-${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`top-vendor-note-${orderItem.id}`}
                          className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                        >
                          Vendor Note
                        </label>

                        <input
                          id={`top-vendor-note-${orderItem.id}`}
                          name="vendorNote"
                          defaultValue={orderItem.vendorNote || ""}
                          placeholder="Add an optional note for this item"
                          disabled={!canUpdateStatus}
                          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={!canUpdateStatus}
                        className="rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Update Item
                      </button>
                    </div>
                            </div>
                       


                        </div>
                      </div>

                      <div className="rounded-2xl bg-white p-4 text-sm dark:bg-gray-950 lg:min-w-[190px] lg:text-right">
                        <p className="text-gray-500 dark:text-gray-400">
                          Quantity
                        </p>

                        <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                          {orderItem.quantity}
                        </p>

                        <p className="mt-3 text-gray-500 dark:text-gray-400">
                          Unit Price
                        </p>

                        <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                          {formatAmount(
                            orderItem.currency,
                            Number(orderItem.price)
                          )}
                        </p>

                        <p className="mt-3 text-gray-500 dark:text-gray-400">
                          Total
                        </p>

                        <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                          {formatAmount(orderItem.currency, lineTotal)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="mb-5">
              <h2 className="font-heading text-lg text-gray-900 dark:text-white">
                Delivery Information
              </h2>
            </div>

            <div className="grid gap-4 text-sm md:grid-cols-2">
              <div>
                <p className="text-gray-500 dark:text-gray-400">Full Name</p>
                <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                  {orderWithDelivery.deliveryFullName || "Not added"}
                </p>
              </div>

              <div>
                <p className="text-gray-500 dark:text-gray-400">
                  Phone Number
                </p>
                <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                  {orderWithDelivery.deliveryPhone || "Not added"}
                </p>
              </div>

              <div>
                <p className="text-gray-500 dark:text-gray-400">
                  Email Address
                </p>
                <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                  {orderWithDelivery.deliveryEmail || "Not added"}
                </p>
              </div>

              <div>
                <p className="text-gray-500 dark:text-gray-400">City / Area</p>
                <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                  {[
                    orderWithDelivery.deliveryCity,
                    orderWithDelivery.deliveryArea,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Not added"}
                </p>
              </div>

              <div className="md:col-span-2">
                <p className="text-gray-500 dark:text-gray-400">Address</p>
                <p className="mt-1 font-semibold leading-6 text-gray-900 dark:text-white">
                  {deliveryAddress || "Not added"}
                </p>
              </div>

              {orderWithDelivery.deliveryNote ? (
                <div className="md:col-span-2">
                  <p className="text-gray-500 dark:text-gray-400">Order Note</p>
                  <p className="mt-1 font-semibold leading-6 text-gray-900 dark:text-white">
                    {orderWithDelivery.deliveryNote}
                  </p>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
          <h2 className="font-heading text-lg text-gray-900 dark:text-white">
            Order Summary
          </h2>

          <div className="mt-5 space-y-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 dark:text-gray-400">
                Vendor Items Total
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formatAmount(order.currency, vendorSubtotal)}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500 dark:text-gray-400">
                Full Order Subtotal
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formatAmount(order.currency, Number(order.subtotal))}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500 dark:text-gray-400">
                Shipping / Delivery
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formatAmount(order.currency, Number(order.shipping))}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-gray-500 dark:text-gray-400">Tax</span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formatAmount(order.currency, Number(order.tax))}
              </span>
            </div>

            <div className="border-t border-gray-200 pt-4 dark:border-gray-800">
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  Full Order Total
                </span>
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  {formatAmount(order.currency, Number(order.total))}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-900">
              <p className="text-gray-500 dark:text-gray-400">
                Payment Method
              </p>
              <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                {paymentMethod}
              </p>
            </div>

            <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-900">
              <p className="text-gray-500 dark:text-gray-400">
                Payment Status
              </p>
              <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                {formatStatus(String(order.paymentStatus))}
              </p>
            </div>

            <div className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-900">
              <p className="text-gray-500 dark:text-gray-400">Order Status</p>
              <p className="mt-1 font-semibold text-gray-900 dark:text-white">
                {formatStatus(String(order.status))}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}