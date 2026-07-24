import { NextResponse } from "next/server";
import { RestaurantStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

function isValidRestaurantStatus(status: string): status is RestaurantStatus {
  return Object.values(RestaurantStatus).includes(status as RestaurantStatus);
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication is required.",
        },
        { status: 401 }
      );
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          message: "Only an administrator can access restaurants.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const restaurants = await prisma.restaurant.findMany({
      where:
        status && isValidRestaurantStatus(status)
          ? {
              status,
            }
          : undefined,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        vendor: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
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

    return NextResponse.json({
      success: true,
      restaurants: restaurants.map((restaurant) => ({
        id: restaurant.id,
        name: restaurant.name,
        slug: restaurant.slug,
        description: restaurant.description,
        shortDescription: restaurant.shortDescription,
        phone: restaurant.phone,
        email: restaurant.email,
        website: restaurant.website,
        logo: restaurant.logo,
        coverImage: restaurant.coverImage,
        images: restaurant.images,
        cuisineTypes: restaurant.cuisineTypes,
        priceForTwo: restaurant.priceForTwo
          ? restaurant.priceForTwo.toString()
          : null,
        currency: restaurant.currency,

        address: restaurant.address,
        addressLine1: restaurant.addressLine1,
        addressLine2: restaurant.addressLine2,
        country: restaurant.country,
        state: restaurant.state,
        city: restaurant.city,
        area: restaurant.area,
        zipCode: restaurant.zipCode,
        latitude: restaurant.latitude ? restaurant.latitude.toString() : null,
        longitude: restaurant.longitude ? restaurant.longitude.toString() : null,

        status: restaurant.status,
        isTableReservationAvailable:
          restaurant.isTableReservationAvailable,
        reservationSlotMinutes: restaurant.reservationSlotMinutes,
        reservationBufferMinutes: restaurant.reservationBufferMinutes,
        reservationAdvanceDays: restaurant.reservationAdvanceDays,
        reservationNoticeMinutes: restaurant.reservationNoticeMinutes,
        reservationMinGuests: restaurant.reservationMinGuests,
        reservationMaxGuests: restaurant.reservationMaxGuests,
        reservationAutoConfirm: restaurant.reservationAutoConfirm,
        allowSameDayReservation: restaurant.allowSameDayReservation,
        allowGuestReservation: restaurant.allowGuestReservation,
        reservationTerms: restaurant.reservationTerms,
        reservationCancellationNote: restaurant.reservationCancellationNote,

        rejectedReason: restaurant.rejectedReason,
        createdAt: restaurant.createdAt.toISOString(),
        updatedAt: restaurant.updatedAt.toISOString(),
        approvedAt: restaurant.approvedAt
          ? restaurant.approvedAt.toISOString()
          : null,

        vendor: {
          id: restaurant.vendor.id,
          businessName: restaurant.vendor.businessName,
          slug: restaurant.vendor.slug,
          status: restaurant.vendor.status,
          user: {
            id: restaurant.vendor.user.id,
            name: restaurant.vendor.user.name,
            email: restaurant.vendor.user.email,
            phone: restaurant.vendor.user.phone,
          },
        },

        category: restaurant.category
          ? {
              id: restaurant.category.id,
              name: restaurant.category.name,
              slug: restaurant.category.slug,
            }
          : null,

        _count: {
          tables: restaurant._count.tables,
          reservations: restaurant._count.reservations,
          reviews: restaurant._count.reviews,
        },
      })),
    });
  } catch (error) {
    console.error("ADMIN_RESTAURANTS_GET_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load restaurants. Please try again.",
      },
      { status: 500 }
    );
  }
}