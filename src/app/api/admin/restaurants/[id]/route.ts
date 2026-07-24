import { NextResponse } from "next/server";
import { NotificationType, RestaurantStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type AdminRestaurantAction =
  | "APPROVE"
  | "REJECT"
  | "SUSPEND"
  | "INACTIVE"
  | "ACTIVE";

type AdminRestaurantRequestBody = {
  action?: string;
  reason?: string;
};

function isValidAction(action: string): action is AdminRestaurantAction {
  return ["APPROVE", "REJECT", "SUSPEND", "INACTIVE", "ACTIVE"].includes(
    action
  );
}

function getStatusByAction(action: AdminRestaurantAction): RestaurantStatus {
  if (action === "APPROVE" || action === "ACTIVE") {
    return RestaurantStatus.ACTIVE;
  }

  if (action === "REJECT") {
    return RestaurantStatus.REJECTED;
  }

  if (action === "SUSPEND") {
    return RestaurantStatus.SUSPENDED;
  }

  return RestaurantStatus.INACTIVE;
}

function getNotificationType(action: AdminRestaurantAction): NotificationType {
  if (action === "APPROVE" || action === "ACTIVE") {
    return NotificationType.RESTAURANT_APPROVED;
  }

  if (action === "REJECT") {
    return NotificationType.RESTAURANT_REJECTED;
  }

  return NotificationType.SYSTEM;
}

function getNotificationTitle(action: AdminRestaurantAction) {
  if (action === "APPROVE" || action === "ACTIVE") {
    return "Restaurant approved";
  }

  if (action === "REJECT") {
    return "Restaurant rejected";
  }

  if (action === "SUSPEND") {
    return "Restaurant suspended";
  }

  if (action === "INACTIVE") {
    return "Restaurant set as inactive";
  }

  return "Restaurant status updated";
}

function getNotificationMessage(
  action: AdminRestaurantAction,
  restaurantName: string,
  reason?: string
) {
  if (action === "APPROVE" || action === "ACTIVE") {
    return `Your restaurant "${restaurantName}" has been approved and activated.`;
  }

  if (action === "REJECT") {
    return reason
      ? `Your restaurant "${restaurantName}" has been rejected. Reason: ${reason}`
      : `Your restaurant "${restaurantName}" has been rejected.`;
  }

  if (action === "SUSPEND") {
    return reason
      ? `Your restaurant "${restaurantName}" has been suspended. Reason: ${reason}`
      : `Your restaurant "${restaurantName}" has been suspended.`;
  }

  if (action === "INACTIVE") {
    return `Your restaurant "${restaurantName}" has been set as inactive.`;
  }

  return `The status of your restaurant "${restaurantName}" has been updated.`;
}

function getSuccessMessage(action: AdminRestaurantAction) {
  if (action === "APPROVE") {
    return "Restaurant approved successfully.";
  }

  if (action === "ACTIVE") {
    return "Restaurant activated successfully.";
  }

  if (action === "REJECT") {
    return "Restaurant rejected successfully.";
  }

  if (action === "SUSPEND") {
    return "Restaurant suspended successfully.";
  }

  return "Restaurant set as inactive successfully.";
}

export async function GET(_request: Request, { params }: RouteContext) {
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
          message: "Only an administrator can access this restaurant.",
        },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant ID is required.",
        },
        { status: 400 }
      );
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: {
        id,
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
        category: true,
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
              createdAt: "desc",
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
        _count: {
          tables: restaurant._count.tables,
          reservations: restaurant._count.reservations,
          reviews: restaurant._count.reviews,
        },
      },
    });
  } catch (error) {
    console.error("ADMIN_RESTAURANT_GET_ERROR", error);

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
          message: "Only an administrator can update this restaurant.",
        },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant ID is required.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as
      | AdminRestaurantRequestBody
      | Record<string, never>;

    const action = String(body.action || "").toUpperCase();
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!isValidAction(action)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid restaurant action is required.",
        },
        { status: 400 }
      );
    }

    if ((action === "REJECT" || action === "SUSPEND") && !reason) {
      return NextResponse.json(
        {
          success: false,
          message: "A reason is required for this action.",
        },
        { status: 400 }
      );
    }

    const existingRestaurant = await prisma.restaurant.findUnique({
      where: {
        id,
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

    const nextStatus = getStatusByAction(action);

    const approvedAt =
      action === "APPROVE" || action === "ACTIVE"
        ? existingRestaurant.approvedAt || new Date()
        : action === "REJECT"
          ? null
          : existingRestaurant.approvedAt;

    const rejectedReason =
      action === "REJECT" || action === "SUSPEND" ? reason : null;

    const restaurant = await prisma.restaurant.update({
      where: {
        id: existingRestaurant.id,
      },
      data: {
        status: nextStatus,
        approvedAt,
        rejectedReason,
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
        category: true,
        _count: {
          select: {
            tables: true,
            reservations: true,
            reviews: true,
          },
        },
      },
    });

    await prisma.notification.create({
      data: {
        userId: existingRestaurant.vendor.userId,
        title: getNotificationTitle(action),
        message: getNotificationMessage(action, existingRestaurant.name, reason),
        type: getNotificationType(action),
        link: `/vendor/restaurants/${existingRestaurant.id}/edit`,
        metadata: {
          restaurantId: existingRestaurant.id,
          action,
          status: nextStatus,
          reason,
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: getSuccessMessage(action),
      restaurant: {
        ...restaurant,
        priceForTwo: restaurant.priceForTwo
          ? restaurant.priceForTwo.toString()
          : null,
        _count: {
          tables: restaurant._count.tables,
          reservations: restaurant._count.reservations,
          reviews: restaurant._count.reviews,
        },
      },
    });
  } catch (error) {
    console.error("ADMIN_RESTAURANT_PATCH_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to update the restaurant status. Please try again.",
      },
      { status: 500 }
    );
  }
}