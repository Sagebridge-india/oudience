import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBagShopping,
  faCalendarDays,
  faCircleCheck,
  faClock,
  faCreditCard,
  faLocationDot,
  faReceipt,
  faUtensils,
  faUserGroup,
} from "@fortawesome/free-solid-svg-icons";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type SuccessPageProps = {
  searchParams: Promise<{
    orderId?: string;
    reservationId?: string;
    reservationCode?: string;
    type?: string;
  }>;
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

type OrderItemVariationSnapshot = {
  variantTitle?: string | null;
  variantSku?: string | null;
  variantOptions?: Prisma.JsonValue | null;
  variantImage?: string | null;
  product?: {
    images?: string[] | null;
  } | null;
};

type ParsedReservationMenuLine = {
  foodPackage: string;
  quantity: string;
  amount: string;
};

export const dynamic = "force-dynamic";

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

function formatReservationDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatAmount(value: unknown) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "0.00";
  }

  return amount.toFixed(2);
}

function formatCurrencyAmount(currency: string, value: unknown) {
  return `${currency} ${formatAmount(value)}`;
}

function getItemType(item: {
  productId: string | null;
  serviceId: string | null;
}) {
  if (item.productId) {
    return "Product";
  }

  if (item.serviceId) {
    return "Service";
  }

  return "Item";
}

function getGoogleMapOpenUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function getRestaurantMapUrl(restaurant: {
  latitude: { toString: () => string } | null;
  longitude: { toString: () => string } | null;
  address: string | null;
  area: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
}) {
  const latitude = restaurant.latitude ? restaurant.latitude.toString() : "";
  const longitude = restaurant.longitude ? restaurant.longitude.toString() : "";

  if (latitude && longitude) {
    return getGoogleMapOpenUrl(latitude, longitude);
  }

  const address = [
    restaurant.address,
    restaurant.area,
    restaurant.city,
    restaurant.state,
    restaurant.country,
  ]
    .filter(Boolean)
    .join(", ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    address || "restaurant"
  )}`;
}

function splitReservationNote(customerNote: string | null) {
  if (!customerNote) {
    return {
      plainNote: "",
      menuLines: [] as string[],
    };
  }

  const marker = "Selected menu items:";
  const markerIndex = customerNote.indexOf(marker);

  if (markerIndex === -1) {
    return {
      plainNote: customerNote.trim(),
      menuLines: [] as string[],
    };
  }

  const plainNote = customerNote.slice(0, markerIndex).trim();
  const menuText = customerNote.slice(markerIndex + marker.length).trim();

  const menuLines = menuText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^-+\s*/, ""));

  return {
    plainNote,
    menuLines,
  };
}

function parseMenuLineForTable(line: string): ParsedReservationMenuLine {
  const match = line.match(/^(.*?)\s×\s(\d+)\s\((.*?)\)\s=\s(.+)$/);

  if (!match) {
    return {
      foodPackage: line,
      quantity: "-",
      amount: "-",
    };
  }

  return {
    foodPackage: match[1].trim(),
    quantity: match[2].trim(),
    amount: match[4].trim(),
  };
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

function getOrderItemImage(item: OrderItemVariationSnapshot) {
  if (item.variantImage) {
    return item.variantImage;
  }

  if (item.product?.images?.[0]) {
    return item.product.images[0];
  }

  return null;
}

export default async function CheckoutSuccessPage({
  searchParams,
}: SuccessPageProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "CUSTOMER") {
    redirect(getDashboardPath(user.role));
  }

  const params = await searchParams;
  const orderId = params.orderId || "";
  const reservationId = params.reservationId || "";
  const reservationCode = params.reservationCode || "";
  const successType = params.type || "";

  const isRestaurantReservationSuccess =
    successType === "restaurant-reservation" ||
    Boolean(reservationId) ||
    Boolean(reservationCode);

  if (isRestaurantReservationSuccess) {
    if (!reservationId && !reservationCode) {
      notFound();
    }

    const reservation = await prisma.restaurantReservation.findFirst({
      where: reservationId
        ? {
            id: reservationId,
            customerId: user.id,
          }
        : {
            reservationCode,
            customerId: user.id,
          },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            slug: true,
            address: true,
            area: true,
            city: true,
            state: true,
            country: true,
            latitude: true,
            longitude: true,
          },
        },
        table: {
          select: {
            id: true,
            tableNumber: true,
            capacity: true,
            seatingArea: true,
          },
        },
      },
    });

    if (!reservation) {
      notFound();
    }

    const isPaymentPaid = String(reservation.paymentStatus) === "PAID";
    const totalLabel = isPaymentPaid ? "Total Paid" : "Amount to Pay";
    const reservationNoteDetails = splitReservationNote(
      reservation.customerNote
    );

    return (
      <main className="min-h-screen bg-white text-black">
        <section className="mx-auto flex min-h-screen max-w-[1000px] items-center justify-center px-6 py-10">
          <div className="w-full rounded-[30px] border border-gray-200 p-8 shadow-sm md:p-10">
            <div className="text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
                <FontAwesomeIcon
                  icon={faCircleCheck}
                  className="h-10 w-10 text-green-600"
                />
              </div>

              <h1 className="mt-6 font-heading text-4xl uppercase">
                Reservation Created Successfully
              </h1>

              <p className="mt-3 text-sm text-gray-500">
                Your restaurant reservation has been created successfully.
                Please check the reservation details below.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 rounded-3xl bg-gray-50 p-5 text-sm md:grid-cols-2">
              <div>
                <p className="text-gray-500">Reservation Code</p>
                <p className="mt-1 break-all font-medium">
                  {reservation.reservationCode}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Created At</p>
                <p className="mt-1 font-medium">
                  {formatDate(reservation.createdAt)}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Reservation Status</p>
                <p className="mt-1 font-medium">
                  {formatStatus(String(reservation.status))}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Payment Status</p>
                <p className="mt-1 font-medium">
                  {formatStatus(String(reservation.paymentStatus))}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Payment Method</p>
                <p className="mt-1 font-medium">Cash on Delivery</p>
              </div>

              <div>
                <p className="text-gray-500">Guests</p>
                <p className="mt-1 font-medium">{reservation.guests}</p>
              </div>
            </div>

            <div className="mt-8 rounded-3xl border border-gray-200 p-5">
              <div className="mb-5 flex items-center gap-3">
                <FontAwesomeIcon icon={faUtensils} className="h-5 w-5" />

                <h2 className="font-heading text-2xl uppercase">
                  Restaurant Details
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
                <div>
                  <p className="text-gray-500">Restaurant</p>
                  <p className="mt-1 font-medium">
                    {reservation.restaurant.name}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Table</p>
                  <p className="mt-1 font-medium">
                    {reservation.table
                      ? `Table ${reservation.table.tableNumber} · ${reservation.table.capacity} capacity`
                      : "Table not available"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Area / City</p>
                  <p className="mt-1 font-medium">
                    {[reservation.restaurant.area, reservation.restaurant.city]
                      .filter(Boolean)
                      .join(", ") || "Not added"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Location</p>

                  <Link
                    href={getRestaurantMapUrl(reservation.restaurant)}
                    target="_blank"
                    className="mt-1 inline-block font-medium underline"
                  >
                    Open restaurant location in Google Maps
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-8 rounded-3xl border border-gray-200 p-5">
              <div className="mb-5 flex items-center gap-3">
                <FontAwesomeIcon icon={faCalendarDays} className="h-5 w-5" />

                <h2 className="font-heading text-2xl uppercase">
                  Reservation Schedule
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="mb-2 flex items-center gap-2 text-gray-500">
                    <FontAwesomeIcon icon={faCalendarDays} className="h-4 w-4" />
                    <p>Date</p>
                  </div>

                  <p className="font-medium">
                    {formatReservationDate(reservation.reservationDate)}
                  </p>
                </div>

                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="mb-2 flex items-center gap-2 text-gray-500">
                    <FontAwesomeIcon icon={faClock} className="h-4 w-4" />
                    <p>Time</p>
                  </div>

                  <p className="font-medium">
                    {reservation.startTime} - {reservation.endTime}
                  </p>
                </div>

                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="mb-2 flex items-center gap-2 text-gray-500">
                    <FontAwesomeIcon icon={faUserGroup} className="h-4 w-4" />
                    <p>Guests</p>
                  </div>

                  <p className="font-medium">{reservation.guests}</p>
                </div>
              </div>
            </div>

            <div className="mt-8 rounded-3xl border border-gray-200 p-5">
              <div className="mb-5 flex items-center gap-3">
                <FontAwesomeIcon icon={faBagShopping} className="h-5 w-5" />

                <h2 className="font-heading text-2xl uppercase">
                  Selected Menu Items
                </h2>
              </div>

              {reservationNoteDetails.menuLines.length > 0 ? (
                <div className="overflow-hidden rounded-2xl border border-gray-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 font-semibold text-gray-600">
                          Food Package
                        </th>

                        <th className="px-4 py-3 text-center font-semibold text-gray-600">
                          Quantity
                        </th>

                        <th className="px-4 py-3 text-right font-semibold text-gray-600">
                          Amount
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {reservationNoteDetails.menuLines.map((line, index) => {
                        const menuItem = parseMenuLineForTable(line);

                        return (
                          <tr key={`${line}-${index}`}>
                            <td className="px-4 py-3 font-medium text-black">
                              {menuItem.foodPackage}
                            </td>

                            <td className="px-4 py-3 text-center text-gray-700">
                              {menuItem.quantity}
                            </td>

                            <td className="px-4 py-3 text-right font-semibold text-black">
                              {menuItem.amount}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  No selected menu item details were found for this reservation.
                </p>
              )}

              {reservationNoteDetails.plainNote ? (
                <div className="mt-5 rounded-2xl border border-gray-100 p-4">
                  <p className="text-sm text-gray-500">Customer Note</p>
                  <p className="mt-1 text-sm font-medium leading-6">
                    {reservationNoteDetails.plainNote}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-8 rounded-3xl border border-gray-200 p-5">
              <div className="mb-5 flex items-center gap-3">
                <FontAwesomeIcon icon={faReceipt} className="h-5 w-5" />

                <h2 className="font-heading text-2xl uppercase">
                  Payment Summary
                </h2>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Reservation Amount</span>
                  <span>
                    {reservation.currency} {formatAmount(reservation.amount)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-500">
                    <FontAwesomeIcon
                      icon={faCreditCard}
                      className="mr-2 h-4 w-4"
                    />
                    Payment Method
                  </span>
                  <span>Cash on Delivery</span>
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <div className="flex justify-between text-lg font-semibold">
                    <span>{totalLabel}</span>
                    <span>
                      {reservation.currency} {formatAmount(reservation.amount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {!isPaymentPaid && (
              <div className="mt-6 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
                Payment is currently pending. For restaurant reservations, the
                customer will complete the payment at the restaurant.
              </div>
            )}

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/restaurants"
                className="rounded-full bg-black px-8 py-3 text-center text-sm font-medium text-white"
              >
                Browse Restaurants
              </Link>

              <Link
                href={`/restaurants/${reservation.restaurant.slug}`}
                className="rounded-full border border-gray-300 px-8 py-3 text-center text-sm font-medium"
              >
                View Restaurant
              </Link>

              <Link
                href="/customer/restaurant-reservations"
                className="rounded-full border border-gray-300 px-8 py-3 text-center text-sm font-medium"
              >
                View My Reservations
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (!orderId) {
    notFound();
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      customerId: user.id,
    },
    include: {
      items: {
        include: {
          product: {
            select: {
              title: true,
              images: true,
            },
          },
          service: {
            select: {
              title: true,
            },
          },
        },
      },
      payment: true,
    },
  });

  if (!order) {
    notFound();
  }

  const orderWithDelivery = order as typeof order & OrderDeliveryFields;

  const isPaymentPaid = String(orderWithDelivery.paymentStatus) === "PAID";
  const totalLabel = isPaymentPaid ? "Total Paid" : "Amount to Pay";

  const paymentMethod = orderWithDelivery.payment?.method
    ? formatStatus(String(orderWithDelivery.payment.method))
    : "Pending";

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
      <section className="mx-auto flex min-h-screen max-w-[1000px] items-center justify-center px-6 py-10">
        <div className="w-full rounded-[30px] border border-gray-200 p-8 shadow-sm md:p-10">
          <div className="text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
              <FontAwesomeIcon
                icon={faCircleCheck}
                className="h-10 w-10 text-green-600"
              />
            </div>

            <h1 className="mt-6 font-heading text-4xl uppercase">
              Order Placed Successfully
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              Your order has been created successfully, and your cart has been
              cleared.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 rounded-3xl bg-gray-50 p-5 text-sm md:grid-cols-2">
            <div>
              <p className="text-gray-500">Order ID</p>
              <p className="mt-1 break-all font-medium">
                {orderWithDelivery.id}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Order Date</p>
              <p className="mt-1 font-medium">
                {formatDate(orderWithDelivery.createdAt)}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Order Status</p>
              <p className="mt-1 font-medium">
                {formatStatus(String(orderWithDelivery.status))}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Payment Status</p>
              <p className="mt-1 font-medium">
                {formatStatus(String(orderWithDelivery.paymentStatus))}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Payment Method</p>
              <p className="mt-1 font-medium">{paymentMethod}</p>
            </div>

            <div>
              <p className="text-gray-500">Items</p>
              <p className="mt-1 font-medium">
                {orderWithDelivery.items.length}
              </p>
            </div>
          </div>

          <div className="mt-8 rounded-3xl border border-gray-200 p-5">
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
                  <p className="mt-1 font-medium">
                    {orderWithDelivery.deliveryFullName || "Not added"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Phone Number</p>
                  <p className="mt-1 font-medium">
                    {orderWithDelivery.deliveryPhone || "Not added"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Email Address</p>
                  <p className="mt-1 font-medium">
                    {orderWithDelivery.deliveryEmail || "Not added"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">City / Area</p>
                  <p className="mt-1 font-medium">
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
                  <p className="mt-1 font-medium leading-6">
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
                    <p className="mt-1 font-medium leading-6">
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
                    <p className="mt-1 font-medium leading-6">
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
                      className="mt-1 inline-block text-sm font-medium underline"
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

          <div className="mt-8 rounded-3xl border border-gray-200 p-5">
            <div className="mb-5 flex items-center gap-3">
              <FontAwesomeIcon icon={faBagShopping} className="h-5 w-5" />

              <h2 className="font-heading text-2xl uppercase">
                Ordered Items
              </h2>
            </div>

            <div className="space-y-4">
              {orderWithDelivery.items.map((item) => {
                const orderItem = item as typeof item &
                  OrderItemVariationSnapshot;

                const itemType = getItemType({
                  productId: orderItem.productId,
                  serviceId: orderItem.serviceId,
                });

                const itemTitle =
                  orderItem.title ||
                  orderItem.product?.title ||
                  orderItem.service?.title ||
                  "Order Item";

                const lineTotal =
                  Number(orderItem.price) * Number(orderItem.quantity);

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
                    className="flex flex-col gap-4 border-b border-gray-100 pb-4 last:border-b-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 gap-4">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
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

                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
                            {itemType}
                          </span>

                          {hasVariationDetails ? (
                            <span className="rounded-full bg-black px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                              Variation
                            </span>
                          ) : null}
                        </div>

                        <p className="text-sm font-medium">{itemTitle}</p>

                        {hasVariationDetails ? (
                          <div className="mt-3 rounded-2xl border border-gray-200 bg-gray-50 p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                                Selected Variation
                              </p>

                              {orderItem.variantTitle ? (
                                <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-gray-700">
                                  {orderItem.variantTitle}
                                </span>
                              ) : null}
                            </div>

                            {variantEntries.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {variantEntries.map(([name, value]) => (
                                  <span
                                    key={`${orderItem.id}-${name}-${value}`}
                                    className="rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-medium text-gray-700"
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
                          {formatCurrencyAmount(
                            orderItem.currency,
                            orderItem.price
                          )}
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm font-semibold">
                      {formatCurrencyAmount(orderItem.currency, lineTotal)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 rounded-3xl border border-gray-200 p-5">
            <div className="mb-5 flex items-center gap-3">
              <FontAwesomeIcon icon={faReceipt} className="h-5 w-5" />

              <h2 className="font-heading text-2xl uppercase">
                Payment Summary
              </h2>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>
                  {formatCurrencyAmount(
                    orderWithDelivery.currency,
                    orderWithDelivery.subtotal
                  )}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">Shipping / Delivery</span>
                <span>
                  {formatCurrencyAmount(
                    orderWithDelivery.currency,
                    orderWithDelivery.shipping
                  )}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">Tax</span>
                <span>
                  {formatCurrencyAmount(
                    orderWithDelivery.currency,
                    orderWithDelivery.tax
                  )}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">
                  <FontAwesomeIcon
                    icon={faCreditCard}
                    className="mr-2 h-4 w-4"
                  />
                  Payment Method
                </span>
                <span>{paymentMethod}</span>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="flex justify-between text-lg font-semibold">
                  <span>{totalLabel}</span>
                  <span>
                    {formatCurrencyAmount(
                      orderWithDelivery.currency,
                      orderWithDelivery.total
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {!isPaymentPaid && (
            <div className="mt-6 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
              Payment is currently pending. For Cash on Delivery orders, the
              customer will complete the payment at the time of delivery.
            </div>
          )}

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="rounded-full bg-black px-8 py-3 text-center text-sm font-medium text-white"
            >
              Continue Shopping
            </Link>

            <Link
              href={`/customer/orders/${orderWithDelivery.id}`}
              className="rounded-full border border-gray-300 px-8 py-3 text-center text-sm font-medium"
            >
              Track Order
            </Link>

            <Link
              href="/customer/orders"
              className="rounded-full border border-gray-300 px-8 py-3 text-center text-sm font-medium"
            >
              View My Orders
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}