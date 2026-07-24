"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";

type VendorServiceOption = {
  id: string;
  title: string;
  status: string;
  duration?: number | null;
};

type AppointmentSlotFormProps = {
  services: VendorServiceOption[];
};

type SlotApiResponse = {
  success?: boolean;
  message?: string;
};

function convertTimeToMinutes(value: string): number {
  if (!value) {
    return 0;
  }

  const [hours, minutes] = value.split(":").map(Number);

  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return 0;
  }

  return hours * 60 + minutes;
}

function formatDuration(totalMinutes: number): string {
  if (totalMinutes <= 0) {
    return "0 minutes";
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const formattedHours =
    hours > 0 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "";

  const formattedMinutes =
    minutes > 0 ? `${minutes} ${minutes === 1 ? "minute" : "minutes"}` : "";

  return [formattedHours, formattedMinutes].filter(Boolean).join(" ");
}

function getCurrentDate(): string {
  const currentDate = new Date();
  const timezoneOffset = currentDate.getTimezoneOffset() * 60_000;

  return new Date(currentDate.getTime() - timezoneOffset)
    .toISOString()
    .split("T")[0];
}

export default function AppointmentSlotForm({
  services,
}: AppointmentSlotFormProps) {
  const router = useRouter();

  const activeServices = useMemo(
    () => services.filter((service) => service.status !== "INACTIVE"),
    [services]
  );

  const [serviceId, setServiceId] = useState(activeServices[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [capacity, setCapacity] = useState("1");
  const [note, setNote] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const minimumDate = useMemo(() => getCurrentDate(), []);

  const durationMinutes = useMemo(() => {
    if (!startTime || !endTime) {
      return 0;
    }

    const startMinutes = convertTimeToMinutes(startTime);
    const endMinutes = convertTimeToMinutes(endTime);

    if (endMinutes <= startMinutes) {
      return 0;
    }

    return endMinutes - startMinutes;
  }, [startTime, endTime]);

  const selectedService = useMemo(
    () => activeServices.find((service) => service.id === serviceId),
    [activeServices, serviceId]
  );

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");

    if (!serviceId) {
      setErrorMessage("Please select a service.");
      return;
    }

    if (!date) {
      setErrorMessage("Please select an appointment date.");
      return;
    }

    if (date < minimumDate) {
      setErrorMessage("The appointment date cannot be in the past.");
      return;
    }

    if (!startTime || !endTime) {
      setErrorMessage("Please select both the start time and end time.");
      return;
    }

    if (durationMinutes <= 0) {
      setErrorMessage("The end time must be later than the start time.");
      return;
    }

    const numericCapacity = Number(capacity);

    if (
      !Number.isInteger(numericCapacity) ||
      numericCapacity < 1
    ) {
      setErrorMessage("Capacity must be a whole number greater than zero.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/vendor/appointment-slots", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          serviceId,
          date,
          startTime,
          endTime,
          capacity: numericCapacity,
          note: note.trim(),
          isActive,
        }),
      });

      let data: SlotApiResponse = {};

      try {
        data = (await response.json()) as SlotApiResponse;
      } catch {
        data = {};
      }

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        setErrorMessage(
          data.message ||
            "The appointment slot could not be created. Please try again."
        );
        return;
      }

      setSuccessMessage(
        data.message || "The appointment slot was created successfully."
      );

      setDate("");
      setStartTime("");
      setEndTime("");
      setCapacity("1");
      setNote("");
      setIsActive(true);

      router.refresh();
    } catch (error) {
      console.error("CREATE_APPOINTMENT_SLOT_ERROR", error);

      setErrorMessage(
        "An unexpected error occurred while creating the appointment slot."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-[28px] border border-gray-200 bg-white p-6">
      <div className="mb-6">
        <h2 className="font-heading text-2xl uppercase text-black">
          Add Appointment Slot
        </h2>

        <p className="mt-2 text-sm text-gray-500">
          Select a service, appointment date, start time, and end time.
        </p>
      </div>

      {successMessage && (
        <div
          className="mb-5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          role="status"
        >
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div
          className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {activeServices.length === 0 ? (
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 px-4 py-4 text-sm text-yellow-800">
          You must create an active service before creating an appointment
          slot.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="appointment-service"
              className="mb-2 block text-sm font-medium text-black"
            >
              Service
            </label>

            <select
              id="appointment-service"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none transition focus:border-black"
              required
              disabled={loading}
            >
              {activeServices.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.title}
                  {service.duration
                    ? ` — ${formatDuration(service.duration)}`
                    : ""}
                </option>
              ))}
            </select>
          </div>

          {selectedService?.duration ? (
            <div className="rounded-2xl border border-gray-200 bg-gray-50 px-5 py-4">
              <p className="text-sm text-gray-500">
                Standard Service Duration
              </p>

              <p className="mt-1 font-semibold text-black">
                {formatDuration(selectedService.duration)}
              </p>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="appointment-date"
              className="mb-2 block text-sm font-medium text-black"
            >
              Appointment Date
            </label>

            <input
              id="appointment-date"
              type="date"
              min={minimumDate}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none transition focus:border-black"
              required
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="appointment-start-time"
                className="mb-2 block text-sm font-medium text-black"
              >
                Start Time
              </label>

              <input
                id="appointment-start-time"
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none transition focus:border-black"
                required
                disabled={loading}
              />
            </div>

            <div>
              <label
                htmlFor="appointment-end-time"
                className="mb-2 block text-sm font-medium text-black"
              >
                End Time
              </label>

              <input
                id="appointment-end-time"
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none transition focus:border-black"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-gray-50 px-5 py-4">
            <p className="text-sm text-gray-500">
              Calculated Slot Duration
            </p>

            <p className="mt-1 text-lg font-semibold text-black">
              {formatDuration(durationMinutes)}
            </p>

            {startTime && endTime && durationMinutes === 0 && (
              <p className="mt-2 text-xs text-red-600">
                The end time must be later than the start time.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="appointment-capacity"
              className="mb-2 block text-sm font-medium text-black"
            >
              Capacity
            </label>

            <input
              id="appointment-capacity"
              type="number"
              min="1"
              step="1"
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              className="w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none transition focus:border-black"
              required
              disabled={loading}
            />

            <p className="mt-2 text-xs text-gray-500">
              Specify the maximum number of bookings allowed for this slot.
            </p>
          </div>

          <div>
            <label
              htmlFor="appointment-note"
              className="mb-2 block text-sm font-medium text-black"
            >
              Slot Note
            </label>

            <textarea
              id="appointment-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Example: Please arrive 10 minutes before your appointment."
              maxLength={500}
              className="min-h-[100px] w-full resize-y rounded-2xl border border-gray-200 px-5 py-4 text-sm outline-none transition focus:border-black"
              disabled={loading}
            />

            <p className="mt-2 text-right text-xs text-gray-400">
              {note.length}/500
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-gray-200 px-5 py-4 text-sm text-black">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-4 w-4 cursor-pointer accent-black"
              disabled={loading}
            />

            <span>Make this appointment slot active</span>
          </label>

          <button
            type="submit"
            disabled={
              loading ||
              !serviceId ||
              !date ||
              !startTime ||
              !endTime ||
              durationMinutes <= 0 ||
              Number(capacity) < 1
            }
            className="w-full rounded-full bg-black py-4 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating Appointment Slot..." : "Create Appointment Slot"}
          </button>
        </form>
      )}
    </div>
  );
}