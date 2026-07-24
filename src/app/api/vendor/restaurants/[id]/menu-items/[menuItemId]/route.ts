import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
    menuItemId: string;
  }>;
};

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function createUniqueMenuSlug(
  restaurantId: string,
  name: string,
  currentMenuItemId: string
) {
  const baseSlug = createSlug(name);

  if (!baseSlug) {
    return "";
  }

  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const existingMenuItem = await prisma.restaurantMenuItem.findUnique({
      where: {
        restaurantId_slug: {
          restaurantId,
          slug,
        },
      },
      select: {
        id: true,
      },
    });

    if (!existingMenuItem || existingMenuItem.id === currentMenuItemId) {
      return slug;
    }

    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
}

async function getVendorRestaurant(restaurantId: string) {
  const user = await getCurrentUser();

  if (!user) {
    return {
      restaurant: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Please sign in to continue.",
        },
        { status: 401 }
      ),
    };
  }

  if (user.role !== "VENDOR") {
    return {
      restaurant: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Only vendors can manage restaurant menus.",
        },
        { status: 403 }
      ),
    };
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
    return {
      restaurant: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Vendor profile not found.",
        },
        { status: 404 }
      ),
    };
  }

  const restaurant = await prisma.restaurant.findFirst({
    where: {
      id: restaurantId,
      vendorId: vendor.id,
    },
    select: {
      id: true,
      name: true,
      vendorId: true,
      currency: true,
    },
  });

  if (!restaurant) {
    return {
      restaurant: null,
      response: NextResponse.json(
        {
          success: false,
          message:
            "Restaurant not found or you do not have permission to manage it.",
        },
        { status: 404 }
      ),
    };
  }

  return {
    restaurant,
    response: null,
  };
}

async function getVendorMenuItem(restaurantId: string, menuItemId: string) {
  return prisma.restaurantMenuItem.findFirst({
    where: {
      id: menuItemId,
      restaurantId,
    },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id, menuItemId } = await context.params;

    const { restaurant, response } = await getVendorRestaurant(id);

    if (response) {
      return response;
    }

    if (!restaurant) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant not found.",
        },
        { status: 404 }
      );
    }

    const menuItem = await getVendorMenuItem(restaurant.id, menuItemId);

    if (!menuItem) {
      return NextResponse.json(
        {
          success: false,
          message: "Menu item not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      menuItem,
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_MENU_ITEM_GET_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load restaurant menu item.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id, menuItemId } = await context.params;

    const { restaurant, response } = await getVendorRestaurant(id);

    if (response) {
      return response;
    }

    if (!restaurant) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant not found.",
        },
        { status: 404 }
      );
    }

    const existingMenuItem = await getVendorMenuItem(restaurant.id, menuItemId);

    if (!existingMenuItem) {
      return NextResponse.json(
        {
          success: false,
          message: "Menu item not found.",
        },
        { status: 404 }
      );
    }

    const body = await request.json();

    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const image = String(body.image || "").trim();
    const currency = String(body.currency || restaurant.currency || "AED")
      .trim()
      .toUpperCase();

    const priceValue = Number(body.price);
    const sortOrderValue = Number(body.sortOrder);

    const isActive =
      typeof body.isActive === "boolean"
        ? body.isActive
        : existingMenuItem.isActive;

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message: "Menu name is required.",
        },
        { status: 400 }
      );
    }

    if (!Number.isFinite(priceValue) || priceValue < 0) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid menu price is required.",
        },
        { status: 400 }
      );
    }

    const slug = await createUniqueMenuSlug(restaurant.id, name, menuItemId);

    if (!slug) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to create a valid menu slug.",
        },
        { status: 400 }
      );
    }

    const menuItem = await prisma.restaurantMenuItem.update({
      where: {
        id: menuItemId,
      },
      data: {
        name,
        slug,
        description: description || null,
        price: priceValue.toFixed(2),
        currency: currency || "AED",
        image: image || null,
        isActive,
        sortOrder: Number.isFinite(sortOrderValue)
          ? sortOrderValue
          : existingMenuItem.sortOrder,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Restaurant menu item updated successfully.",
      menuItem,
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_MENU_ITEM_UPDATE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update restaurant menu item.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id, menuItemId } = await context.params;

    const { restaurant, response } = await getVendorRestaurant(id);

    if (response) {
      return response;
    }

    if (!restaurant) {
      return NextResponse.json(
        {
          success: false,
          message: "Restaurant not found.",
        },
        { status: 404 }
      );
    }

    const existingMenuItem = await getVendorMenuItem(restaurant.id, menuItemId);

    if (!existingMenuItem) {
      return NextResponse.json(
        {
          success: false,
          message: "Menu item not found.",
        },
        { status: 404 }
      );
    }

    await prisma.restaurantMenuItem.delete({
      where: {
        id: menuItemId,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Restaurant menu item deleted successfully.",
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_MENU_ITEM_DELETE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete restaurant menu item.",
      },
      { status: 500 }
    );
  }
}