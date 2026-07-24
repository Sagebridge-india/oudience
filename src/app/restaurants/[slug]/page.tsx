import { notFound } from "next/navigation";
import RestaurantDetailClient from "@/components/restaurants/RestaurantDetailClient";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export default async function RestaurantDetailPage({ params }: PageProps) {
  const { slug } = await params;

  const restaurant = await prisma.restaurant.findFirst({
    where: {
      slug,
      status: "ACTIVE",
    },
    include: {
      vendor: {
        select: {
          id: true,
          businessName: true,
          status: true,
        },
      },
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
        where: {
          isReservable: true,
        },
        orderBy: [
          {
            sortOrder: "asc",
          },
          {
            tableNumber: "asc",
          },
        ],
      },
      menuItems: {
        where: {
          isActive: true,
        },
        orderBy: [
          {
            sortOrder: "asc",
          },
          {
            createdAt: "desc",
          },
        ],
      },
      _count: {
        select: {
          tables: true,
          menuItems: true,
          reservations: true,
          reviews: true,
        },
      },
    },
  });

  if (!restaurant) {
    notFound();
  }

  return (
    <RestaurantDetailClient
      restaurant={{
        id: restaurant.id,
        name: restaurant.name,
        slug: restaurant.slug,
        description: restaurant.description,
        shortDescription: restaurant.shortDescription,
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
        city: restaurant.city,
        area: restaurant.area,
        state: restaurant.state,
        country: restaurant.country,
        zipCode: restaurant.zipCode,
        latitude: restaurant.latitude ? restaurant.latitude.toString() : null,
        longitude: restaurant.longitude ? restaurant.longitude.toString() : null,
        phone: restaurant.phone,
        email: restaurant.email,
        website: restaurant.website,
        isTableReservationAvailable: restaurant.isTableReservationAvailable,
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
        vendor: restaurant.vendor
          ? {
              id: restaurant.vendor.id,
              businessName: restaurant.vendor.businessName,
              status: restaurant.vendor.status,
            }
          : null,
        operatingHours: restaurant.operatingHours.map((hour) => ({
          id: hour.id,
          dayOfWeek: hour.dayOfWeek,
          isClosed: hour.isClosed,
          openTime: hour.openTime,
          closeTime: hour.closeTime,
        })),
        specialHours: restaurant.specialHours.map((hour) => ({
          id: hour.id,
          date: hour.date.toISOString(),
          isClosed: hour.isClosed,
          openTime: hour.openTime,
          closeTime: hour.closeTime,
          note: hour.reason,
        })),
        tables: restaurant.tables.map((table) => ({
          id: table.id,
          tableNumber: table.tableNumber,
          name: null,
          capacity: table.capacity,
          minGuests: 1,
          maxGuests: table.capacity,
          location: table.seatingArea,
          isActive: String(table.status) === "ACTIVE",
          isReservable: table.isReservable,
          sortOrder: table.sortOrder,
        })),
        menuItems: restaurant.menuItems.map((menuItem) => ({
          id: menuItem.id,
          restaurantId: menuItem.restaurantId,
          name: menuItem.name,
          slug: menuItem.slug,
          description: menuItem.description,
          price: menuItem.price.toString(),
          currency: menuItem.currency,
          image: menuItem.image,
          isActive: menuItem.isActive,
          sortOrder: menuItem.sortOrder,
        })),
        _count: {
          tables: restaurant._count.tables,
          menuItems: restaurant._count.menuItems,
          reservations: restaurant._count.reservations,
          reviews: restaurant._count.reviews,
        },
      }}
    />
  );
}