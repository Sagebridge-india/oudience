import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getMarketplaceItemBySlug } from "@/lib/marketplace";
import ProductPurchaseActions from "@/components/product/ProductPurchaseActions";
import ServiceBookingForm from "@/components/product/ServiceBookingForm";
import DetailImageGallery from "@/components/detail/DetailImageGallery";
import DetailInfoTabs from "@/components/detail/DetailInfoTabs";

type ProductDetailPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

type SpecificationItem = {
  label: string;
  value: string;
};

function getTodayDateOnly() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return today;
}

function getCollectionSlug(category: string) {
  const normalizedCategory = category.toLowerCase().trim();

  if (normalizedCategory.includes("restaurant")) {
    return "restaurants";
  }

  if (normalizedCategory.includes("experience")) {
    return "experiences";
  }

  if (normalizedCategory.includes("service")) {
    return "services";
  }

  return "products";
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

function parseSpecifications(
  value: unknown,
  fallbackSpecifications: SpecificationItem[]
): SpecificationItem[] {
  if (!Array.isArray(value)) {
    return fallbackSpecifications;
  }

  const parsedSpecifications = value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;

      const label = String(row.label || "").trim();
      const itemValue = String(row.value || "").trim();

      if (!label || !itemValue) {
        return null;
      }

      return {
        label,
        value: itemValue,
      };
    })
    .filter((item): item is SpecificationItem => Boolean(item));

  return parsedSpecifications.length > 0
    ? parsedSpecifications
    : fallbackSpecifications;
}

function getExchangeRefundText(item: {
  exchangePolicy?: string | null;
  refundPolicy?: string | null;
  type: string;
}) {
  const exchangePolicy = item.exchangePolicy?.trim();
  const refundPolicy = item.refundPolicy?.trim();

  if (exchangePolicy || refundPolicy) {
    return [
      exchangePolicy ? `Exchange Policy\n${exchangePolicy}` : "",
      refundPolicy ? `Refund Policy\n${refundPolicy}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  if (item.type === "PRODUCT") {
    return "Exchange Policy\nAll eligible products can be exchanged according to vendor policy. Please ensure the product is unused, undamaged and returned with original packaging.\n\nRefund Policy\nRefund requests are reviewed after return approval. Once approved, refunds are processed to the original payment method as per standard processing timelines.";
  }

  return "Exchange Policy\nService bookings can be rescheduled based on vendor availability. Please contact support or the vendor before the booking time.\n\nRefund Policy\nRefund eligibility depends on cancellation timing and vendor policy. Approved refunds are processed as per standard processing timelines.";
}

function getAboutBrandText(item: {
  aboutBrand?: string | null;
  vendor: string;
}) {
  const aboutBrand = item.aboutBrand?.trim();

  if (aboutBrand) {
    return aboutBrand;
  }

  return `${item.vendor} focuses on quality, trust and a better customer experience. More information about this brand will be available soon.`;
}

function getMinimumVariantPrice(
  variants: { price: number; currency: string }[],
  fallbackPrice: number,
  fallbackCurrency: string
) {
  if (variants.length === 0) {
    return {
      amount: fallbackPrice,
      currency: fallbackCurrency,
      hasVariants: false,
    };
  }

  const lowestVariant = variants.reduce((lowest, variant) => {
    return variant.price < lowest.price ? variant : lowest;
  }, variants[0]);

  return {
    amount: lowestVariant.price,
    currency: lowestVariant.currency || fallbackCurrency,
    hasVariants: true,
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;

  const item = await getMarketplaceItemBySlug(slug);

  if (!item) {
    notFound();
  }

  const collectionSlug = getCollectionSlug(item.category);

  const fallbackSpecifications: SpecificationItem[] =
    item.type === "PRODUCT"
      ? [
          {
            label: "Category",
            value: item.category,
          },
          {
            label: "Vendor",
            value: item.vendor,
          },
          {
            label: "Stock",
            value:
              typeof item.stock === "number"
                ? `${item.stock} available`
                : "Available",
          },
          {
            label: "Currency",
            value: item.currency,
          },
        ]
      : [
          {
            label: "Category",
            value: item.category,
          },
          {
            label: "Vendor",
            value: item.vendor,
          },
          {
            label: "Duration",
            value:
              typeof item.duration === "number" && item.duration > 0
                ? `${item.duration} minutes`
                : "Duration depends on selected slot",
          },
          {
            label: "Currency",
            value: item.currency,
          },
        ];

  const specifications = parseSpecifications(
    item.specifications,
    fallbackSpecifications
  );

  const specificationImage = item.specificationImage || null;

  const aboutBrandImage =
    item.brandImage || item.images?.[1] || item.images?.[0] || null;

  const exchangeRefundText = getExchangeRefundText(item);
  const aboutBrandText = getAboutBrandText(item);

  const productOptions = item.options || [];
  const productVariants = item.variants || [];

  const productDisplayPrice = getMinimumVariantPrice(
    productVariants,
    Number(item.price),
    item.currency
  );

  const reviews = await prisma.review.findMany({
    where:
      item.type === "PRODUCT"
        ? {
            productId: item.id,
          }
        : {
            serviceId: item.id,
          },
    include: {
      customer: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 8,
  });

  const formattedReviews = reviews.map((review) => ({
    id: review.id,
    customerName: review.customer.name,
    rating: review.rating,
    comment: review.comment,
    createdAt: formatDate(review.createdAt),
  }));

  const serviceSlots =
    item.type === "SERVICE"
      ? await prisma.appointmentSlot.findMany({
          where: {
            serviceId: item.id,
            isActive: true,
            date: {
              gte: getTodayDateOnly(),
            },
          },
          select: {
            id: true,
            date: true,
            startTime: true,
            endTime: true,
            durationMinutes: true,
            capacity: true,
            bookedCount: true,
            note: true,
          },
          orderBy: [
            {
              date: "asc",
            },
            {
              startTime: "asc",
            },
          ],
          take: 30,
        })
      : [];

  const availableSlots = serviceSlots
    .filter((slot) => slot.bookedCount < slot.capacity)
    .map((slot) => ({
      id: slot.id,
      date: slot.date.toISOString(),
      startTime: slot.startTime,
      endTime: slot.endTime,
      durationMinutes: slot.durationMinutes,
      capacity: slot.capacity,
      bookedCount: slot.bookedCount,
      note: slot.note,
    }));

  return (
    <main className="bg-white">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav className="mb-8 flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide text-gray-400">
          <Link href="/" className="hover:text-black">
            Home
          </Link>

          <span>/</span>

          <Link
            href={`/collections/${collectionSlug}`}
            className="hover:text-black"
          >
            {item.category}
          </Link>

          <span>/</span>

          <span className="text-gray-700">{item.title}</span>
        </nav>

        <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <DetailImageGallery images={item.images} title={item.title} />

          <div className="lg:sticky lg:top-24 lg:self-start">
            <h1 className="font-heading text-4xl leading-tight text-gray-950 md:text-5xl">
              {item.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-gray-500">
              <span>By {item.vendor}</span>

              {item.vendorSlug ? (
                <>
                  <span>•</span>

                  <Link
                    href={`/vendors/${item.vendorSlug}`}
                    className="font-semibold text-black underline"
                  >
                    View Vendor
                  </Link>
                </>
              ) : null}
            </div>

            <div className="mt-8">
              <p className="font-heading text-3xl text-gray-950">
                {productDisplayPrice.hasVariants ? "Starting from " : ""}
                {productDisplayPrice.currency}{" "}
                {Number(productDisplayPrice.amount).toFixed(2)}
              </p>

              {item.type === "PRODUCT" ? (
                <p className="mt-2 text-sm text-gray-500">
                  {item.stock && item.stock > 0
                    ? `${item.stock} item(s) available`
                    : "Stock availability depends on vendor confirmation"}
                </p>
              ) : (
                <p className="mt-2 text-sm text-gray-500">
                  {typeof item.duration === "number" && item.duration > 0
                    ? `${item.duration} minutes duration`
                    : "Select an available slot to continue booking"}
                </p>
              )}
            </div>

            {item.description ? (
              <p className="mt-7 text-sm leading-7 text-gray-600">
                {item.description}
              </p>
            ) : (
              <p className="mt-7 text-sm leading-7 text-gray-500">
                Detailed description will be available soon.
              </p>
            )}

            <div className="mt-8">
              {item.type === "PRODUCT" ? (
                <ProductPurchaseActions
                  productId={item.id}
                  stock={item.stock ?? 0}
                  basePrice={Number(item.price)}
                  baseCurrency={item.currency}
                  options={productOptions}
                  variants={productVariants}
                />
              ) : (
                <div className="rounded-3xl border border-gray-200 bg-gray-50 p-5">
                  <ServiceBookingForm
                    serviceId={item.id}
                    serviceTitle={item.title}
                    price={Number(item.price)}
                    currency={item.currency}
                    slots={availableSlots}
                  />
                </div>
              )}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 text-sm text-gray-600 sm:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 p-4">
                <p className="font-semibold text-gray-900">Secure Checkout</p>
                <p className="mt-1 text-xs leading-5 text-gray-500">
                  Orders and bookings are processed safely.
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 p-4">
                <p className="font-semibold text-gray-900">Vendor Managed</p>
                <p className="mt-1 text-xs leading-5 text-gray-500">
                  Fulfilled by approved marketplace vendor.
                </p>
              </div>
            </div>
          </div>
        </div>

        <DetailInfoTabs
          specifications={specifications}
          specificationImage={specificationImage}
          exchangeRefundTitle="Our Returns"
          exchangeRefundText={exchangeRefundText}
          reviews={formattedReviews}
          aboutBrandTitle={`About ${item.vendor}`}
          aboutBrandText={aboutBrandText}
          aboutBrandImage={aboutBrandImage}
        />
      </section>
    </main>
  );
}