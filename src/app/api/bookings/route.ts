import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

type CreateBookingBody = {
  serviceId?: string;
  slotId?: string;
  customerNote?: string;
};

function getTodayDateOnly() {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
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

export async function GET() {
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

    if (user.role === "CUSTOMER") {
      const bookings = await prisma.booking.findMany({
        where: {
          customerId: user.id,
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
        orderBy: {
          createdAt: "desc",
        },
      });

      return NextResponse.json({
        success: true,
        bookings: bookings.map(formatBooking),
      });
    }

    if (user.role === "VENDOR") {
      const vendor = await prisma.vendorProfile.findUnique({
        where: {
          userId: user.id,
        },
        select: {
          id: true,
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

      const bookings = await prisma.booking.findMany({
        where: {
          vendorId: vendor.id,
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
        orderBy: {
          createdAt: "desc",
        },
      });

      return NextResponse.json({
        success: true,
        bookings: bookings.map(formatBooking),
      });
    }

    if (user.role === "ADMIN") {
      const bookings = await prisma.booking.findMany({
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
        orderBy: {
          createdAt: "desc",
        },
      });

      return NextResponse.json({
        success: true,
        bookings: bookings.map(formatBooking),
      });
    }

    return NextResponse.json(
      {
        success: false,
        message: "Invalid user role.",
      },
      { status: 403 }
    );
  } catch (error) {
    console.error("GET_BOOKINGS_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Bookings load nahi ho paayi.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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
          message: "Only customers can book appointments.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as CreateBookingBody;

    const serviceId = body.serviceId?.trim();
    const slotId = body.slotId?.trim();
    const customerNote = body.customerNote?.trim() || null;

    if (!serviceId) {
      return NextResponse.json(
        {
          success: false,
          message: "Service ID required hai.",
        },
        { status: 400 }
      );
    }

    if (!slotId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select appointment time slot.",
        },
        { status: 400 }
      );
    }

    const slot = await prisma.appointmentSlot.findFirst({
      where: {
        id: slotId,
        serviceId,
      },
      include: {
        service: {
          include: {
            vendor: true,
          },
        },
      },
    });

    if (!slot) {
      return NextResponse.json(
        {
          success: false,
          message: "Selected appointment slot nahi mila.",
        },
        { status: 404 }
      );
    }

    if (!slot.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Selected slot active nahi hai.",
        },
        { status: 400 }
      );
    }

    if (slot.service.status !== "ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Ye service abhi active nahi hai.",
        },
        { status: 400 }
      );
    }

    if (slot.service.vendor.status !== "APPROVED") {
      return NextResponse.json(
        {
          success: false,
          message: "Vendor approved nahi hai.",
        },
        { status: 400 }
      );
    }

    if (slot.date < getTodayDateOnly()) {
      return NextResponse.json(
        {
          success: false,
          message: "Past date ka appointment book nahi kar sakte.",
        },
        { status: 400 }
      );
    }

    if (slot.bookedCount >= slot.capacity) {
      return NextResponse.json(
        {
          success: false,
          message: "Selected slot fully booked hai.",
        },
        { status: 400 }
      );
    }

    const existingBooking = await prisma.booking.findFirst({
      where: {
        customerId: user.id,
        slotId: slot.id,
        status: {
          notIn: ["CANCELLED", "REJECTED"],
        },
      },
      select: {
        id: true,
      },
    });

    if (existingBooking) {
      return NextResponse.json(
        {
          success: false,
          message: "Aapne ye slot already book kar rakha hai.",
        },
        { status: 409 }
      );
    }

    const booking = await prisma.$transaction(async (tx) => {
      const updatedSlot = await tx.appointmentSlot.updateMany({
        where: {
          id: slot.id,
          isActive: true,
          bookedCount: {
            lt: slot.capacity,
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

      return tx.booking.create({
        data: {
          customerId: user.id,
          vendorId: slot.vendorId,
          serviceId: slot.serviceId,
          slotId: slot.id,
          bookingDate: slot.date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          durationMinutes: slot.durationMinutes,
          amount: slot.service.price,
          currency: slot.service.currency,
          status: "PENDING",
          paymentStatus: "PENDING",
          customerNote,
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
              userId: true,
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
      userId: booking.vendor.userId,
      title: "New Booking Request",
      message: `${booking.customer.name} ne ${booking.service.title} ke liye appointment book kiya hai.`,
      type: "BOOKING_CREATED",
      link: "/vendor",
      metadata: {
        bookingId: booking.id,
        customerId: booking.customerId,
        customerName: booking.customer.name,
        vendorId: booking.vendorId,
        serviceId: booking.serviceId,
        serviceTitle: booking.service.title,
        bookingDate: booking.bookingDate.toISOString(),
        startTime: booking.startTime,
        endTime: booking.endTime,
        amount: Number(booking.amount),
        currency: booking.currency,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Appointment booking created successfully.",
        booking: formatBooking(booking),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE_BOOKING_ERROR", error);

    if (error instanceof Error && error.message === "SLOT_FULL") {
      return NextResponse.json(
        {
          success: false,
          message: "Selected slot ab fully booked ho chuka hai.",
        },
        { status: 400 }
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid booking reference.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Appointment booking create nahi ho paayi.",
      },
      { status: 500 }
    );
  }
}