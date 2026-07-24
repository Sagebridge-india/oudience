import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { prisma } from "../../../../lib/prisma";

type ServiceStatusInput = "DRAFT" | "ACTIVE" | "INACTIVE";

type SpecificationItem = {
  label: string;
  value: string;
};

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function getUniqueServiceSlug(title: string) {
  const baseSlug = slugify(title) || "service";
  let slug = baseSlug;
  let counter = 1;

  while (await prisma.service.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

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

export async function POST(request: Request) {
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
        { message: "Only vendor can add services." },
        { status: 403 }
      );
    }

    const vendor = await prisma.vendorProfile.findUnique({
      where: {
        userId: user.id,
      },
    });

    if (!vendor) {
      return NextResponse.json(
        { message: "Vendor profile not found." },
        { status: 404 }
      );
    }

    if (vendor.status !== "APPROVED") {
      return NextResponse.json(
        { message: "Only approved vendor can add services." },
        { status: 403 }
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

    const service = await prisma.service.create({
      data: {
        vendorId: vendor.id,
        categoryId,
        title,
        slug: await getUniqueServiceSlug(title),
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
      message: "Service created successfully.",
      serviceId: service.id,
      slug: service.slug,
    });
  } catch (error) {
    console.error("VENDOR_SERVICE_CREATE_ERROR", error);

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