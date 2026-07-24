"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type AvailableAppointmentSlot = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number | null;
  capacity: number;
  bookedCount: number;
  note: string | null;
};

type ServiceBookingFormProps = {
  serviceId: string;
  serviceTitle: string;
  price: number;
  currency: string;
  slots: AvailableAppointmentSlot[];
};

type BookingApiResponse = {
  success?: boolean;
  message?: string;
};

function formatDateLabel(dateValue: string) {
  return new Date(dateValue).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getDateKey(dateValue: string) {
  return dateValue.slice(0, 10);
}

export default function ServiceBookingForm({
  serviceId,
  serviceTitle,
  price,
  currency,
  slots,
}: ServiceBookingFormProps) {
  const router = useRouter();

  const availableDateKeys = useMemo(() => {
    return Array.from(new Set(slots.map((slot) => getDateKey(slot.date))));
  }, [slots]);

  const [selectedDate, setSelectedDate] = useState(availableDateKeys[0] || "");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [loading, setLoading] = useState(false);

  const slotsForSelectedDate = slots.filter(
    (slot) => getDateKey(slot.date) === selectedDate
  );

  async function bookAppointment() {
    if (!selectedSlotId) {
      alert("Please select appointment time slot.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          serviceId,
          slotId: selectedSlotId,
          customerNote,
        }),
      });

      const data: BookingApiResponse = await response.json();

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        alert(data.message || "Booking create nahi hui.");
        return;
      }

      alert(data.message || "Booking created successfully.");
      router.push("/customer");
      router.refresh();
    } catch (error) {
      console.error("CREATE_BOOKING_ERROR", error);
      alert("Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-8 rounded-[24px] border border-gray-200 p-6">
      <h2 className="font-heading text-2xl uppercase">Book Appointment</h2>

      <p className="mt-2 text-sm text-gray-500">
        {serviceTitle} ke liye available date aur time select karo.
      </p>

      <p className="mt-4 text-lg font-semibold">
        {currency} {price.toFixed(2)}
      </p>

      {slots.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-yellow-200 bg-yellow-50 p-5 text-sm text-yellow-800">
          No appointment slots available for this service.
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium">
              Select Date
            </label>

            <select
              value={selectedDate}
              onChange={(event) => {
                setSelectedDate(event.target.value);
                setSelectedSlotId("");
              }}
              className="w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none focus:border-black"
            >
              {availableDateKeys.map((dateKey) => (
                <option key={dateKey} value={dateKey}>
                  {formatDateLabel(dateKey)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="mb-3 text-sm font-medium">Available Time Slots</p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {slotsForSelectedDate.map((slot) => {
                const isSelected = selectedSlotId === slot.id;
                const availableCount = Math.max(
                  slot.capacity - slot.bookedCount,
                  0
                );

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={
                      isSelected
                        ? "rounded-2xl border border-black bg-black p-4 text-left text-white"
                        : "rounded-2xl border border-gray-200 bg-white p-4 text-left text-black hover:border-black"
                    }
                  >
                    <p className="text-sm font-semibold">
                      {slot.startTime} - {slot.endTime}
                    </p>

                    <p
                      className={
                        isSelected
                          ? "mt-1 text-xs text-white/70"
                          : "mt-1 text-xs text-gray-500"
                      }
                    >
                      Duration: {slot.durationMinutes ?? 0} minutes
                    </p>

                    <p
                      className={
                        isSelected
                          ? "mt-1 text-xs text-white/70"
                          : "mt-1 text-xs text-gray-500"
                      }
                    >
                      Available seats: {availableCount}
                    </p>

                    {slot.note && (
                      <p
                        className={
                          isSelected
                            ? "mt-2 text-xs text-white/70"
                            : "mt-2 text-xs text-gray-500"
                        }
                      >
                        {slot.note}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Customer Note
            </label>

            <textarea
              value={customerNote}
              onChange={(event) => setCustomerNote(event.target.value)}
              placeholder="Any special request..."
              className="min-h-[90px] w-full rounded-2xl border border-gray-200 px-5 py-4 text-sm outline-none focus:border-black"
            />
          </div>

          <button
            type="button"
            onClick={bookAppointment}
            disabled={loading}
            className="w-full rounded-full bg-black py-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Booking Appointment..." : "Book Appointment"}
          </button>
        </div>
      )}
    </div>
  );
}