import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type ProductVariantSnapshot = {
  variantId: string | null;
  variantTitle: string | null;
  variantSku: string | null;
  variantOptions: Prisma.InputJsonValue | null;
  variantImage: string | null;
};

type OrderItemCreateData = ProductVariantSnapshot & {
  productId: string | null;
  serviceId: string | null;
  title: string;
  price: number;
  quantity: number;
  currency: string;
};

type ProductStockUpdate = {
  productId: string;
  quantity: number;
  remainingStock: number;
};

type VariantStockUpdate = {
  variantId: string;
  quantity: number;
  remainingStock: number;
};

type PaymentMethodValue = "CARD" | "CASH_ON_DELIVERY";

type PlaceOrderBody = {
  paymentMethod?: string;

  deliveryFullName?: string;
  deliveryPhone?: string;
  deliveryEmail?: string;

  deliveryAddress?: string;
  deliveryAddressLine1?: string;
  deliveryAddressLine2?: string;
  deliveryCountry?: string;
  deliveryState?: string;
  deliveryCity?: string;
  deliveryArea?: string;
  deliveryZipCode?: string;

  deliveryLatitude?: string;
  deliveryLongitude?: string;

  deliveryNote?: string;
};

function getPaymentMethod(value: unknown): PaymentMethodValue {
  const method = String(value || "CASH_ON_DELIVERY").toUpperCase();

  if (method === "CARD") {
    return "CARD";
  }

  return "CASH_ON_DELIVERY";
}

function cleanString(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  return trimmed || null;
}

function getNumber(value: unknown, fallback = 0) {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return numberValue;
}

function parseCoordinate(
  value: unknown,
  type: "latitude" | "longitude"
): Prisma.Decimal | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  const numberValue = Number(trimmed);

  if (Number.isNaN(numberValue)) {
    return null;
  }

  if (type === "latitude" && (numberValue < -90 || numberValue > 90)) {
    return null;
  }

  if (type === "longitude" && (numberValue < -180 || numberValue > 180)) {
    return null;
  }

  return new Prisma.Decimal(trimmed);
}

function parseVariantOptions(value: unknown): Prisma.InputJsonValue | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const parsedOptions: Record<string, string> = {};
  const optionRecord = value as Record<string, unknown>;

  Object.entries(optionRecord).forEach(([key, optionValue]) => {
    const optionName = String(key || "").trim();
    const selectedValue = String(optionValue || "").trim();

    if (!optionName || !selectedValue) {
      return;
    }

    parsedOptions[optionName] = selectedValue;
  });

  if (Object.keys(parsedOptions).length === 0) {
    return null;
  }

  return parsedOptions as Prisma.InputJsonValue;
}

function buildOrderItemCreatePayload(item: OrderItemCreateData) {
  return {
    productId: item.productId,
    serviceId: item.serviceId,
    title: item.title,
    price: item.price,
    quantity: item.quantity,
    currency: item.currency,

    variantId: item.variantId,
    variantTitle: item.variantTitle,
    variantSku: item.variantSku,
    variantImage: item.variantImage,

    ...(item.variantOptions
      ? {
          variantOptions: item.variantOptions,
        }
      : {}),
  };
}

export async function POST(request: Request) {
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

    if (user.role !== "CUSTOMER") {
      return NextResponse.json(
        {
          success: false,
          message: "Only customers can place orders.",
        },
        { status: 403 }
      );
    }

    let body: PlaceOrderBody = {};

    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const paymentMethod = getPaymentMethod(body.paymentMethod);

    const deliveryFullName = cleanString(body.deliveryFullName);
    const deliveryPhone = cleanString(body.deliveryPhone);
    const deliveryEmail = cleanString(body.deliveryEmail);

    const deliveryAddress = cleanString(body.deliveryAddress);
    const deliveryAddressLine1 = cleanString(body.deliveryAddressLine1);
    const deliveryAddressLine2 = cleanString(body.deliveryAddressLine2);
    const deliveryCountry = cleanString(body.deliveryCountry);
    const deliveryState = cleanString(body.deliveryState);
    const deliveryCity = cleanString(body.deliveryCity);
    const deliveryArea = cleanString(body.deliveryArea);
    const deliveryZipCode = cleanString(body.deliveryZipCode);

    const deliveryLatitude = parseCoordinate(
      body.deliveryLatitude,
      "latitude"
    );
    const deliveryLongitude = parseCoordinate(
      body.deliveryLongitude,
      "longitude"
    );

    const deliveryNote = cleanString(body.deliveryNote);

    if (!deliveryFullName) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name is required.",
        },
        { status: 400 }
      );
    }

    if (!deliveryPhone) {
      return NextResponse.json(
        {
          success: false,
          message: "Phone number is required.",
        },
        { status: 400 }
      );
    }

    if (!deliveryAddress) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery address is required.",
        },
        { status: 400 }
      );
    }

    if (!deliveryCity) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery city is required.",
        },
        { status: 400 }
      );
    }

    const cart = await prisma.cart.findUnique({
      where: {
        customerId: user.id,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                vendor: true,
                variants: {
                  where: {
                    isActive: true,
                  },
                  select: {
                    id: true,
                  },
                },
              },
            },
            service: {
              include: {
                vendor: true,
              },
            },
            variant: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Your cart is empty.",
        },
        { status: 400 }
      );
    }

    const invalidItems: string[] = [];
    const orderItems: OrderItemCreateData[] = [];
    const productStockUpdates: ProductStockUpdate[] = [];
    const variantStockUpdates: VariantStockUpdate[] = [];

    let subtotal = 0;
    let currency = "AED";

    for (const cartItem of cart.items) {
      if (cartItem.productId) {
        const product = cartItem.product;

        if (!product) {
          invalidItems.push("Product was not found.");
          continue;
        }

        if (product.vendor.status !== "APPROVED") {
          invalidItems.push(`${product.title} - vendor is not approved.`);
          continue;
        }

        if (product.status !== "ACTIVE") {
          invalidItems.push(`${product.title} - product is not active.`);
          continue;
        }

        const productHasVariants = product.variants.length > 0;

        if (productHasVariants && !cartItem.variant) {
          invalidItems.push(
            `${product.title} - please select a valid product variation.`
          );
          continue;
        }

        if (cartItem.variant && cartItem.variant.productId !== product.id) {
          invalidItems.push(
            `${product.title} - selected product variation does not belong to this product.`
          );
          continue;
        }

        if (cartItem.variant && !cartItem.variant.isActive) {
          invalidItems.push(
            `${product.title} - selected product variation is not active.`
          );
          continue;
        }

        const availableStock = cartItem.variant
          ? cartItem.variant.stock
          : product.stock;

        if (availableStock <= 0) {
          invalidItems.push(`${product.title} - out of stock.`);
          continue;
        }

        if (cartItem.quantity > availableStock) {
          invalidItems.push(
            `${product.title} - only ${availableStock} item(s) available for this selection.`
          );
          continue;
        }

        const price = cartItem.variant
          ? getNumber(cartItem.variant.price)
          : getNumber(product.price);

        const selectedCurrency =
          cartItem.variant?.currency || product.currency || "AED";

        const itemTotal = price * cartItem.quantity;

        subtotal += itemTotal;
        currency = selectedCurrency;

        orderItems.push({
          productId: product.id,
          serviceId: null,
          title: cartItem.variant
            ? `${product.title} - ${cartItem.variant.title}`
            : product.title,
          price,
          quantity: cartItem.quantity,
          currency: selectedCurrency,

          variantId: cartItem.variant?.id || null,
          variantTitle: cartItem.variant?.title || null,
          variantSku: cartItem.variant?.sku || null,
          variantOptions: parseVariantOptions(cartItem.variant?.options),
          variantImage: cartItem.variant?.image || null,
        });

        productStockUpdates.push({
          productId: product.id,
          quantity: cartItem.quantity,
          remainingStock: product.stock - cartItem.quantity,
        });

        if (cartItem.variant) {
          variantStockUpdates.push({
            variantId: cartItem.variant.id,
            quantity: cartItem.quantity,
            remainingStock: cartItem.variant.stock - cartItem.quantity,
          });
        }

        continue;
      }

      if (cartItem.serviceId) {
        const service = cartItem.service;

        if (!service) {
          invalidItems.push("Service was not found.");
          continue;
        }

        if (service.vendor.status !== "APPROVED") {
          invalidItems.push(`${service.title} - vendor is not approved.`);
          continue;
        }

        if (service.status !== "ACTIVE") {
          invalidItems.push(`${service.title} - service is not active.`);
          continue;
        }

        const price = getNumber(service.price);
        const itemTotal = price * cartItem.quantity;

        subtotal += itemTotal;
        currency = service.currency;

        orderItems.push({
          productId: null,
          serviceId: service.id,
          title: service.title,
          price,
          quantity: cartItem.quantity,
          currency: service.currency,

          variantId: null,
          variantTitle: null,
          variantSku: null,
          variantOptions: null,
          variantImage: null,
        });

        continue;
      }

      invalidItems.push("Unsupported cart item found.");
    }

    if (invalidItems.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Some cart items are no longer available. Please update your cart and try again.",
          invalidItems,
        },
        { status: 400 }
      );
    }

    if (orderItems.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid items were found in the cart.",
        },
        { status: 400 }
      );
    }

    const shipping = 0;
    const tax = 0;
    const total = subtotal + shipping + tax;

    const isCashOnDelivery = paymentMethod === "CASH_ON_DELIVERY";

    const order = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          customerId: user.id,
          subtotal,
          shipping,
          tax,
          total,
          currency,
          status: isCashOnDelivery ? "PENDING" : "PROCESSING",
          paymentStatus: isCashOnDelivery ? "PENDING" : "PAID",

          deliveryFullName,
          deliveryPhone,
          deliveryEmail,

          deliveryAddress,
          deliveryAddressLine1,
          deliveryAddressLine2,
          deliveryCountry,
          deliveryState,
          deliveryCity,
          deliveryArea,
          deliveryZipCode,

          deliveryLatitude,
          deliveryLongitude,

          deliveryNote,

          items: {
            create: orderItems.map((item) => buildOrderItemCreatePayload(item)),
          },
        },
      });

      await tx.payment.create({
        data: {
          orderId: createdOrder.id,
          amount: total,
          currency,
          method: paymentMethod,
          status: isCashOnDelivery ? "PENDING" : "PAID",
          provider: isCashOnDelivery ? "Cash on Delivery" : "Demo Payment",
          transactionId: isCashOnDelivery ? null : `DEMO-${Date.now()}`,
        },
      });

      for (const stockUpdate of productStockUpdates) {
        await tx.product.update({
          where: {
            id: stockUpdate.productId,
          },
          data: {
            stock: {
              decrement: stockUpdate.quantity,
            },
            status:
              stockUpdate.remainingStock <= 0 ? "OUT_OF_STOCK" : "ACTIVE",
          },
        });
      }

      for (const stockUpdate of variantStockUpdates) {
        await tx.productVariant.update({
          where: {
            id: stockUpdate.variantId,
          },
          data: {
            stock: {
              decrement: stockUpdate.quantity,
            },
            isActive: stockUpdate.remainingStock > 0,
          },
        });
      }

      await tx.cartItem.deleteMany({
        where: {
          cartId: cart.id,
        },
      });

      return createdOrder;
    });

    return NextResponse.json({
      success: true,
      message: "Order placed successfully.",
      orderId: order.id,
    });
  } catch (error) {
    console.error("PLACE_ORDER_ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to place the order. Please try again.",
      },
      { status: 500 }
    );
  }
}