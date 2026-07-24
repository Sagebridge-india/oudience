import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createManyNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";

type CancelBookingBody = {
  bookingId?: string;
  cancelReason?: string;
};

const slotFreeStatuses = ["CANCELLED", "REJECTED"];

function isSlotFreeStatus(status: string) {
  return slotFreeStatuses.includes(status);
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please login first.",
        },
        { status: 401 }
      );
    }

    if (user.role !== "CUSTOMER") {
      return NextResponse.json(
        {
          success: false,
          message: "Only customers can cancel bookings.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as CancelBookingBody;

    const bookingId = body.bookingId?.trim();
    const cancelReason =
      body.cancelReason?.trim() || "Cancelled by customer.";

    if (!bookingId) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking ID required hai.",
        },
        { status: 400 }
      );
    }

    const existingBooking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        customerId: user.id,
      },
      include: {
        slot: true,
      },
    });

    if (!existingBooking) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking nahi mili ya ye booking aapki nahi hai.",
        },
        { status: 404 }
      );
    }

    if (existingBooking.status === "CANCELLED") {
      return NextResponse.json(
        {
          success: false,
          message: "Ye booking already cancelled hai.",
        },
        { status: 400 }
      );
    }

    if (existingBooking.status === "REJECTED") {
      return NextResponse.json(
        {
          success: false,
          message: "Rejected booking cancel nahi kar sakte.",
        },
        { status: 400 }
      );
    }

    if (existingBooking.status === "COMPLETED") {
      return NextResponse.json(
        {
          success: false,
          message: "Completed booking cancel nahi kar sakte.",
        },
        { status: 400 }
      );
    }

    const shouldDecreaseSlotCount = !isSlotFreeStatus(existingBooking.status);

    const cancelledBooking = await prisma.$transaction(async (tx) => {
      if (shouldDecreaseSlotCount) {
        await tx.appointmentSlot.updateMany({
          where: {
            id: existingBooking.slotId,
            bookedCount: {
              gt: 0,
            },
          },
          data: {
            bookedCount: {
              decrement: 1,
            },
          },
        });
      }

      return tx.booking.update({
        where: {
          id: existingBooking.id,
        },
        data: {
          status: "CANCELLED",
          cancelReason,
          vendorNote: existingBooking.vendorNote,
        },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          vendor: {
            select: {
              id: true,
              userId: true,
              businessName: true,
              slug: true,
            },
          },
          service: {
            select: {
              id: true,
              title: true,
              slug: true,
              images: true,
            },
          },
          slot: true,
        },
      });
    });

    const admins = await prisma.user.findMany({
      where: {
        role: "ADMIN",
      },
      select: {
        id: true,
      },
    });

    await createManyNotifications([
      {
        userId: cancelledBooking.vendor.userId,
        title: "Booking Cancelled",
        message: `${cancelledBooking.customer.name} ne ${cancelledBooking.service.title} ki booking cancel kar di hai.`,
        type: "BOOKING_CANCELLED",
        link: "/vendor",
        metadata: {
          bookingId: cancelledBooking.id,
          customerId: cancelledBooking.customerId,
          customerName: cancelledBooking.customer.name,
          vendorId: cancelledBooking.vendorId,
          vendorName: cancelledBooking.vendor.businessName,
          serviceId: cancelledBooking.serviceId,
          serviceTitle: cancelledBooking.service.title,
          bookingDate: cancelledBooking.bookingDate.toISOString(),
          startTime: cancelledBooking.startTime,
          endTime: cancelledBooking.endTime,
          amount: Number(cancelledBooking.amount),
          currency: cancelledBooking.currency,
          cancelReason,
        },
      },
      ...admins.map((admin) => ({
        userId: admin.id,
        title: "Customer Cancelled Booking",
        message: `${cancelledBooking.customer.name} ne ${cancelledBooking.vendor.businessName} ki service ${cancelledBooking.service.title} booking cancel ki hai.`,
        type: "BOOKING_CANCELLED" as const,
        link: "/admin",
        metadata: {
          bookingId: cancelledBooking.id,
          customerId: cancelledBooking.customerId,
          customerName: cancelledBooking.customer.name,
          vendorId: cancelledBooking.vendorId,
          vendorName: cancelledBooking.vendor.businessName,
          serviceId: cancelledBooking.serviceId,
          serviceTitle: cancelledBooking.service.title,
          bookingDate: cancelledBooking.bookingDate.toISOString(),
          startTime: cancelledBooking.startTime,
          endTime: cancelledBooking.endTime,
          amount: Number(cancelledBooking.amount),
          currency: cancelledBooking.currency,
          cancelReason,
        },
      })),
    ]);

    return NextResponse.json({
      success: true,
      message: "Booking cancelled successfully.",
      booking: {
        id: cancelledBooking.id,
        status: cancelledBooking.status,
        cancelReason: cancelledBooking.cancelReason,
      },
    });
  } catch (error) {
    console.error("CUSTOMER_CANCEL_BOOKING_ERROR", error);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking record nahi mila.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Booking cancel nahi ho paayi.",
      },
      { status: 500 }
    );
  }
}