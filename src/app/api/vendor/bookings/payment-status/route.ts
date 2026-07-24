import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createNotification,
  getPaymentStatusNotificationType,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

type UpdatePaymentStatusBody = {
  bookingId?: string;
  paymentStatus?: string;
};

const allowedPaymentStatuses = ["PENDING", "PAID", "FAILED", "REFUNDED"];

function getPaymentStatusTitle(paymentStatus: string) {
  if (paymentStatus === "PAID") {
    return "Payment Marked As Paid";
  }

  if (paymentStatus === "FAILED") {
    return "Payment Failed";
  }

  if (paymentStatus === "REFUNDED") {
    return "Payment Refunded";
  }

  return "Payment Status Updated";
}

function getPaymentStatusMessage({
  paymentStatus,
  vendorName,
  serviceTitle,
}: {
  paymentStatus: string;
  vendorName: string;
  serviceTitle: string;
}) {
  if (paymentStatus === "PAID") {
    return `${vendorName} ne aapki ${serviceTitle} booking ka payment PAID mark kar diya hai.`;
  }

  if (paymentStatus === "FAILED") {
    return `${vendorName} ne aapki ${serviceTitle} booking ka payment FAILED mark kar diya hai.`;
  }

  if (paymentStatus === "REFUNDED") {
    return `${vendorName} ne aapki ${serviceTitle} booking ka payment REFUNDED mark kar diya hai.`;
  }

  return `${vendorName} ne aapki ${serviceTitle} booking ka payment status update kiya hai.`;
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
          message: "Only vendors can update booking payment status.",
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
          message: "Only approved vendors can update payment status.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as UpdatePaymentStatusBody;

    const bookingId = body.bookingId?.trim();
    const nextPaymentStatus = body.paymentStatus?.trim().toUpperCase();

    if (!bookingId) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking ID required hai.",
        },
        { status: 400 }
      );
    }

    if (
      !nextPaymentStatus ||
      !allowedPaymentStatuses.includes(nextPaymentStatus)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid payment status.",
        },
        { status: 400 }
      );
    }

    const existingBooking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        vendorId: vendor.id,
      },
      select: {
        id: true,
        status: true,
        paymentStatus: true,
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
          message: "Cancelled booking ka payment status update nahi kar sakte.",
        },
        { status: 400 }
      );
    }

    if (existingBooking.status === "REJECTED") {
      return NextResponse.json(
        {
          success: false,
          message: "Rejected booking ka payment status update nahi kar sakte.",
        },
        { status: 400 }
      );
    }

    const previousPaymentStatus = existingBooking.paymentStatus;

    const updatedBooking = await prisma.booking.update({
      where: {
        id: existingBooking.id,
      },
      data: {
        paymentStatus: nextPaymentStatus as any,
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

    await createNotification({
      userId: updatedBooking.customerId,
      title: getPaymentStatusTitle(updatedBooking.paymentStatus),
      message: getPaymentStatusMessage({
        paymentStatus: updatedBooking.paymentStatus,
        vendorName: updatedBooking.vendor.businessName,
        serviceTitle: updatedBooking.service.title,
      }),
      type: getPaymentStatusNotificationType(updatedBooking.paymentStatus),
      link: "/customer",
      metadata: {
        bookingId: updatedBooking.id,
        previousPaymentStatus,
        currentPaymentStatus: updatedBooking.paymentStatus,
        bookingStatus: updatedBooking.status,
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
      },
    });

    return NextResponse.json({
      success: true,
      message: "Booking payment status updated successfully.",
      booking: formatBooking(updatedBooking),
    });
  } catch (error) {
    console.error("UPDATE_BOOKING_PAYMENT_STATUS_ERROR", error);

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
        message: "Payment status update nahi ho paaya.",
      },
      { status: 500 }
    );
  }
}