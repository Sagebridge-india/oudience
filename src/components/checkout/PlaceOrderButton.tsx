"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type PlaceOrderButtonProps = {
  formId?: string;
};

type DeliveryPayload = {
  paymentMethod: "CASH_ON_DELIVERY";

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

type RestaurantMenuPayloadItem = {
  id: string;
  name: string;
  price: number | string;
  currency: string;
  quantity: number;
  totalPrice: number | string;
  image?: string;
};

type RestaurantReservationPayload = {
  checkoutType: "restaurant-reservation";
  paymentMethod: "CASH_ON_DELIVERY";

  restaurantId: string;
  restaurantSlug?: string;
  restaurantName?: string;

  reservationDate: string;
  startTime: string;
  endTime: string;
  slotLabel?: string;

  tableId: string;
  tableNumber?: string;
  tableCapacity?: string;

  guests: number;
  slotMinutes?: number;
  bufferMinutes?: number;

  amount: number;
  currency: string;
  image?: string;

  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerNote?: string;

  menuItems: RestaurantMenuPayloadItem[];

  menuItemIds?: string;
  menuItemNames?: string;
  menuItemQuantity?: string;
  menuItemTotalPrice?: string;
};

function getFormString(formData: FormData, key: string) {
  const value = formData.get(key);

  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function getFormNumber(formData: FormData, key: string, fallback = 0) {
  const value = Number(getFormString(formData, key));

  if (!Number.isFinite(value)) {
    return fallback;
  }

  return value;
}

function parseMenuItems(value: string): RestaurantMenuPayloadItem[] {
  if (!value) {
    return [];
  }

  try {
    const parsedValue = JSON.parse(value);

    if (!Array.isArray(parsedValue)) {
      return [];
    }

    return parsedValue
      .map((item) => {
        const quantityValue = Number(item.quantity);
        const quantity =
          Number.isFinite(quantityValue) && quantityValue > 0
            ? Math.floor(quantityValue)
            : 1;

        return {
          id: String(item.id || ""),
          name: String(item.name || "Menu Item"),
          price: item.price || "0",
          currency: String(item.currency || "AED"),
          quantity,
          totalPrice: item.totalPrice || "0",
          image: item.image ? String(item.image) : "",
        };
      })
      .filter((item) => item.id || item.name);
  } catch (error) {
    console.error("PLACE_ORDER_MENU_ITEMS_PARSE_ERROR", error);
    return [];
  }
}

export default function PlaceOrderButton({ formId }: PlaceOrderButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  function refreshCartState() {
    window.dispatchEvent(new Event("cart-updated"));
    router.refresh();
  }

  function getCheckoutForm() {
    if (!formId) {
      return null;
    }

    const formElement = document.getElementById(formId);

    if (!formElement || !(formElement instanceof HTMLFormElement)) {
      alert("Checkout form not found. Please refresh the page and try again.");
      return null;
    }

    const isValid = formElement.reportValidity();

    if (!isValid) {
      return null;
    }

    return formElement;
  }

  function getDeliveryPayload(): DeliveryPayload | null {
    const payload: DeliveryPayload = {
      paymentMethod: "CASH_ON_DELIVERY",
    };

    if (!formId) {
      return payload;
    }

    const formElement = getCheckoutForm();

    if (!formElement) {
      return null;
    }

    const formData = new FormData(formElement);

    payload.deliveryFullName = getFormString(formData, "deliveryFullName");
    payload.deliveryPhone = getFormString(formData, "deliveryPhone");
    payload.deliveryEmail = getFormString(formData, "deliveryEmail");

    payload.deliveryAddress = getFormString(formData, "deliveryAddress");
    payload.deliveryAddressLine1 = getFormString(
      formData,
      "deliveryAddressLine1"
    );
    payload.deliveryAddressLine2 = getFormString(
      formData,
      "deliveryAddressLine2"
    );
    payload.deliveryCountry = getFormString(formData, "deliveryCountry");
    payload.deliveryState = getFormString(formData, "deliveryState");
    payload.deliveryCity = getFormString(formData, "deliveryCity");
    payload.deliveryArea = getFormString(formData, "deliveryArea");
    payload.deliveryZipCode = getFormString(formData, "deliveryZipCode");

    payload.deliveryLatitude = getFormString(formData, "deliveryLatitude");
    payload.deliveryLongitude = getFormString(formData, "deliveryLongitude");

    payload.deliveryNote = getFormString(formData, "deliveryNote");

    return payload;
  }

  function getRestaurantReservationPayload(): RestaurantReservationPayload | null {
    const formElement = getCheckoutForm();

    if (!formElement) {
      return null;
    }

    const formData = new FormData(formElement);

    const checkoutType = getFormString(formData, "checkoutType");

    if (checkoutType !== "restaurant-reservation") {
      return null;
    }

    const restaurantId = getFormString(formData, "restaurantId");
    const reservationDate = getFormString(formData, "reservationDate");
    const startTime = getFormString(formData, "startTime");
    const endTime = getFormString(formData, "endTime");
    const tableId = getFormString(formData, "tableId");

    if (!restaurantId || !reservationDate || !startTime || !endTime || !tableId) {
      alert("Reservation details are incomplete. Please go back and try again.");
      return null;
    }

    const menuItems = parseMenuItems(getFormString(formData, "menuItems"));

    const payload: RestaurantReservationPayload = {
      checkoutType: "restaurant-reservation",
      paymentMethod: "CASH_ON_DELIVERY",

      restaurantId,
      restaurantSlug: getFormString(formData, "restaurantSlug"),
      restaurantName: getFormString(formData, "restaurantName"),

      reservationDate,
      startTime,
      endTime,
      slotLabel: getFormString(formData, "slotLabel"),

      tableId,
      tableNumber: getFormString(formData, "tableNumber"),
      tableCapacity: getFormString(formData, "tableCapacity"),

      guests: Math.max(1, getFormNumber(formData, "guests", 1)),
      slotMinutes: getFormNumber(formData, "slotMinutes", 60),
      bufferMinutes: getFormNumber(formData, "bufferMinutes", 0),

      amount: getFormNumber(formData, "amount", 0),
      currency: getFormString(formData, "currency") || "AED",
      image: getFormString(formData, "image"),

      customerName: getFormString(formData, "deliveryFullName"),
      customerEmail: getFormString(formData, "deliveryEmail"),
      customerPhone: getFormString(formData, "deliveryPhone"),
      customerNote: getFormString(formData, "customerNote"),

      menuItems,

      menuItemIds: getFormString(formData, "menuItemIds"),
      menuItemNames: getFormString(formData, "menuItemNames"),
      menuItemQuantity: getFormString(formData, "menuItemQuantity"),
      menuItemTotalPrice: getFormString(formData, "menuItemTotalPrice"),
    };

    return payload;
  }

  function isRestaurantReservationCheckout() {
    if (!formId) {
      return false;
    }

    const formElement = document.getElementById(formId);

    if (!formElement || !(formElement instanceof HTMLFormElement)) {
      return false;
    }

    const formData = new FormData(formElement);

    return getFormString(formData, "checkoutType") === "restaurant-reservation";
  }

  async function placeRestaurantReservation() {
    const payload = getRestaurantReservationPayload();

    if (!payload) {
      return;
    }

    const response = await fetch(
      `/api/restaurants/${payload.restaurantId}/reservations`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      }
    );

    const data = await response.json().catch(() => null);

    if (response.status === 401) {
      router.push("/login?redirect=/checkout");
      return;
    }

    if (response.status === 403) {
      alert(data?.message || "Only customers can place reservations.");
      return;
    }

    if (!response.ok || !data?.success) {
      alert(data?.message || "Reservation could not be placed.");
      return;
    }

    const reservationId = data.reservationId || data.reservation?.id || "";
    const reservationCode =
      data.reservationCode || data.reservation?.reservationCode || "";

    const successParams = new URLSearchParams({
      type: "restaurant-reservation",
    });

    if (reservationId) {
      successParams.set("reservationId", reservationId);
    }

    if (reservationCode) {
      successParams.set("reservationCode", reservationCode);
    }

    router.push(`/checkout/success?${successParams.toString()}`);
  }

  async function placeCartOrder() {
    const payload = getDeliveryPayload();

    if (!payload) {
      return;
    }

    const response = await fetch("/api/orders/place", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => null);

    if (response.status === 401) {
      router.push("/login?redirect=/checkout");
      return;
    }

    if (response.status === 403) {
      alert(data?.message || "Only customers can place orders.");
      return;
    }

    if (!response.ok) {
      alert(data?.message || "Order could not be placed.");
      return;
    }

    refreshCartState();

    router.push(`/checkout/success?orderId=${data.orderId}`);
  }

  async function placeOrder() {
    try {
      setLoading(true);

      if (isRestaurantReservationCheckout()) {
        await placeRestaurantReservation();
        return;
      }

      await placeCartOrder();
    } catch (error) {
      console.error("PLACE_ORDER_BUTTON_ERROR", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const buttonLabel = isRestaurantReservationCheckout()
    ? loading
      ? "Confirming Reservation..."
      : "Confirm Reservation"
    : loading
      ? "Placing Order..."
      : "Place Order";

  return (
    <button
      type="button"
      onClick={placeOrder}
      disabled={loading}
      className="w-full rounded-full bg-black py-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
    >
      {buttonLabel}
    </button>
  );
}