import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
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

async function createUniqueMenuSlug(restaurantId: string, name: string) {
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

    if (!existingMenuItem) {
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
          message: "Restaurant not found or you do not have permission to manage it.",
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

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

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

    const menuItems = await prisma.restaurantMenuItem.findMany({
      where: {
        restaurantId: restaurant.id,
      },
      orderBy: [
        {
          sortOrder: "asc",
        },
        {
          createdAt: "desc",
        },
      ],
    });

    return NextResponse.json({
      success: true,
      restaurant,
      menuItems,
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_MENU_ITEMS_GET_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load restaurant menu items.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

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
      typeof body.isActive === "boolean" ? body.isActive : true;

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

    const slug = await createUniqueMenuSlug(restaurant.id, name);

    if (!slug) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to create a valid menu slug.",
        },
        { status: 400 }
      );
    }

    const menuItem = await prisma.restaurantMenuItem.create({
      data: {
        restaurantId: restaurant.id,
        name,
        slug,
        description: description || null,
        price: priceValue.toFixed(2),
        currency: currency || "AED",
        image: image || null,
        isActive,
        sortOrder: Number.isFinite(sortOrderValue) ? sortOrderValue : 0,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Restaurant menu item created successfully.",
      menuItem,
    });
  } catch (error) {
    console.error("VENDOR_RESTAURANT_MENU_ITEM_CREATE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create restaurant menu item.",
      },
      { status: 500 }
    );
  }
}