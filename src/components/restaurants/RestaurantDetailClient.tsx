"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

type RestaurantVendor = {
  id: string;
  businessName: string;
  status: string;
} | null;

type RestaurantOperatingHour = {
  id: string;
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
};

type RestaurantSpecialHour = {
  id: string;
  date: string;
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
  note: string | null;
};

type RestaurantTable = {
  id: string;
  tableNumber: string;
  name: string | null;
  capacity: number;
  minGuests: number;
  maxGuests: number;
  location: string | null;
  isActive: boolean;
  isReservable: boolean;
  sortOrder: number;
};

type RestaurantMenuItem = {
  id: string;
  restaurantId: string;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  currency: string;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
};

type RestaurantDetail = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  logo: string | null;
  coverImage: string | null;
  images: string[];
  cuisineTypes: string[];
  priceForTwo: string | null;
  currency: string;
  address: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  area: string | null;
  state: string | null;
  country: string | null;
  zipCode: string | null;
  latitude: string | null;
  longitude: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  isTableReservationAvailable: boolean;
  reservationSlotMinutes: number;
  reservationBufferMinutes: number;
  reservationAdvanceDays: number;
  reservationNoticeMinutes: number;
  reservationMinGuests: number;
  reservationMaxGuests: number | null;
  reservationAutoConfirm: boolean;
  allowSameDayReservation: boolean;
  allowGuestReservation: boolean;
  reservationTerms: string | null;
  reservationCancellationNote: string | null;
  vendor: RestaurantVendor;
  operatingHours: RestaurantOperatingHour[];
  specialHours: RestaurantSpecialHour[];
  tables: RestaurantTable[];
  menuItems: RestaurantMenuItem[];
  _count: {
    tables: number;
    menuItems: number;
    reservations: number;
    reviews: number;
  };
};

type AvailableRestaurantTable = {
  id: string;
  tableNumber: string;
  capacity: number;
  seatingArea: string | null;
  note: string | null;
};

type AvailableRestaurantSlot = {
  time: string;
  label: string;
  startTime: string;
  endTime: string;
  availableTables: AvailableRestaurantTable[];
};

type ReservationTimeOption = {
  startTime: string;
  endTime: string;
  label: string;
};

type SelectedMenuItem = {
  menuItemId: string;
  quantity: number;
};

type SelectedMenuEntry = {
  menuItem: RestaurantMenuItem;
  quantity: number;
  lineTotal: string;
  lineTotalNumber: number;
};

type RestaurantDetailClientProps = {
  restaurant: RestaurantDetail;
};

const fallbackImage =
  "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22900%22%20height%3D%22700%22%20viewBox%3D%220%200%20900%20700%22%20fill%3D%22none%22%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%3E%3Crect%20width%3D%22900%22%20height%3D%22700%22%20fill%3D%22%23F4F1EC%22/%3E%3Ctext%20x%3D%22450%22%20y%3D%22345%22%20font-family%3D%22Arial%22%20font-size%3D%2238%22%20fill%3D%22%239A8A7A%22%20text-anchor%3D%22middle%22%3ERestaurant%3C/text%3E%3C/svg%3E";

const paymentMethods = [
  "AMEX",
  "Pay",
  "D",
  "DISC",
  "G Pay",
  "JCB",
  "MC",
  "PP",
  "VISA",
];

const tabItems = [
  "SPECIFICATIONS",
  "EXCHANGES AND REFUNDS",
  "CUSTOMER REVIEWS",
  "ABOUT BRAND",
];

const calendarWeekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTodayDateString() {
  return formatDateInputValue(new Date());
}

function parseInputDate(value: string) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

function getCalendarMonthFromValue(value: string) {
  const parsedDate = parseInputDate(value) || new Date();

  return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1);
}

function formatDisplayDate(value: string) {
  const parsedDate = parseInputDate(value);

  if (!parsedDate) {
    return "Select reservation date";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getCalendarDays(monthDate: Date) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startDay = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const days: Array<Date | null> = [];

  for (let index = 0; index < startDay; index += 1) {
    days.push(null);
  }

  for (let day = 1; day <= totalDays; day += 1) {
    days.push(new Date(year, month, day));
  }

  return days;
}

function normalizeImageSource(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("/") ||
    value.startsWith("data:") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  return `/uploads/restaurants/${value}`;
}

function parseTimeToMinutes(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);

  if (!match) {
    return null;
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function formatTimeLabel(value: string | null | undefined) {
  const minutes = parseTimeToMinutes(value);

  if (minutes === null) {
    return "Not set";
  }

  let hours = Math.floor(minutes / 60);
  const minuteValue = minutes % 60;
  const period = hours >= 12 ? "PM" : "AM";

  hours = hours % 12;

  if (hours === 0) {
    hours = 12;
  }

  return `${String(hours).padStart(2, "0")}:${String(minuteValue).padStart(
    2,
    "0"
  )} ${period}`;
}

function formatMinutesToTimeValue(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const minuteValue = minutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(minuteValue).padStart(
    2,
    "0"
  )}`;
}

function getSpecialHourDateValue(value: string) {
  return value.slice(0, 10);
}

function getReservationWindowForDate(
  restaurant: RestaurantDetail,
  dateValue: string
) {
  const selectedDate = parseInputDate(dateValue);

  if (!selectedDate) {
    return null;
  }

  const specialHour = restaurant.specialHours.find(
    (item) => getSpecialHourDateValue(item.date) === dateValue
  );

  if (specialHour) {
    if (
      specialHour.isClosed ||
      !specialHour.openTime ||
      !specialHour.closeTime
    ) {
      return null;
    }

    return {
      openTime: specialHour.openTime,
      closeTime: specialHour.closeTime,
    };
  }

  const dayOfWeek = selectedDate.getDay();

  const operatingHour = restaurant.operatingHours.find(
    (item) => item.dayOfWeek === dayOfWeek
  );

  if (
    !operatingHour ||
    operatingHour.isClosed ||
    !operatingHour.openTime ||
    !operatingHour.closeTime
  ) {
    return null;
  }

  return {
    openTime: operatingHour.openTime,
    closeTime: operatingHour.closeTime,
  };
}

function getReservationTimeOptions(
  restaurant: RestaurantDetail,
  dateValue: string
): ReservationTimeOption[] {
  const reservationWindow = getReservationWindowForDate(restaurant, dateValue);

  if (!reservationWindow) {
    return [];
  }

  const openMinutes = parseTimeToMinutes(reservationWindow.openTime);
  const closeMinutes = parseTimeToMinutes(reservationWindow.closeTime);

  if (openMinutes === null || closeMinutes === null) {
    return [];
  }

  const slotMinutes = Math.max(restaurant.reservationSlotMinutes || 60, 1);
  const bufferMinutes = Math.max(restaurant.reservationBufferMinutes || 0, 0);
  const stepMinutes = slotMinutes + bufferMinutes;
  const latestStartMinutes = closeMinutes - slotMinutes;

  const options: ReservationTimeOption[] = [];

  for (
    let currentMinutes = openMinutes;
    currentMinutes <= latestStartMinutes;
    currentMinutes += stepMinutes
  ) {
    const startTime = formatMinutesToTimeValue(currentMinutes);
    const endTime = formatMinutesToTimeValue(currentMinutes + slotMinutes);

    options.push({
      startTime,
      endTime,
      label: `${formatTimeLabel(startTime)} - ${formatTimeLabel(endTime)}`,
    });
  }

  return options;
}

function formatCurrency(currency: string, amount: string | number | null) {
  if (amount === null || amount === undefined || amount === "") {
    return `${currency} 0.00`;
  }

  const parsedAmount = Number(amount);

  if (!Number.isFinite(parsedAmount)) {
    return `${currency} ${amount}`;
  }

  return `${currency} ${parsedAmount.toFixed(2)}`;
}

function getMenuLineTotalNumber(menuItem: RestaurantMenuItem, quantity: number) {
  const unitPrice = Number(menuItem.price);

  if (!Number.isFinite(unitPrice)) {
    return 0;
  }

  return unitPrice * quantity;
}

function getMenuLineTotal(menuItem: RestaurantMenuItem, quantity: number) {
  return getMenuLineTotalNumber(menuItem, quantity).toFixed(2);
}

function getRestaurantLocation(restaurant: RestaurantDetail) {
  return (
    [
      restaurant.address,
      restaurant.area,
      restaurant.city,
      restaurant.state,
      restaurant.country,
      restaurant.zipCode,
    ]
      .filter(Boolean)
      .join(", ") || "Location not available"
  );
}

function getDirectionsUrl(restaurant: RestaurantDetail) {
  if (restaurant.latitude && restaurant.longitude) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${restaurant.latitude},${restaurant.longitude}`
    )}`;
  }

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    getRestaurantLocation(restaurant)
  )}`;
}

function createImageGallery(restaurant: RestaurantDetail) {
  const rawImages = [
    restaurant.coverImage,
    ...restaurant.images,
    restaurant.logo,
  ].filter(Boolean) as string[];

  const uniqueImages = Array.from(new Set(rawImages))
    .map(normalizeImageSource)
    .filter(Boolean) as string[];

  return uniqueImages.length > 0 ? uniqueImages : [fallbackImage];
}

function getMenuImage(menuItem: RestaurantMenuItem) {
  return normalizeImageSource(menuItem.image) || fallbackImage;
}

export default function RestaurantDetailClient({
  restaurant,
}: RestaurantDetailClientProps) {
  const router = useRouter();

  const imageGallery = useMemo(
    () => createImageGallery(restaurant),
    [restaurant]
  );

  const calendarRef = useRef<HTMLDivElement | null>(null);

  const [selectedImage, setSelectedImage] = useState(imageGallery[0]);
  const [selectedTab, setSelectedTab] = useState("SPECIFICATIONS");
  const [reservationDate, setReservationDate] = useState(getTodayDateString());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() =>
    getCalendarMonthFromValue(getTodayDateString())
  );
  const [guestCount, setGuestCount] = useState(restaurant.reservationMinGuests);
  const [availableSlots, setAvailableSlots] = useState<
    AvailableRestaurantSlot[]
  >([]);
  const [selectedSlotStartTime, setSelectedSlotStartTime] = useState("");
  const [selectedTableId, setSelectedTableId] = useState("");
  const [selectedMenuItems, setSelectedMenuItems] = useState<
    SelectedMenuItem[]
  >(
    restaurant.menuItems[0]
      ? [
          {
            menuItemId: restaurant.menuItems[0].id,
            quantity: 1,
          },
        ]
      : []
  );
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const minimumReservationDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return today;
  }, []);

  const maximumReservationDate = useMemo(() => {
    const maxDate = new Date(minimumReservationDate);
    maxDate.setDate(maxDate.getDate() + restaurant.reservationAdvanceDays);

    return maxDate;
  }, [minimumReservationDate, restaurant.reservationAdvanceDays]);

  const calendarDays = useMemo(
    () => getCalendarDays(calendarMonth),
    [calendarMonth]
  );

  const reservationTimeOptions = useMemo(() => {
    return getReservationTimeOptions(restaurant, reservationDate);
  }, [restaurant, reservationDate]);

  const selectedMenuEntries = useMemo(() => {
    return selectedMenuItems
      .map((selectedMenuItem) => {
        const menuItem = restaurant.menuItems.find(
          (item) => item.id === selectedMenuItem.menuItemId
        );

        if (!menuItem) {
          return null;
        }

        const quantity = Math.max(1, selectedMenuItem.quantity);
        const lineTotalNumber = getMenuLineTotalNumber(menuItem, quantity);

        return {
          menuItem,
          quantity,
          lineTotal: lineTotalNumber.toFixed(2),
          lineTotalNumber,
        };
      })
      .filter((entry): entry is SelectedMenuEntry => Boolean(entry));
  }, [restaurant.menuItems, selectedMenuItems]);

  const selectedReservationAmount = useMemo(() => {
    if (selectedMenuEntries.length === 0) {
      return restaurant.priceForTwo || "0";
    }

    const totalAmount = selectedMenuEntries.reduce((total, entry) => {
      return total + entry.lineTotalNumber;
    }, 0);

    return totalAmount.toFixed(2);
  }, [restaurant.priceForTwo, selectedMenuEntries]);

  const selectedReservationCurrency =
    selectedMenuEntries[0]?.menuItem.currency || restaurant.currency;

  const selectedMenuTotalQuantity = selectedMenuEntries.reduce(
    (total, entry) => total + entry.quantity,
    0
  );

  const selectedMenuSummary = selectedMenuEntries
    .map((entry) => `${entry.menuItem.name} × ${entry.quantity}`)
    .join(", ");

  const firstSelectedMenuItem = selectedMenuEntries[0]?.menuItem || null;

  const cuisineLabel =
    restaurant.cuisineTypes.length > 0
      ? restaurant.cuisineTypes.join(", ")
      : "Restaurant";

  const selectedSlot = useMemo(() => {
    return (
      availableSlots.find((slot) => slot.startTime === selectedSlotStartTime) ||
      null
    );
  }, [availableSlots, selectedSlotStartTime]);

  const selectedTable = useMemo(() => {
    return (
      selectedSlot?.availableTables.find(
        (table) => table.id === selectedTableId
      ) || null
    );
  }, [selectedSlot, selectedTableId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        calendarRef.current &&
        !calendarRef.current.contains(event.target as Node)
      ) {
        setCalendarOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    setAvailableSlots([]);
    setSelectedTableId("");
    setMessage(null);

    setSelectedSlotStartTime((currentValue) => {
      const existingOption = reservationTimeOptions.find(
        (option) => option.startTime === currentValue
      );

      if (existingOption) {
        return currentValue;
      }

      return reservationTimeOptions[0]?.startTime || "";
    });
  }, [reservationTimeOptions]);

  useEffect(() => {
    if (restaurant.menuItems.length === 0) {
      setSelectedMenuItems([]);
      return;
    }

    setSelectedMenuItems((currentSelectedItems) => {
      const validSelectedItems = currentSelectedItems.filter(
        (selectedMenuItem) =>
          restaurant.menuItems.some(
            (menuItem) => menuItem.id === selectedMenuItem.menuItemId
          )
      );

      if (validSelectedItems.length > 0) {
        return validSelectedItems.map((item) => ({
          ...item,
          quantity: Math.max(1, item.quantity),
        }));
      }

      return [
        {
          menuItemId: restaurant.menuItems[0].id,
          quantity: 1,
        },
      ];
    });
  }, [restaurant.menuItems]);

  function clearTableSelection() {
    setAvailableSlots([]);
    setSelectedTableId("");
    setMessage(null);
  }

  function goToPreviousMonth() {
    setCalendarMonth((currentMonth) => {
      const previousMonth = new Date(currentMonth);
      previousMonth.setMonth(previousMonth.getMonth() - 1);

      return previousMonth;
    });
  }

  function goToNextMonth() {
    setCalendarMonth((currentMonth) => {
      const nextMonth = new Date(currentMonth);
      nextMonth.setMonth(nextMonth.getMonth() + 1);

      return nextMonth;
    });
  }

  function handleCalendarDateSelect(date: Date) {
    const selectedDateValue = formatDateInputValue(date);

    setReservationDate(selectedDateValue);
    setCalendarMonth(getCalendarMonthFromValue(selectedDateValue));
    setCalendarOpen(false);
    clearTableSelection();
  }

  function decreaseGuestCount() {
    setGuestCount((currentValue) => {
      const nextValue = currentValue - 1;

      return Math.max(restaurant.reservationMinGuests, nextValue);
    });

    clearTableSelection();
  }

  function increaseGuestCount() {
    setGuestCount((currentValue) => {
      const nextValue = currentValue + 1;

      if (restaurant.reservationMaxGuests) {
        return Math.min(restaurant.reservationMaxGuests, nextValue);
      }

      return nextValue;
    });

    clearTableSelection();
  }

  function isMenuItemSelected(menuItemId: string) {
    return selectedMenuItems.some(
      (selectedMenuItem) => selectedMenuItem.menuItemId === menuItemId
    );
  }

  function getSelectedMenuQuantity(menuItemId: string) {
    return (
      selectedMenuItems.find(
        (selectedMenuItem) => selectedMenuItem.menuItemId === menuItemId
      )?.quantity || 1
    );
  }

  function toggleMenuSelection(menuItemId: string) {
    setSelectedMenuItems((currentSelectedItems) => {
      const alreadySelected = currentSelectedItems.some(
        (selectedMenuItem) => selectedMenuItem.menuItemId === menuItemId
      );

      if (alreadySelected) {
        return currentSelectedItems.filter(
          (selectedMenuItem) => selectedMenuItem.menuItemId !== menuItemId
        );
      }

      return [
        ...currentSelectedItems,
        {
          menuItemId,
          quantity: 1,
        },
      ];
    });

    setMessage(null);
  }

  function decreaseMenuQuantity(menuItemId: string) {
    setSelectedMenuItems((currentSelectedItems) =>
      currentSelectedItems.map((selectedMenuItem) => {
        if (selectedMenuItem.menuItemId !== menuItemId) {
          return selectedMenuItem;
        }

        return {
          ...selectedMenuItem,
          quantity: Math.max(1, selectedMenuItem.quantity - 1),
        };
      })
    );
  }

  function increaseMenuQuantity(menuItemId: string) {
    setSelectedMenuItems((currentSelectedItems) =>
      currentSelectedItems.map((selectedMenuItem) => {
        if (selectedMenuItem.menuItemId !== menuItemId) {
          return selectedMenuItem;
        }

        return {
          ...selectedMenuItem,
          quantity: selectedMenuItem.quantity + 1,
        };
      })
    );
  }

  async function loadAvailableSlots() {
    if (!reservationDate) {
      setMessage({
        type: "error",
        text: "Please select a reservation date.",
      });

      return;
    }

    if (!selectedSlotStartTime) {
      setMessage({
        type: "error",
        text: "Please select a reservation time.",
      });

      return;
    }

    const selectedTimeOption = reservationTimeOptions.find(
      (option) => option.startTime === selectedSlotStartTime
    );

    if (!selectedTimeOption) {
      setMessage({
        type: "error",
        text: "The selected reservation time is not valid for this date.",
      });

      return;
    }

    setIsLoadingSlots(true);
    setMessage(null);
    setAvailableSlots([]);
    setSelectedTableId("");

    try {
      const response = await fetch(
        `/api/restaurants/${restaurant.id}/available-slots`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            date: reservationDate,
            guestCount,
            startTime: selectedTimeOption.startTime,
            endTime: selectedTimeOption.endTime,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "No available tables were found.");
      }

      const slots = Array.isArray(result.slots)
        ? (result.slots as AvailableRestaurantSlot[])
        : [];

      const selectedAvailableSlot = slots.find((slot) => {
        return String(slot.startTime).trim() === selectedTimeOption.startTime;
      });

      if (
        !selectedAvailableSlot ||
        selectedAvailableSlot.availableTables.length === 0
      ) {
        setMessage({
          type: "error",
          text: "No table is available for the selected date, time, and guest count.",
        });

        return;
      }

      setAvailableSlots([selectedAvailableSlot]);
      setSelectedTableId(selectedAvailableSlot.availableTables[0]?.id || "");

      setMessage({
        type: "success",
        text: "Available tables loaded successfully.",
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to load available tables.",
      });
    } finally {
      setIsLoadingSlots(false);
    }
  }

  function handleReservationCheckout() {
    if (restaurant.menuItems.length > 0 && selectedMenuEntries.length === 0) {
      setMessage({
        type: "error",
        text: "Please select at least one menu item before continuing.",
      });

      return;
    }

    if (!selectedSlot) {
      setMessage({
        type: "error",
        text: "Please check available tables before continuing.",
      });

      return;
    }

    if (!selectedTable) {
      setMessage({
        type: "error",
        text: "Please select an available table.",
      });

      return;
    }

    const checkoutMenuItems = selectedMenuEntries.map((entry) => ({
      id: entry.menuItem.id,
      name: entry.menuItem.name,
      price: entry.menuItem.price,
      currency: entry.menuItem.currency,
      quantity: entry.quantity,
      totalPrice: entry.lineTotal,
      image: entry.menuItem.image ? getMenuImage(entry.menuItem) : "",
    }));

    const checkoutParams = new URLSearchParams({
      checkoutType: "restaurant-reservation",
      restaurantId: restaurant.id,
      restaurantSlug: restaurant.slug,
      restaurantName: restaurant.name,
      reservationDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      slotLabel: selectedSlot.label,
      tableId: selectedTable.id,
      tableNumber: selectedTable.tableNumber,
      tableCapacity: String(selectedTable.capacity),
      guests: String(guestCount),
      slotMinutes: String(restaurant.reservationSlotMinutes),
      bufferMinutes: String(restaurant.reservationBufferMinutes),
      amount: selectedReservationAmount,
      currency: selectedReservationCurrency,
      image: firstSelectedMenuItem?.image
        ? getMenuImage(firstSelectedMenuItem)
        : selectedImage,
      menuItems: JSON.stringify(checkoutMenuItems),
      menuItemIds: selectedMenuEntries
        .map((entry) => entry.menuItem.id)
        .join(","),
      menuItemNames: selectedMenuEntries
        .map((entry) => entry.menuItem.name)
        .join(", "),
      menuItemId: firstSelectedMenuItem?.id || "",
      menuItemName: firstSelectedMenuItem?.name || "",
      menuItemPrice: firstSelectedMenuItem?.price || "",
      menuItemCurrency: firstSelectedMenuItem?.currency || "",
      menuItemQuantity:
        selectedMenuEntries.length > 0 ? String(selectedMenuTotalQuantity) : "",
      menuItemUnitPrice:
        selectedMenuEntries.length === 1
          ? firstSelectedMenuItem?.price || ""
          : "",
      menuItemTotalPrice:
        selectedMenuEntries.length > 0 ? selectedReservationAmount : "",
    });

    router.push(`/checkout?${checkoutParams.toString()}`);
  }

  return (
    <main className="bg-white text-[#111111]">
      <div className="mx-auto max-w-[1120px] px-4 pb-10 pt-6 md:px-6 lg:px-0">
        <div className="mb-5 flex items-center gap-3 text-sm text-[#2e2e2e]">
          <Link href="/" className="text-[#111111] hover:underline">
            Home
          </Link>
          <span className="text-[#b5b5b5]">|</span>
          <Link href="/restaurants" className="text-[#111111] hover:underline">
            Restaurants
          </Link>
        </div>

        <section className="grid grid-cols-1 gap-9 lg:grid-cols-[500px_1fr]">
          <div>
            <div className="flex gap-4">
              <div className="flex w-[74px] shrink-0 flex-col gap-3">
                {imageGallery.slice(0, 5).map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setSelectedImage(image)}
                    className={`h-[74px] overflow-hidden rounded-[10px] border bg-[#f5f5f5] transition ${
                      selectedImage === image
                        ? "border-[#111111]"
                        : "border-transparent hover:border-[#b5b5b5]"
                    }`}
                  >
                    <img
                      src={image}
                      alt={`${restaurant.name} thumbnail ${index + 1}`}
                      className="h-full w-full object-cover"
                      onError={(event) => {
                        event.currentTarget.src = fallbackImage;
                      }}
                    />
                  </button>
                ))}
              </div>

              <div className="h-[370px] flex-1 overflow-hidden rounded-[20px] bg-[#f4f1ec]">
                <img
                  src={selectedImage}
                  alt={restaurant.name}
                  className="h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.src = fallbackImage;
                  }}
                />
              </div>
            </div>

            <div className="mt-6 rounded-[18px] bg-[#f0f2ff] px-6 py-5">
              <h3 className="font-heading text-lg text-[#111111]">
                PAYMENT & SECURITY
              </h3>

              <div className="mt-4 flex flex-wrap gap-2">
                {paymentMethods.map((method) => (
                  <span
                    key={method}
                    className="rounded bg-white px-2 py-1 text-[10px] font-bold text-[#3057a6] shadow-sm"
                  >
                    {method}
                  </span>
                ))}
              </div>

              <p className="mt-4 text-sm leading-6 text-[#666666]">
                Your payment information is processed securely. We do not store
                credit card details or have access to your credit card
                information.
              </p>
            </div>
          </div>

          <div className="pt-1">
            <h1 className="font-heading text-[38px] leading-tight text-[#111111] md:text-[44px]">
              {restaurant.name.toUpperCase()}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#777777]">
              <span>Sold by:</span>
              <span className="font-medium text-[#2454a6] underline">
                {restaurant.vendor?.businessName || "OREYA Partner"}
              </span>
              <span>|</span>
              <span>Type:</span>
              <Link
                href="/restaurants"
                className="font-medium text-[#2454a6] underline"
              >
                Restaurants
              </Link>
            </div>

            <p className="mt-3 text-[28px] font-semibold text-[#111111]">
              {formatCurrency(
                selectedReservationCurrency,
                selectedReservationAmount
              )}
            </p>

            {selectedMenuEntries.length > 0 ? (
              <p className="mt-1 text-sm text-[#777777]">
                Selected menu:{" "}
                <span className="font-medium text-[#111111]">
                  {selectedMenuSummary}
                </span>
              </p>
            ) : null}

            <a
              href={getDirectionsUrl(restaurant)}
              target="_blank"
              rel="noreferrer"
              className="mt-6 flex items-center gap-4 rounded-[10px] border border-[#e5e5e5] px-5 py-4 transition hover:border-[#111111]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded border border-[#d8d8d8] text-xl">
                🚌
              </span>
              <span>
                <span className="block text-base font-semibold text-[#111111]">
                  Get Directions
                </span>
                <span className="text-sm text-[#8a8a8a]">
                  Tap to open location in Maps
                </span>
              </span>
            </a>

            <p className="mt-6 text-[15px] leading-7 text-[#666666]">
              {restaurant.description ||
                restaurant.shortDescription ||
                "Explore a curated restaurant experience with comfortable seating, warm hospitality, and table reservation support."}
            </p>

            {restaurant.menuItems.length > 0 ? (
              <div className="mt-7">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-lg uppercase text-[#111111]">
                      Select Menu
                    </h3>
                    <p className="mt-1 text-sm text-[#777777]">
                      Select one or more menu items. Checkout price will update
                      based on selected items and quantities.
                    </p>
                  </div>

                  <span className="rounded-full bg-[#f4f1ec] px-3 py-1 text-xs font-medium text-[#666666]">
                    {restaurant.menuItems.length} options
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {restaurant.menuItems.map((menuItem) => {
                    const isSelected = isMenuItemSelected(menuItem.id);
                    const menuImage = getMenuImage(menuItem);
                    const quantity = getSelectedMenuQuantity(menuItem.id);
                    const menuTotalAmount = isSelected
                      ? getMenuLineTotal(menuItem, quantity)
                      : menuItem.price;

                    return (
                      <div
                        key={menuItem.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleMenuSelection(menuItem.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            toggleMenuSelection(menuItem.id);
                          }
                        }}
                        className={`w-full cursor-pointer rounded-[18px] border p-3 text-left transition ${
                          isSelected
                            ? "border-black bg-[#fafafa] shadow-sm"
                            : "border-[#e5e5e5] bg-white hover:border-black"
                        }`}
                      >
                        <div className="flex gap-3">
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[14px] bg-[#f4f1ec]">
                            <img
                              src={menuImage}
                              alt={menuItem.name}
                              className="h-full w-full object-cover"
                              onError={(event) => {
                                event.currentTarget.src = fallbackImage;
                              }}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-semibold text-[#111111]">
                                  {menuItem.name}
                                </p>

                                {menuItem.description ? (
                                  <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#777777]">
                                    {menuItem.description}
                                  </p>
                                ) : (
                                  <p className="mt-1 text-sm text-[#999999]">
                                    Menu package details not added.
                                  </p>
                                )}
                              </div>

                              <div className="shrink-0 text-right">
                                <p className="text-sm font-semibold text-[#111111]">
                                  {formatCurrency(
                                    menuItem.currency,
                                    menuTotalAmount
                                  )}
                                </p>

                                {isSelected ? (
                                  <p className="mt-1 text-xs text-[#777777]">
                                    {formatCurrency(
                                      menuItem.currency,
                                      menuItem.price
                                    )}{" "}
                                    × {quantity}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onClick={(event) => event.stopPropagation()}
                                  onChange={() =>
                                    toggleMenuSelection(menuItem.id)
                                  }
                                  className="h-4 w-4 rounded border-[#cccccc] text-black focus:ring-black"
                                  aria-label={`Select ${menuItem.name}`}
                                />

                                {isSelected ? (
                                  <span className="text-xs font-medium uppercase tracking-wide text-black">
                                    Selected
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium uppercase tracking-wide text-[#999999]">
                                    Select
                                  </span>
                                )}
                              </div>

                              {isSelected ? (
                                <div
                                  className="flex items-center overflow-hidden rounded-full border border-[#dddddd] bg-white"
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      decreaseMenuQuantity(menuItem.id)
                                    }
                                    className="flex h-9 w-10 items-center justify-center text-lg font-semibold text-[#111111] transition hover:bg-[#f5f5f5]"
                                    aria-label={`Decrease ${menuItem.name} quantity`}
                                  >
                                    −
                                  </button>

                                  <span className="min-w-[36px] text-center text-sm font-semibold text-[#111111]">
                                    {quantity}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      increaseMenuQuantity(menuItem.id)
                                    }
                                    className="flex h-9 w-10 items-center justify-center text-lg font-semibold text-[#111111] transition hover:bg-[#f5f5f5]"
                                    aria-label={`Increase ${menuItem.name} quantity`}
                                  >
                                    +
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-7 rounded-[14px] border border-[#e5e5e5] bg-[#fafafa] px-4 py-3 text-sm text-[#777777]">
                No menu package has been added for this restaurant. Checkout
                will use the restaurant base price.
              </div>
            )}

            <div className="mt-6 rounded-[10px] border border-[#dedede] px-5 py-4">
              <h3 className="font-heading text-lg text-[#111111]">
                TABLE RESERVATION OFFER
              </h3>

              <p className="mt-1 text-sm text-[#777777]">
                Reserve a table with {restaurant.reservationSlotMinutes} minute
                slots. Buffer time is {restaurant.reservationBufferMinutes}{" "}
                minutes between reservations.
              </p>
            </div>

            <div className="mt-5">
              <p className="text-sm">
                <span className="font-semibold">Promotions:</span>{" "}
                <span className="text-[#777777]">Table Reservation</span>
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  "Reservation",
                  `${restaurant.reservationSlotMinutes} Min Slot`,
                  `${restaurant.reservationBufferMinutes} Min Buffer`,
                  `${restaurant.reservationAdvanceDays} Days Advance`,
                  restaurant.allowSameDayReservation
                    ? "Same-Day Allowed"
                    : "Same-Day Closed",
                ].map((item, index) => (
                  <span
                    key={item}
                    className={`rounded-full border px-5 py-2 text-sm ${
                      index === 0
                        ? "border-black bg-black text-white"
                        : "border-black bg-white text-black"
                    }`}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-7 space-y-4">
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                <div ref={calendarRef}>
                  <label className="mb-1.5 block text-sm font-medium text-[#111111]">
                    Reservation Date
                  </label>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarOpen((currentValue) => !currentValue)
                      }
                      className="flex h-11 w-full items-center justify-between rounded-full border border-[#dddddd] bg-white px-4 text-left text-sm text-[#111111] outline-none transition hover:border-black focus:border-black"
                    >
                      <span>{formatDisplayDate(reservationDate)}</span>
                      <CalendarDays size={18} className="text-[#777777]" />
                    </button>

                    {calendarOpen ? (
                      <div className="absolute left-0 top-[52px] z-50 w-[330px] max-w-[calc(100vw-2rem)] rounded-[24px] border border-[#e5e5e5] bg-white p-4 shadow-[0_24px_60px_rgba(0,0,0,0.16)]">
                        <div className="mb-4 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={goToPreviousMonth}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e5e5e5] text-[#111111] transition hover:bg-[#f5f5f5]"
                            aria-label="Previous month"
                          >
                            <ChevronLeft size={18} />
                          </button>

                          <div className="text-center">
                            <p className="font-heading text-lg text-[#111111]">
                              {calendarMonth.toLocaleDateString("en-IN", {
                                month: "long",
                                year: "numeric",
                              })}
                            </p>
                            <p className="text-xs text-[#777777]">
                              Select your reservation date
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={goToNextMonth}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e5e5e5] text-[#111111] transition hover:bg-[#f5f5f5]"
                            aria-label="Next month"
                          >
                            <ChevronRight size={18} />
                          </button>
                        </div>

                        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-[#999999]">
                          {calendarWeekDays.map((day) => (
                            <span key={day}>{day}</span>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                          {calendarDays.map((date, index) => {
                            if (!date) {
                              return (
                                <div key={`empty-${index}`} className="h-10" />
                              );
                            }

                            const dateValue = formatDateInputValue(date);
                            const isSelected = reservationDate === dateValue;

                            const currentDate = new Date(date);
                            currentDate.setHours(0, 0, 0, 0);

                            const isToday =
                              dateValue === formatDateInputValue(new Date());

                            const isDisabled =
                              currentDate < minimumReservationDate ||
                              currentDate > maximumReservationDate;

                            return (
                              <button
                                key={dateValue}
                                type="button"
                                disabled={isDisabled}
                                onClick={() => handleCalendarDateSelect(date)}
                                className={`flex h-10 items-center justify-center rounded-full text-sm transition ${
                                  isSelected
                                    ? "bg-black text-white shadow-md"
                                    : isDisabled
                                      ? "cursor-not-allowed text-[#d0d0d0]"
                                      : isToday
                                        ? "border border-black text-black hover:bg-[#f5f5f5]"
                                        : "text-[#111111] hover:bg-[#f5f5f5]"
                                }`}
                              >
                                {date.getDate()}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#111111]">
                    Available Time
                  </label>

                  <select
                    value={selectedSlotStartTime}
                    onChange={(event) => {
                      setSelectedSlotStartTime(event.target.value);
                      clearTableSelection();
                    }}
                    className="h-11 w-full rounded-full border border-[#dddddd] px-4 text-sm outline-none focus:border-black"
                  >
                    {reservationTimeOptions.length > 0 ? (
                      reservationTimeOptions.map((option) => (
                        <option key={option.startTime} value={option.startTime}>
                          {option.label}
                        </option>
                      ))
                    ) : (
                      <option value="">No time available</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#111111]">
                    Guests
                  </label>

                  <div className="flex h-11 items-center justify-between rounded-full border border-[#dddddd] px-4">
                    <button
                      type="button"
                      onClick={decreaseGuestCount}
                      className="text-xl leading-none"
                    >
                      −
                    </button>

                    <span className="text-sm font-medium">{guestCount}</span>

                    <button
                      type="button"
                      onClick={increaseGuestCount}
                      className="text-xl leading-none"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={loadAvailableSlots}
                disabled={
                  isLoadingSlots ||
                  !restaurant.isTableReservationAvailable ||
                  !selectedSlotStartTime
                }
                className="h-12 w-full rounded-full bg-[#ececec] text-sm font-semibold text-black transition hover:bg-[#dedede] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoadingSlots ? "Checking Tables..." : "Check Available Slots"}
              </button>

              {availableSlots.length > 0 ? (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#111111]">
                      Available Table
                    </label>

                    <select
                      value={selectedTableId}
                      onChange={(event) =>
                        setSelectedTableId(event.target.value)
                      }
                      className="h-11 w-full rounded-full border border-[#dddddd] px-4 text-sm outline-none focus:border-black"
                    >
                      {availableSlots[0]?.availableTables.map((table) => (
                        <option key={table.id} value={table.id}>
                          Table {table.tableNumber} · {table.capacity} guests
                          {table.seatingArea ? ` · ${table.seatingArea}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleReservationCheckout}
                    disabled={!selectedTable}
                    className="h-12 w-full rounded-full bg-black text-sm font-semibold text-white transition hover:bg-[#222222] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reserve It Now ·{" "}
                    {formatCurrency(
                      selectedReservationCurrency,
                      selectedReservationAmount
                    )}
                  </button>
                </div>
              ) : null}

              {message ? (
                <div
                  className={`rounded-[14px] px-4 py-3 text-sm ${
                    message.type === "success"
                      ? "bg-green-50 text-green-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {message.text}
                </div>
              ) : null}
            </div>

            <div className="mt-6 flex items-center gap-3 text-sm">
              <span>Share:</span>
              <button className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dddddd] font-semibold">
                f
              </button>
              <button className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dddddd] font-semibold">
                𝕏
              </button>
            </div>
          </div>
        </section>

        <section className="mt-20">
          <div className="flex flex-wrap items-center border-b border-[#d8d8d8]">
            {tabItems.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedTab(tab)}
                className={`mr-12 pb-3 font-heading text-[22px] uppercase tracking-wide transition ${
                  selectedTab === tab
                    ? "border-b-2 border-black text-black"
                    : "border-b-2 border-transparent text-[#b6b6b6]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {selectedTab === "SPECIFICATIONS" ? (
            <div className="grid grid-cols-1 gap-16 py-10 lg:grid-cols-2">
              <div className="overflow-hidden rounded-[18px] bg-[#f4f1ec]">
                <img
                  src={selectedImage}
                  alt={restaurant.name}
                  className="h-[360px] w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.src = fallbackImage;
                  }}
                />
              </div>

              <div>
                <h2 className="font-heading text-2xl uppercase text-[#111111]">
                  {restaurant.name}
                </h2>

                <div className="mt-5 space-y-5 text-[15px] leading-7 text-[#666666]">
                  <p>
                    {restaurant.description ||
                      restaurant.shortDescription ||
                      "This restaurant offers a curated dining experience with comfortable seating, convenient table reservation, and warm hospitality."}
                  </p>

                  <p>
                    Cuisine type: {cuisineLabel}. Reservation slot duration is{" "}
                    {restaurant.reservationSlotMinutes} minutes with{" "}
                    {restaurant.reservationBufferMinutes} minutes buffer time.
                  </p>

                  <p>
                    Guests can reserve tables for{" "}
                    {restaurant.reservationMinGuests}
                    {restaurant.reservationMaxGuests
                      ? ` to ${restaurant.reservationMaxGuests}`
                      : "+"}{" "}
                    guests depending on table availability.
                  </p>

                  {restaurant.menuItems.length > 0 ? (
                    <p>
                      Menu packages available:{" "}
                      {restaurant.menuItems.map((item) => item.name).join(", ")}
                      .
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {selectedTab === "EXCHANGES AND REFUNDS" ? (
            <div className="grid grid-cols-1 gap-16 py-10 lg:grid-cols-2">
              <div className="overflow-hidden rounded-[18px] bg-[#f4f1ec]">
                <img
                  src={selectedImage}
                  alt={restaurant.name}
                  className="h-[360px] w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.src = fallbackImage;
                  }}
                />
              </div>

              <div>
                <h2 className="font-heading text-2xl uppercase text-[#111111]">
                  Our Reservation Policy
                </h2>

                <div className="mt-5 space-y-5 text-[15px] leading-7 text-[#666666]">
                  <p>
                    Reservations are subject to table availability, restaurant
                    operating hours, selected menu packages, and confirmation
                    rules configured by the restaurant.
                  </p>

                  <p>
                    {restaurant.reservationCancellationNote ||
                      "Please contact the restaurant if you need to cancel or modify your reservation. Final cancellation acceptance depends on the restaurant policy."}
                  </p>

                  <p>
                    Same-day reservation is{" "}
                    {restaurant.allowSameDayReservation
                      ? "available"
                      : "not available"}{" "}
                    for this restaurant.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {selectedTab === "CUSTOMER REVIEWS" ? (
            <div className="py-12 text-center">
              <h2 className="font-heading text-2xl uppercase text-[#111111]">
                Customer Reviews
              </h2>

              <div className="mx-auto mt-8 flex max-w-[560px] flex-col items-center justify-center gap-6 md:flex-row">
                <div className="text-center">
                  <p className="text-xl tracking-widest">☆☆☆☆☆</p>
                  <p className="mt-1 text-sm text-[#777777]">
                    Be the first to write a review
                  </p>
                </div>

                <div className="hidden h-16 w-px bg-[#dddddd] md:block" />

                <button className="w-[220px] bg-[#333333] px-8 py-3 text-sm font-semibold text-white">
                  Write a review
                </button>
              </div>
            </div>
          ) : null}

          {selectedTab === "ABOUT BRAND" ? (
            <div className="grid grid-cols-1 gap-16 py-10 lg:grid-cols-2">
              <div className="overflow-hidden rounded-[18px] bg-[#f4f1ec]">
                <img
                  src={selectedImage}
                  alt={restaurant.vendor?.businessName || restaurant.name}
                  className="h-[360px] w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.src = fallbackImage;
                  }}
                />
              </div>

              <div>
                <h2 className="font-heading text-2xl uppercase text-[#111111]">
                  {restaurant.vendor?.businessName || restaurant.name}
                </h2>

                <div className="mt-5 space-y-5 text-[15px] leading-7 text-[#666666]">
                  <p>
                    {restaurant.vendor?.businessName || restaurant.name} offers
                    a trusted dining experience through OREYA with table
                    reservation support, clear information, and convenient
                    customer access.
                  </p>

                  <p>
                    Located at {getRestaurantLocation(restaurant)}, this
                    restaurant is listed under the Restaurants category and can
                    be reserved based on available operating hours, menu
                    packages, and table capacity.
                  </p>

                  {restaurant.website ? (
                    <p>
                      Website:{" "}
                      <a
                        href={restaurant.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#2454a6] underline"
                      >
                        {restaurant.website}
                      </a>
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}