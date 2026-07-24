import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type CreateRestaurantRequestBody = {
  name?: string;
  shortDescription?: string;
  description?: string;
  cuisineTypes?: string[] | string;
  priceForTwo?: string;
  currency?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  addressLine1?: string;
  addressLine2?: string;
  area?: string;
  city?: string;
  state?: string;
  country?: string;
  zipCode?: string;
  latitude?: string;
  longitude?: string;
  coverImage?: string;
  logo?: string;
  images?: string[] | string;
  isTableReservationAvailable?: boolean;
  reservationSlotMinutes?: string;
  reservationBufferMinutes?: string;
  reservationAdvanceDays?: string;
  reservationNoticeMinutes?: string;
  reservationMinGuests?: string;
  reservationMaxGuests?: string;
  reservationAutoConfirm?: boolean;
  allowSameDayReservation?: boolean;
  allowGuestReservation?: boolean;
  reservationTerms?: string;
  reservationCancellationNote?: string;
};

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

function normalizeStringArray(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeText(item))
      .filter((item) => item.length > 0);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => normalizeText(item))
      .filter((item) => item.length > 0);
  }

  return [];
}

function normalizePositiveInteger(value: unknown, fallback: number) {
  const normalizedValue = Number(value);

  if (!Number.isInteger(normalizedValue) || normalizedValue < 0) {
    return fallback;
  }

  return normalizedValue;
}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function createUniqueRestaurantSlug(name: string) {
  const baseSlug = createSlug(name) || `restaurant-${Date.now()}`;
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const existingRestaurant = await prisma.restaurant.findUnique({
      where: {
        slug,
      },
      select: {
        id: true,
      },
    });

    if (!existingRestaurant) {
      return slug;
    }

    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
}

function validateOptionalNonNegativeDecimal(value: unknown, fieldName: string) {
  const normalizedValue = normalizeOptionalText(value);

  if (!normalizedValue) {
    return {
      success: true,
      message: "",
      decimal: null as Prisma.Decimal | null,
    };
  }

  const numericValue = Number(normalizedValue);

  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return {
      success: false,
      message: `${fieldName} must be a valid non-negative number.`,
      decimal: null,
    };
  }

  return {
    success: true,
    message: "",
    decimal: new Prisma.Decimal(normalizedValue),
  };
}

function validateOptionalLatitude(value: unknown) {
  const normalizedValue = normalizeOptionalText(value);

  if (!normalizedValue) {
    return {
      success: true,
      message: "",
      decimal: null as Prisma.Decimal | null,
    };
  }

  const numericValue = Number(normalizedValue);

  if (!Number.isFinite(numericValue) || numericValue < -90 || numericValue > 90) {
    return {
      success: false,
      message: "Latitude must be a valid number between -90 and 90.",
      decimal: null,
    };
  }

  return {
    success: true,
    message: "",
    decimal: new Prisma.Decimal(normalizedValue),
  };
}

function validateOptionalLongitude(value: unknown) {
  const normalizedValue = normalizeOptionalText(value);

  if (!normalizedValue) {
    return {
      success: true,
      message: "",
      decimal: null as Prisma.Decimal | null,
    };
  }

  const numericValue = Number(normalizedValue);

  if (
    !Number.isFinite(numericValue) ||
    numericValue < -180 ||
    numericValue > 180
  ) {
    return {
      success: false,
      message: "Longitude must be a valid number between -180 and 180.",
      decimal: null,
    };
  }

  return {
    success: true,
    message: "",
    decimal: new Prisma.Decimal(normalizedValue),
  };
}

function buildRestaurantAddress(body: CreateRestaurantRequestBody, city: string) {
  const providedAddress = normalizeOptionalText(body.address);

  if (providedAddress) {
    return providedAddress;
  }

  return [
    normalizeOptionalText(body.addressLine1),
    normalizeOptionalText(body.addressLine2),
    normalizeOptionalText(body.area),
    city,
    normalizeOptionalText(body.state),
    normalizeOptionalText(body.country),
    normalizeOptionalText(body.zipCode),
  ]
    .filter(Boolean)
    .join(", ");
}

function buildRestaurantImages(body: CreateRestaurantRequestBody) {
  const coverImage = normalizeOptionalText(body.coverImage);
  const galleryImages = normalizeStringArray(body.images);

  const images = [...galleryImages];

  if (coverImage && !images.includes(coverImage)) {
    images.unshift(coverImage);
  }

  return Array.from(new Set(images));
}

function formatRestaurant(restaurant: {
  id: string;
  name: string;
  slug: string;
  status: string;
}) {
  return {
    id: restaurant.id,
    name: restaurant.name,
    slug: restaurant.slug,
    status: restaurant.status,
  };
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please sign in to continue.",
          restaurant: null,
        },
        { status: 401 }
      );
    }

    if (user.role !== "VENDOR") {
      return NextResponse.json(
        {
          success: false,
          message: "Only vendors can create restaurants.",
          restaurant: null,
        },
        { status: 403 }
      );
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
      return NextResponse.json(
        {
          success: false,
          message: "Vendor profile was not found.",
          restaurant: null,
        },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => null)) as
      | CreateRestaurantRequestBody
      | null;

    if (!body) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant details are required.",
          restaurant: null,
        },
        { status: 400 }
      );
    }

    const name = normalizeText(body.name);
    const city = normalizeText(body.city);
    const phone = normalizeText(body.phone);

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant name is required.",
          restaurant: null,
        },
        { status: 400 }
      );
    }

    if (!city) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant city is required.",
          restaurant: null,
        },
        { status: 400 }
      );
    }

    if (!phone) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant phone number is required.",
          restaurant: null,
        },
        { status: 400 }
      );
    }

    const priceForTwoResult = validateOptionalNonNegativeDecimal(
      body.priceForTwo,
      "Price for two"
    );

    if (!priceForTwoResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: priceForTwoResult.message,
          restaurant: null,
        },
        { status: 400 }
      );
    }

    const latitudeResult = validateOptionalLatitude(body.latitude);

    if (!latitudeResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: latitudeResult.message,
          restaurant: null,
        },
        { status: 400 }
      );
    }

    const longitudeResult = validateOptionalLongitude(body.longitude);

    if (!longitudeResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: longitudeResult.message,
          restaurant: null,
        },
        { status: 400 }
      );
    }

    if (
      (latitudeResult.decimal && !longitudeResult.decimal) ||
      (!latitudeResult.decimal && longitudeResult.decimal)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Latitude and longitude must be provided together.",
          restaurant: null,
        },
        { status: 400 }
      );
    }

    const slug = await createUniqueRestaurantSlug(name);
    const cuisineTypes = normalizeStringArray(body.cuisineTypes);
    const restaurantImages = buildRestaurantImages(body);

    const restaurant = await prisma.restaurant.create({
      data: {
        vendorId: vendor.id,
        name,
        slug,
        shortDescription: normalizeOptionalText(body.shortDescription),
        description: normalizeOptionalText(body.description),
        cuisineTypes,
        priceForTwo: priceForTwoResult.decimal,
        currency: normalizeText(body.currency) || "INR",
        phone,
        email: normalizeOptionalText(body.email),
        website: normalizeOptionalText(body.website),
        address: buildRestaurantAddress(body, city),
        addressLine1: normalizeOptionalText(body.addressLine1),
        addressLine2: normalizeOptionalText(body.addressLine2),
        area: normalizeOptionalText(body.area),
        city,
        state: normalizeOptionalText(body.state),
        country: normalizeOptionalText(body.country) || "India",
        zipCode: normalizeOptionalText(body.zipCode),
        latitude: latitudeResult.decimal,
        longitude: longitudeResult.decimal,
        coverImage: normalizeOptionalText(body.coverImage),
        logo: normalizeOptionalText(body.logo),
        images: restaurantImages,
        status: "PENDING_APPROVAL",
        isTableReservationAvailable:
          body.isTableReservationAvailable !== false,
        reservationSlotMinutes: Math.max(
          15,
          normalizePositiveInteger(body.reservationSlotMinutes, 60)
        ),
        reservationBufferMinutes: normalizePositiveInteger(
          body.reservationBufferMinutes,
          15
        ),
        reservationAdvanceDays: Math.max(
          1,
          normalizePositiveInteger(body.reservationAdvanceDays, 30)
        ),
        reservationNoticeMinutes: normalizePositiveInteger(
          body.reservationNoticeMinutes,
          120
        ),
        reservationMinGuests: Math.max(
          1,
          normalizePositiveInteger(body.reservationMinGuests, 1)
        ),
        reservationMaxGuests: Math.max(
          1,
          normalizePositiveInteger(body.reservationMaxGuests, 20)
        ),
        reservationAutoConfirm: body.reservationAutoConfirm === true,
        allowSameDayReservation: body.allowSameDayReservation !== false,
        allowGuestReservation: body.allowGuestReservation !== false,
        reservationTerms: normalizeOptionalText(body.reservationTerms),
        reservationCancellationNote: normalizeOptionalText(
          body.reservationCancellationNote
        ),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Restaurant created successfully. Please add operating hours and tables.",
        restaurant: formatRestaurant(restaurant),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("VENDOR_RESTAURANT_CREATE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create restaurant.",
        restaurant: null,
      },
      { status: 500 }
    );
  }
}