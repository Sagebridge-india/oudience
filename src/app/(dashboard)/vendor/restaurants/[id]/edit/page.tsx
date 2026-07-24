import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import RestaurantForm from "@/components/vendor/restaurants/RestaurantForm";

export default async function EditRestaurantPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "VENDOR") {
    redirect("/");
  }

  const { id } = await params;

  const vendor = await prisma.vendorProfile.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (!vendor) {
    redirect("/vendor/dashboard");
  }

  const restaurant = await prisma.restaurant.findFirst({
    where: {
      id,
      vendorId: vendor.id,
    },
  });

  if (!restaurant) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/vendor/restaurants"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-black"
        >
          <ChevronLeft size={17} />
          Back to restaurants
        </Link>

        <h1 className="text-2xl font-bold text-gray-950">Edit Restaurant</h1>

        <p className="mt-1 text-sm text-gray-500">
          Update the restaurant profile, location details, and table reservation
          settings.
        </p>
      </div>

      <RestaurantForm
        mode="edit"
        initialData={{
          id: restaurant.id,
          name: restaurant.name,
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
            : "",
          currency: restaurant.currency,
          address: restaurant.address,
          addressLine1: restaurant.addressLine1,
          addressLine2: restaurant.addressLine2,
          country: restaurant.country,
          state: restaurant.state,
          city: restaurant.city,
          area: restaurant.area,
          zipCode: restaurant.zipCode,
          latitude: restaurant.latitude ? restaurant.latitude.toString() : "",
          longitude: restaurant.longitude ? restaurant.longitude.toString() : "",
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
          status: restaurant.status,
        }}
      />
    </div>
  );
}