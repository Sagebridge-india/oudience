import {
  NotificationType,
  PaymentStatus,
  Prisma,
  RestaurantReservationSource,
  RestaurantReservationStatus,
} from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateRestaurantTableSlotAvailability } from "@/lib/restaurant-slots";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type ReservationMenuItemRequest = {
  id?: string;
  menuItemId?: string;
  name?: string;
  price?: number | string;
  currency?: string;
  quantity?: number | string;
  totalPrice?: number | string;
  image?: string;
};

type ReservationMenuItemResponse = {
  id: string;
  name: string;
  price: string;
  currency: string;
  quantity: number;
  totalPrice: string;
  image: string | null;
};

type ReservationRequestBody = {
  checkoutType?: string;
  paymentMethod?: string;

  tableId?: string;
  date?: string;
  reservationDate?: string;
  startTime?: string;
  endTime?: string;
  slotLabel?: string;

  guestCount?: number | string;
  guests?: number | string;

  amount?: number | string;
  currency?: string;
  image?: string;

  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerNote?: string;
  specialRequest?: string;

  menuItems?: ReservationMenuItemRequest[] | string;
  menuItemId?: string;
  menuItemName?: string;
  menuItemPrice?: number | string;
  menuItemCurrency?: string;
  menuItemQuantity?: number | string;
  menuItemTotalPrice?: number | string;
  menuItemIds?: string;
  menuItemNames?: string;
};

type NormalizedRequestedMenuItem = {
  id: string;
  quantity: number;
};

function isValidDateString(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function toDatabaseDate(value: string) {
  if (!isValidDateString(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(Date.UTC(year, month - 1, day));
}

function normalizeText(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function normalizeOptionalText(value: unknown) {
  const normalizedValue = normalizeText(value);

  return normalizedValue.length > 0 ? normalizedValue : null;
}

function parseGuestCount(value: unknown) {
  const guestCount = Number(value);

  if (!Number.isInteger(guestCount) || guestCount < 1) {
    return null;
  }

  return guestCount;
}

function parsePositiveQuantity(value: unknown) {
  const quantity = Number(value);

  if (!Number.isInteger(quantity) || quantity < 1) {
    return 1;
  }

  return quantity;
}

function parseMoneyNumber(value: unknown) {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount < 0) {
    return 0;
  }

  return amount;
}

function formatMoney(value: number) {
  if (!Number.isFinite(value) || value < 0) {
    return "0.00";
  }

  return value.toFixed(2);
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function generateReservationCode() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();

  return `RR-${timestamp}-${randomPart}`;
}

function parseMenuItemsPayload(value: unknown): ReservationMenuItemRequest[] {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsedValue = JSON.parse(value);

      if (Array.isArray(parsedValue)) {
        return parsedValue;
      }
    } catch (error) {
      console.error("RESTAURANT_RESERVATION_MENU_ITEMS_PARSE_ERROR", error);
    }
  }

  return [];
}

function normalizeRequestedMenuItems(
  body: ReservationRequestBody
): NormalizedRequestedMenuItem[] {
  const payloadItems = parseMenuItemsPayload(body.menuItems);

  const normalizedItems = payloadItems
    .map((item) => {
      const id = normalizeText(item.id || item.menuItemId);
      const quantity = parsePositiveQuantity(item.quantity);

      if (!id) {
        return null;
      }

      return {
        id,
        quantity,
      };
    })
    .filter((item): item is NormalizedRequestedMenuItem => Boolean(item));

  if (normalizedItems.length === 0 && body.menuItemId) {
    normalizedItems.push({
      id: normalizeText(body.menuItemId),
      quantity: parsePositiveQuantity(body.menuItemQuantity),
    });
  }

  const groupedItems = new Map<string, number>();

  normalizedItems.forEach((item) => {
    groupedItems.set(item.id, (groupedItems.get(item.id) || 0) + item.quantity);
  });

  return Array.from(groupedItems.entries()).map(([id, quantity]) => ({
    id,
    quantity,
  }));
}

function buildMenuNote(menuItems: ReservationMenuItemResponse[]) {
  if (menuItems.length === 0) {
    return "";
  }

  const lines = menuItems.map((item) => {
    return `- ${item.name} × ${item.quantity} (${item.currency} ${item.price} each) = ${item.currency} ${item.totalPrice}`;
  });

  return `Selected menu items:\n${lines.join("\n")}`;
}

function buildCustomerNoteWithMenuItems(
  customerNote: string | null,
  menuItems: ReservationMenuItemResponse[]
) {
  const menuNote = buildMenuNote(menuItems);

  return [customerNote, menuNote].filter(Boolean).join("\n\n") || null;
}

function buildReservationResponse(
  reservation: {
    id: string;
    reservationCode: string;
    restaurantId: string;
    tableId: string | null;
    reservationDate: Date;
    startTime: string;
    endTime: string;
    slotMinutes: number;
    guests: number;
    amount: Prisma.Decimal;
    currency: string;
    status: RestaurantReservationStatus;
    paymentStatus: PaymentStatus;
    customerName: string | null;
    customerEmail: string | null;
    customerPhone: string | null;
    customerNote: string | null;
    createdAt: Date;
    restaurant: {
      id: string;
      name: string;
      slug: string;
      city: string | null;
      area: string | null;
    };
    table: {
      id: string;
      tableNumber: string;
      capacity: number;
      seatingArea: string | null;
    } | null;
  },
  menuItems: ReservationMenuItemResponse[]
) {
  return {
    id: reservation.id,
    reservationCode: reservation.reservationCode,
    restaurantId: reservation.restaurantId,
    tableId: reservation.tableId,
    reservationDate: reservation.reservationDate.toISOString().slice(0, 10),
    startTime: reservation.startTime,
    endTime: reservation.endTime,
    slotMinutes: reservation.slotMinutes,
    guests: reservation.guests,
    amount: reservation.amount.toString(),
    currency: reservation.currency,
    status: reservation.status,
    paymentStatus: reservation.paymentStatus,
    customerName: reservation.customerName,
    customerEmail: reservation.customerEmail,
    customerPhone: reservation.customerPhone,
    customerNote: reservation.customerNote,
    menuItems,
    createdAt: reservation.createdAt.toISOString(),
    restaurant: reservation.restaurant,
    table: reservation.table,
  };
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id: restaurantId } = await params;
    const user = await getCurrentUser();
    const body = (await request.json().catch(() => null)) as
      | ReservationRequestBody
      | null;

    if (!restaurantId) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant ID is required.",
        },
        { status: 400 }
      );
    }

    if (!body) {
      return NextResponse.json(
        {
          success: false,
          message: "Reservation details are required.",
        },
        { status: 400 }
      );
    }

    const tableId = normalizeText(body.tableId);
    const reservationDate = normalizeText(body.reservationDate || body.date);
    const startTime = normalizeText(body.startTime);
    const guestCount = parseGuestCount(body.guestCount ?? body.guests);

    const customerName = normalizeOptionalText(body.customerName);
    const customerEmail = normalizeOptionalText(body.customerEmail);
    const customerPhone = normalizeOptionalText(body.customerPhone);
    const customerNote = normalizeOptionalText(
      body.customerNote || body.specialRequest
    );

    if (!tableId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a table.",
        },
        { status: 400 }
      );
    }

    if (!reservationDate || !isValidDateString(reservationDate)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a valid reservation date.",
        },
        { status: 400 }
      );
    }

    if (!startTime) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a reservation time.",
        },
        { status: 400 }
      );
    }

    if (!guestCount) {
      return NextResponse.json(
        {
          success: false,
          message: "Guest count must be at least 1.",
        },
        { status: 400 }
      );
    }

    const databaseDate = toDatabaseDate(reservationDate);

    if (!databaseDate) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a valid reservation date.",
        },
        { status: 400 }
      );
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: {
        id: restaurantId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        currency: true,
        reservationAutoConfirm: true,
        allowGuestReservation: true,
        isTableReservationAvailable: true,
        vendor: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (!restaurant) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant was not found.",
        },
        { status: 404 }
      );
    }

    if (!restaurant.isTableReservationAvailable) {
      return NextResponse.json(
        {
          success: false,
          message: "Table reservation is currently disabled for this restaurant.",
        },
        { status: 400 }
      );
    }

    if (user && user.role !== "CUSTOMER") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Only customers can create restaurant reservations from this endpoint.",
        },
        { status: 403 }
      );
    }

    if (!user && !restaurant.allowGuestReservation) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to create a restaurant reservation.",
        },
        { status: 401 }
      );
    }

    if (!user) {
      if (!customerName) {
        return NextResponse.json(
          {
            success: false,
            message: "Customer name is required for guest reservations.",
          },
          { status: 400 }
        );
      }

      if (!customerPhone) {
        return NextResponse.json(
          {
            success: false,
            message: "Customer phone number is required for guest reservations.",
          },
          { status: 400 }
        );
      }

      if (!customerEmail || !isValidEmail(customerEmail)) {
        return NextResponse.json(
          {
            success: false,
            message: "A valid customer email is required for guest reservations.",
          },
          { status: 400 }
        );
      }
    }

    if (customerEmail && !isValidEmail(customerEmail)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter a valid customer email address.",
        },
        { status: 400 }
      );
    }

    const requestedMenuItems = normalizeRequestedMenuItems(body);
    let selectedMenuItems: ReservationMenuItemResponse[] = [];

    if (requestedMenuItems.length > 0) {
      const requestedMenuItemIds = requestedMenuItems.map((item) => item.id);

      const databaseMenuItems = await prisma.restaurantMenuItem.findMany({
        where: {
          id: {
            in: requestedMenuItemIds,
          },
          restaurantId,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          price: true,
          currency: true,
          image: true,
        },
      });

      if (databaseMenuItems.length !== requestedMenuItems.length) {
        return NextResponse.json(
          {
            success: false,
            message:
              "One or more selected menu items are unavailable. Please refresh the restaurant page and try again.",
          },
          { status: 400 }
        );
      }

      const databaseMenuItemMap = new Map(
        databaseMenuItems.map((menuItem) => [menuItem.id, menuItem])
      );

      selectedMenuItems = requestedMenuItems.map((requestedMenuItem) => {
        const databaseMenuItem = databaseMenuItemMap.get(requestedMenuItem.id)!;
        const price = parseMoneyNumber(databaseMenuItem.price.toString());
        const totalPrice = price * requestedMenuItem.quantity;

        return {
          id: databaseMenuItem.id,
          name: databaseMenuItem.name,
          price: formatMoney(price),
          currency: databaseMenuItem.currency || restaurant.currency,
          quantity: requestedMenuItem.quantity,
          totalPrice: formatMoney(totalPrice),
          image: databaseMenuItem.image,
        };
      });

      const selectedCurrencies = Array.from(
        new Set(selectedMenuItems.map((item) => item.currency))
      );

      if (selectedCurrencies.length > 1) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Selected menu items must use the same currency. Please update the menu configuration.",
          },
          { status: 400 }
        );
      }
    }

    const reservationAmount =
      selectedMenuItems.length > 0
        ? selectedMenuItems.reduce((total, item) => {
            return total + parseMoneyNumber(item.totalPrice);
          }, 0)
        : parseMoneyNumber(body.amount);

    const reservationCurrency =
      selectedMenuItems[0]?.currency ||
      normalizeText(body.currency) ||
      restaurant.currency;

    const finalCustomerNote = buildCustomerNoteWithMenuItems(
      customerNote,
      selectedMenuItems
    );

    const availability = await validateRestaurantTableSlotAvailability({
      restaurantId,
      tableId,
      date: reservationDate,
      startTime,
      guestCount,
    });

    if (!availability.success || !availability.slot || !availability.table) {
      return NextResponse.json(
        {
          success: false,
          message:
            availability.message ||
            "The selected reservation slot is no longer available.",
        },
        { status: 409 }
      );
    }

    const reservationStatus = restaurant.reservationAutoConfirm
      ? RestaurantReservationStatus.CONFIRMED
      : RestaurantReservationStatus.PENDING;

    const reservationCode = generateReservationCode();

    const reservation = await prisma.$transaction(async (tx) => {
      const createdReservation = await tx.restaurantReservation.create({
        data: {
          reservationCode,
          customerId: user?.id || null,
          restaurantId,
          tableId,
          reservationDate: databaseDate,
          startTime: availability.slot!.startTime,
          endTime: availability.slot!.endTime,
          slotMinutes: availability.slotMinutes,
          guests: guestCount,
          amount: new Prisma.Decimal(formatMoney(reservationAmount)),
          currency: reservationCurrency,
          status: reservationStatus,
          source: RestaurantReservationSource.CUSTOMER,
          paymentStatus: PaymentStatus.PENDING,
          customerName: customerName || user?.name || null,
          customerEmail: customerEmail || user?.email || null,
          customerPhone: customerPhone || null,
          customerNote: finalCustomerNote,
          confirmedAt:
            reservationStatus === RestaurantReservationStatus.CONFIRMED
              ? new Date()
              : null,
        },
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              slug: true,
              city: true,
              area: true,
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

      await tx.notification.create({
        data: {
          userId: restaurant.vendor.userId,
          title: "New Restaurant Reservation",
          message: `${createdReservation.customerName || "A customer"} reserved table ${
            createdReservation.table?.tableNumber || ""
          } for ${createdReservation.guests} guest(s).`,
          type: NotificationType.RESTAURANT_RESERVATION_CREATED,
          link: "/vendor/restaurant-reservations",
          metadata: {
            reservationId: createdReservation.id,
            reservationCode: createdReservation.reservationCode,
            restaurantId: createdReservation.restaurantId,
            amount: formatMoney(reservationAmount),
            currency: reservationCurrency,
            menuItems: selectedMenuItems,
          },
        },
      });

      if (user?.id) {
        await tx.notification.create({
          data: {
            userId: user.id,
            title: "Reservation Created",
            message: `Your reservation at ${createdReservation.restaurant.name} has been created successfully.`,
            type: NotificationType.RESTAURANT_RESERVATION_CREATED,
            link: "/customer/restaurant-reservations",
            metadata: {
              reservationId: createdReservation.id,
              reservationCode: createdReservation.reservationCode,
              restaurantId: createdReservation.restaurantId,
              amount: formatMoney(reservationAmount),
              currency: reservationCurrency,
              menuItems: selectedMenuItems,
            },
          },
        });
      }

      return createdReservation;
    });

    return NextResponse.json(
      {
        success: true,
        message:
          reservation.status === RestaurantReservationStatus.CONFIRMED
            ? "Your reservation has been confirmed successfully."
            : "Your reservation has been created successfully and is waiting for confirmation.",
        reservationId: reservation.id,
        reservationCode: reservation.reservationCode,
        reservation: buildReservationResponse(reservation, selectedMenuItems),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("RESTAURANT_RESERVATION_CREATE_ERROR", error);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected table and time slot have already been reserved. Please select another slot.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create restaurant reservation.",
      },
      { status: 500 }
    );
  }
}