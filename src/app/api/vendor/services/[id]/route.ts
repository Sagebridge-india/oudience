import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../lib/auth";
import { prisma } from "../../../../../lib/prisma";

type ServiceStatusInput = "DRAFT" | "ACTIVE" | "INACTIVE";

type SpecificationItem = {
  label: string;
  value: string;
};

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function isValidServiceStatus(status: string): status is ServiceStatusInput {
  return status === "DRAFT" || status === "ACTIVE" || status === "INACTIVE";
}

function parseImages(images: unknown) {
  if (Array.isArray(images)) {
    return images
      .map((image) => String(image).trim())
      .filter((image) => image.length > 0);
  }

  if (typeof images === "string") {
    return images
      .split("\n")
      .map((image) => image.trim())
      .filter((image) => image.length > 0);
  }

  return [];
}

function parseSpecifications(specifications: unknown): SpecificationItem[] {
  if (!Array.isArray(specifications)) {
    return [];
  }

  return specifications
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;

      const label = String(row.label || "").trim();
      const value = String(row.value || "").trim();

      if (!label || !value) {
        return null;
      }

      return {
        label,
        value,
      };
    })
    .filter((item): item is SpecificationItem => Boolean(item));
}

function parseOptionalText(value: unknown) {
  const text = String(value || "").trim();

  return text.length > 0 ? text : null;
}

async function getApprovedVendor(userId: string) {
  const vendor = await prisma.vendorProfile.findUnique({
    where: {
      userId,
    },
  });

  if (!vendor) {
    return {
      vendor: null,
      response: NextResponse.json(
        { message: "Vendor profile not found." },
        { status: 404 }
      ),
    };
  }

  if (vendor.status !== "APPROVED") {
    return {
      vendor: null,
      response: NextResponse.json(
        { message: "Only approved vendor can manage services." },
        { status: 403 }
      ),
    };
  }

  return {
    vendor,
    response: null,
  };
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { message: "Please login first." },
        { status: 401 }
      );
    }

    if (user.role !== "VENDOR") {
      return NextResponse.json(
        { message: "Only vendor can update services." },
        { status: 403 }
      );
    }

    const { vendor, response } = await getApprovedVendor(user.id);

    if (response || !vendor) {
      return response;
    }

    const { id } = await context.params;

    const existingService = await prisma.service.findFirst({
      where: {
        id,
        vendorId: vendor.id,
      },
    });

    if (!existingService) {
      return NextResponse.json(
        { message: "Service not found." },
        { status: 404 }
      );
    }

    const body = await request.json();

    const title = String(body.title || "").trim();
    const categoryId = String(body.categoryId || "").trim();
    const description = parseOptionalText(body.description);
    const price = Number(body.price || 0);
    const currency = String(body.currency || "AED").trim() || "AED";
    const duration = Number(body.duration || 0);
    const status = String(body.status || "DRAFT").toUpperCase();
    const images = parseImages(body.images);

    const specifications = parseSpecifications(
      body.specifications
    ) as Prisma.InputJsonValue;

    const specificationImage = parseOptionalText(body.specificationImage);
    const exchangePolicy = parseOptionalText(body.exchangePolicy);
    const refundPolicy = parseOptionalText(body.refundPolicy);
    const aboutBrand = parseOptionalText(body.aboutBrand);
    const brandImage = parseOptionalText(body.brandImage);

    if (!title || !categoryId || price <= 0) {
      return NextResponse.json(
        { message: "Title, category and valid price are required." },
        { status: 400 }
      );
    }

    if (!isValidServiceStatus(status)) {
      return NextResponse.json(
        { message: "Invalid service status." },
        { status: 400 }
      );
    }

    const category = await prisma.category.findUnique({
      where: {
        id: categoryId,
      },
    });

    if (!category) {
      return NextResponse.json(
        { message: "Category not found." },
        { status: 404 }
      );
    }

    const service = await prisma.service.update({
      where: {
        id,
      },
      data: {
        title,
        categoryId,
        description,
        specifications,
        specificationImage,
        exchangePolicy,
        refundPolicy,
        aboutBrand,
        brandImage,
        price,
        currency,
        duration: duration > 0 ? duration : null,
        images,
        status,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Service updated successfully.",
      serviceId: service.id,
      slug: service.slug,
    });
  } catch (error) {
    console.error("VENDOR_SERVICE_UPDATE_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Something went wrong.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { message: "Please login first." },
        { status: 401 }
      );
    }

    if (user.role !== "VENDOR") {
      return NextResponse.json(
        { message: "Only vendor can update services." },
        { status: 403 }
      );
    }

    const { vendor, response } = await getApprovedVendor(user.id);

    if (response || !vendor) {
      return response;
    }

    const { id } = await context.params;
    const body = await request.json();

    const action = String(body.action || "").toUpperCase();

    if (action !== "ACTIVATE" && action !== "DEACTIVATE") {
      return NextResponse.json(
        { message: "Valid action is required." },
        { status: 400 }
      );
    }

    const existingService = await prisma.service.findFirst({
      where: {
        id,
        vendorId: vendor.id,
      },
    });

    if (!existingService) {
      return NextResponse.json(
        { message: "Service not found." },
        { status: 404 }
      );
    }

    const newStatus = action === "ACTIVATE" ? "ACTIVE" : "INACTIVE";

    await prisma.service.update({
      where: {
        id,
      },
      data: {
        status: newStatus,
      },
    });

    return NextResponse.json({
      success: true,
      message:
        action === "ACTIVATE"
          ? "Service activated successfully."
          : "Service deactivated successfully.",
      status: newStatus,
    });
  } catch (error) {
    console.error("VENDOR_SERVICE_STATUS_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Something went wrong.",
      },
      { status: 500 }
    );
  }
}