import { NextResponse } from "next/server";
import { calculateRestaurantAvailableSlots } from "@/lib/restaurant-slots";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type AvailableSlot = {
  time?: string;
  label?: string;
  startTime: string;
  endTime: string;
  availableTables: unknown[];
};

function parseGuestCount(value: unknown) {
  const guestCount = Number(value);

  if (!Number.isInteger(guestCount) || guestCount < 1) {
    return null;
  }

  return guestCount;
}

function normalizeTime(value: unknown) {
  return String(value || "").trim();
}

function filterSlotsBySelectedTime(
  result: {
    success?: boolean;
    message?: string;
    slots?: AvailableSlot[];
    [key: string]: unknown;
  },
  startTime: string,
  endTime: string
) {
  if (!startTime) {
    return result;
  }

  const slots = Array.isArray(result.slots) ? result.slots : [];

  const filteredSlots = slots.filter((slot) => {
    const slotStartTime = normalizeTime(slot.startTime);
    const slotEndTime = normalizeTime(slot.endTime);

    if (endTime) {
      return slotStartTime === startTime && slotEndTime === endTime;
    }

    return slotStartTime === startTime;
  });

  if (filteredSlots.length === 0) {
    return {
      ...result,
      success: true,
      message: "No table is available for the selected time.",
      slots: [],
    };
  }

  return {
    ...result,
    success: true,
    message: "Available tables loaded successfully.",
    slots: filteredSlots,
  };
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);

    const date = normalizeTime(searchParams.get("date"));
    const guestCount = parseGuestCount(searchParams.get("guestCount"));
    const tableId = searchParams.get("tableId");
    const startTime = normalizeTime(searchParams.get("startTime"));
    const endTime = normalizeTime(searchParams.get("endTime"));

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant ID is required.",
          slots: [],
        },
        { status: 400 }
      );
    }

    if (!date) {
      return NextResponse.json(
        {
          success: false,
          message: "Reservation date is required.",
          slots: [],
        },
        { status: 400 }
      );
    }

    if (!guestCount) {
      return NextResponse.json(
        {
          success: false,
          message: "Guest count must be at least 1.",
          slots: [],
        },
        { status: 400 }
      );
    }

    const result = await calculateRestaurantAvailableSlots({
      restaurantId: id,
      date,
      guestCount,
      tableId,
    });

    return NextResponse.json(
      filterSlotsBySelectedTime(result, startTime, endTime)
    );
  } catch (error) {
    console.error("AVAILABLE_RESTAURANT_SLOTS_GET_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load available reservation slots.",
        slots: [],
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);

    const date = normalizeTime(body?.date);
    const guestCount = parseGuestCount(body?.guestCount);
    const tableId = body?.tableId || null;
    const startTime = normalizeTime(body?.startTime);
    const endTime = normalizeTime(body?.endTime);

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant ID is required.",
          slots: [],
        },
        { status: 400 }
      );
    }

    if (!date) {
      return NextResponse.json(
        {
          success: false,
          message: "Reservation date is required.",
          slots: [],
        },
        { status: 400 }
      );
    }

    if (!guestCount) {
      return NextResponse.json(
        {
          success: false,
          message: "Guest count must be at least 1.",
          slots: [],
        },
        { status: 400 }
      );
    }

    const result = await calculateRestaurantAvailableSlots({
      restaurantId: id,
      date,
      guestCount,
      tableId,
    });

    return NextResponse.json(
      filterSlotsBySelectedTime(result, startTime, endTime)
    );
  } catch (error) {
    console.error("AVAILABLE_RESTAURANT_SLOTS_POST_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load available reservation slots.",
        slots: [],
      },
      { status: 500 }
    );
  }
}