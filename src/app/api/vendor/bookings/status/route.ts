import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createNotification,
  getBookingStatusNotificationType,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

type UpdateBookingStatusBody = {
  bookingId?: string;
  status?: string;
  vendorNote?: string;
};

const allowedBookingStatuses = [
  "PENDING",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED",
  "COMPLETED",
];

const nonActiveStatuses = ["REJECTED", "CANCELLED"];

function isNonActiveBookingStatus(status: string) {
  return nonActiveStatuses.includes(status);
}

function getStatusTitle(status: string) {
  if (status === "CONFIRMED") {
    return "Booking Confirmed";
  }

  if (status === "REJECTED") {
    return "Booking Rejected";
  }

  if (status === "CANCELLED") {
    return "Booking Cancelled";
  }

  if (status === "COMPLETED") {
    return "Booking Completed";
  }

  return "Booking Status Updated";
}

function getStatusMessage({
  status,
  vendorName,
  serviceTitle,
}: {
  status: string;
  vendorName: string;
  serviceTitle: string;
}) {
  if (status === "CONFIRMED") {
    return `${vendorName} ne aapki ${serviceTitle} booking confirm kar di hai.`;
  }

  if (status === "REJECTED") {
    return `${vendorName} ne aapki ${serviceTitle} booking reject kar di hai.`;
  }

  if (status === "CANCELLED") {
    return `${vendorName} ne aapki ${serviceTitle} booking cancel kar di hai.`;
  }

  if (status === "COMPLETED") {
    return `${vendorName} ne aapki ${serviceTitle} booking completed mark kar di hai.`;
  }

  return `${vendorName} ne aapki ${serviceTitle} booking ka status update kiya hai.`;
}

function formatBooking(booking: any) {
  return {
    id: booking.id,
    customerId: booking.customerId,
    customerName: booking.customer?.name || "",
    customerEmail: booking.customer?.email || "",
    vendorId: booking.vendorId,
    vendorName: booking.vendor?.businessName || "",
    serviceId: booking.serviceId,
    serviceTitle: booking.service?.title || "",
    serviceSlug: booking.service?.slug || "",
    slotId: booking.slotId,
    bookingDate: booking.bookingDate,
    startTime: booking.startTime,
    endTime: booking.endTime,
    durationMinutes: booking.durationMinutes,
    amount: Number(booking.amount),
    currency: booking.currency,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    customerNote: booking.customerNote,
    vendorNote: booking.vendorNote,
    cancelReason: booking.cancelReason,
    createdAt: booking.createdAt,
  };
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

    if (user.role !== "VENDOR") {
      return NextResponse.json(
        {
          success: false,
          message: "Only vendors can update booking status.",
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
          message: "Vendor profile nahi mila.",
        },
        { status: 404 }
      );
    }

    if (vendor.status !== "APPROVED") {
      return NextResponse.json(
        {
          success: false,
          message: "Only approved vendors can update booking status.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as UpdateBookingStatusBody;

    const bookingId = body.bookingId?.trim();
    const nextStatus = body.status?.trim().toUpperCase();
    const vendorNote = body.vendorNote?.trim() || null;

    if (!bookingId) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking ID required hai.",
        },
        { status: 400 }
      );
    }

    if (!nextStatus || !allowedBookingStatuses.includes(nextStatus)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid booking status.",
        },
        { status: 400 }
      );
    }

    const existingBooking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        vendorId: vendor.id,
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

    const previousStatus = existingBooking.status;

    const wasSlotOccupied = !isNonActiveBookingStatus(previousStatus);
    const willSlotBeOccupied = !isNonActiveBookingStatus(nextStatus);

    const updatedBooking = await prisma.$transaction(async (tx) => {
      if (wasSlotOccupied && !willSlotBeOccupied) {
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

      if (!wasSlotOccupied && willSlotBeOccupied) {
        const updatedSlot = await tx.appointmentSlot.updateMany({
          where: {
            id: existingBooking.slotId,
            bookedCount: {
              lt: existingBooking.slot.capacity,
            },
          },
          data: {
            bookedCount: {
              increment: 1,
            },
          },
        });

        if (updatedSlot.count === 0) {
          throw new Error("SLOT_FULL");
        }
      }

      return tx.booking.update({
        where: {
          id: existingBooking.id,
        },
        data: {
          status: nextStatus as any,
          vendorNote,
          cancelReason:
            nextStatus === "REJECTED" || nextStatus === "CANCELLED"
              ? vendorNote
              : existingBooking.cancelReason,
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

    await createNotification({
      userId: updatedBooking.customerId,
      title: getStatusTitle(updatedBooking.status),
      message: getStatusMessage({
        status: updatedBooking.status,
        vendorName: updatedBooking.vendor.businessName,
        serviceTitle: updatedBooking.service.title,
      }),
      type: getBookingStatusNotificationType(updatedBooking.status),
      link: "/customer",
      metadata: {
        bookingId: updatedBooking.id,
        previousStatus,
        currentStatus: updatedBooking.status,
        customerId: updatedBooking.customerId,
        customerName: updatedBooking.customer.name,
        vendorId: updatedBooking.vendorId,
        vendorName: updatedBooking.vendor.businessName,
        serviceId: updatedBooking.serviceId,
        serviceTitle: updatedBooking.service.title,
        bookingDate: updatedBooking.bookingDate.toISOString(),
        startTime: updatedBooking.startTime,
        endTime: updatedBooking.endTime,
        amount: Number(updatedBooking.amount),
        currency: updatedBooking.currency,
        vendorNote,
        cancelReason: updatedBooking.cancelReason,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Booking status updated successfully.",
      booking: formatBooking(updatedBooking),
    });
  } catch (error) {
    console.error("UPDATE_VENDOR_BOOKING_STATUS_ERROR", error);

    if (error instanceof Error && error.message === "SLOT_FULL") {
      return NextResponse.json(
        {
          success: false,
          message: "Slot fully booked hai. Status update nahi ho sakta.",
        },
        { status: 400 }
      );
    }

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
        message: "Booking status update nahi ho paaya.",
      },
      { status: 500 }
    );
  }
}