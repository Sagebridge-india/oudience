import { NextResponse } from "next/server";
import { RestaurantStatus, VendorStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function toArray(value: unknown) {
  if (Array.isArray(value)) {
    return value.map(String).map((item) => item.trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function toStringOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  return trimmed || null;
}

function toNumberOrNull(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numberValue = Number(value);

  if (Number.isNaN(numberValue)) {
    return null;
  }

  return numberValue;
}

function toNumberOrDefault(value: unknown, fallback: number) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const numberValue = Number(value);

  if (Number.isNaN(numberValue)) {
    return fallback;
  }

  return numberValue;
}

function toBoolean(value: unknown) {
  return value === true || value === "true" || value === "on" || value === 1;
}

function getRestaurantStatus(
  requestedStatus: unknown,
  currentStatus: RestaurantStatus
) {
  const status = String(requestedStatus || currentStatus).toUpperCase();

  if (status === RestaurantStatus.PENDING_APPROVAL) {
    return RestaurantStatus.PENDING_APPROVAL;
  }

  if (status === RestaurantStatus.DRAFT) {
    return RestaurantStatus.DRAFT;
  }

  return currentStatus;
}

async function getVendorProfile() {
  const user = await getCurrentUser();

  if (!user) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Authentication is required.",
        },
        { status: 401 }
      ),
      vendor: null,
    };
  }

  if (user.role !== "VENDOR") {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Only vendors can access this resource.",
        },
        { status: 403 }
      ),
      vendor: null,
    };
  }

  const vendor = await prisma.vendorProfile.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (!vendor) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Vendor profile was not found.",
        },
        { status: 404 }
      ),
      vendor: null,
    };
  }

  if (vendor.status !== VendorStatus.APPROVED) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Your vendor account is not approved yet.",
        },
        { status: 403 }
      ),
      vendor: null,
    };
  }

  return {
    error: null,
    vendor,
  };
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const { error, vendor } = await getVendorProfile();

    if (error || !vendor) {
      return error;
    }

    const restaurant = await prisma.restaurant.findFirst({
      where: {
        id,
        vendorId: vendor.id,
      },
      include: {
        operatingHours: {
          orderBy: {
            dayOfWeek: "asc",
          },
        },
        specialHours: {
          orderBy: {
            date: "asc",
          },
        },
        tables: {
          orderBy: [
            {
              sortOrder: "asc",
            },
            {
              tableNumber: "asc",
            },
          ],
        },
        blockedSlots: {
          orderBy: {
            startTime: "desc",
          },
        },
        _count: {
          select: {
            tables: true,
            reservations: true,
            reviews: true,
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

    return NextResponse.json({
      success: true,
      restaurant: {
        ...restaurant,
        priceForTwo: restaurant.priceForTwo
          ? restaurant.priceForTwo.toString()
          : null,
        latitude: restaurant.latitude ? restaurant.latitude.toString() : null,
        longitude: restaurant.longitude ? restaurant.longitude.toString() : null,
      },
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_GET_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load the restaurant. Please try again.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const { error, vendor } = await getVendorProfile();

    if (error || !vendor) {
      return error;
    }

    const existingRestaurant = await prisma.restaurant.findFirst({
      where: {
        id,
        vendorId: vendor.id,
      },
    });

    if (!existingRestaurant) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant was not found.",
        },
        { status: 404 }
      );
    }

    const body = await request.json();
    const name = String(body.name || "").trim();

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant name is required.",
        },
        { status: 400 }
      );
    }

    const reservationMinGuests = toNumberOrDefault(
      body.reservationMinGuests,
      1
    );

    const reservationMaxGuests = toNumberOrNull(body.reservationMaxGuests);

    if (reservationMinGuests < 1) {
      return NextResponse.json(
        {
          success: false,
          message: "Minimum guest count must be at least 1.",
        },
        { status: 400 }
      );
    }

    if (
      reservationMaxGuests !== null &&
      reservationMaxGuests < reservationMinGuests
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Maximum guest count cannot be lower than the minimum guest count.",
        },
        { status: 400 }
      );
    }

    const status = getRestaurantStatus(body.status, existingRestaurant.status);

    const restaurant = await prisma.restaurant.update({
      where: {
        id: existingRestaurant.id,
      },
      data: {
        categoryId: toStringOrNull(body.categoryId),

        name,
        description: toStringOrNull(body.description),
        shortDescription: toStringOrNull(body.shortDescription),

        phone: toStringOrNull(body.phone),
        email: toStringOrNull(body.email),
        website: toStringOrNull(body.website),

        logo: toStringOrNull(body.logo),
        coverImage: toStringOrNull(body.coverImage),
        images: toArray(body.images),

        cuisineTypes: toArray(body.cuisineTypes),

        priceForTwo: toNumberOrNull(body.priceForTwo),
        currency: toStringOrNull(body.currency) || "AED",

        address: toStringOrNull(body.address),
        addressLine1: toStringOrNull(body.addressLine1),
        addressLine2: toStringOrNull(body.addressLine2),
        country: toStringOrNull(body.country),
        state: toStringOrNull(body.state),
        city: toStringOrNull(body.city),
        area: toStringOrNull(body.area),
        zipCode: toStringOrNull(body.zipCode),

        latitude: toNumberOrNull(body.latitude),
        longitude: toNumberOrNull(body.longitude),

        isTableReservationAvailable: toBoolean(
          body.isTableReservationAvailable
        ),
        reservationSlotMinutes: toNumberOrDefault(
          body.reservationSlotMinutes,
          60
        ),
        reservationBufferMinutes: toNumberOrDefault(
          body.reservationBufferMinutes,
          0
        ),
        reservationAdvanceDays: toNumberOrDefault(
          body.reservationAdvanceDays,
          30
        ),
        reservationNoticeMinutes: toNumberOrDefault(
          body.reservationNoticeMinutes,
          60
        ),
        reservationMinGuests,
        reservationMaxGuests,
        reservationAutoConfirm: toBoolean(body.reservationAutoConfirm),
        allowSameDayReservation: toBoolean(body.allowSameDayReservation),
        allowGuestReservation: toBoolean(body.allowGuestReservation),
        reservationTerms: toStringOrNull(body.reservationTerms),
        reservationCancellationNote: toStringOrNull(
          body.reservationCancellationNote
        ),

        status,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Restaurant updated successfully.",
      restaurant,
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_UPDATE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to update the restaurant. Please try again.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const { error, vendor } = await getVendorProfile();

    if (error || !vendor) {
      return error;
    }

    const existingRestaurant = await prisma.restaurant.findFirst({
      where: {
        id,
        vendorId: vendor.id,
      },
      select: {
        id: true,
      },
    });

    if (!existingRestaurant) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant was not found.",
        },
        { status: 404 }
      );
    }

    await prisma.restaurant.delete({
      where: {
        id: existingRestaurant.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Restaurant deleted successfully.",
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_DELETE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to delete the restaurant. Please try again.",
      },
      { status: 500 }
    );
  }
}