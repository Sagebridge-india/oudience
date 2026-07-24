"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ImagePlus,
  Loader2,
  MapPin,
  Trash2,
  UploadCloud,
} from "lucide-react";

type RestaurantFormData = {
  id?: string;
  name?: string;
  description?: string | null;
  shortDescription?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logo?: string | null;
  coverImage?: string | null;
  images?: string[];
  cuisineTypes?: string[];
  priceForTwo?: number | string | null;
  currency?: string | null;
  address?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  area?: string | null;
  zipCode?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  isTableReservationAvailable?: boolean;
  reservationSlotMinutes?: number | string | null;
  reservationBufferMinutes?: number | string | null;
  reservationAdvanceDays?: number | string | null;
  reservationNoticeMinutes?: number | string | null;
  reservationMinGuests?: number | string | null;
  reservationMaxGuests?: number | string | null;
  reservationAutoConfirm?: boolean;
  allowSameDayReservation?: boolean;
  allowGuestReservation?: boolean;
  reservationTerms?: string | null;
  reservationCancellationNote?: string | null;
  status?: string;
};

type RestaurantFormProps = {
  mode: "create" | "edit";
  initialData?: RestaurantFormData | null;
};

function getImageList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function hasValidCoordinates(latitude: string, longitude: string) {
  if (!latitude || !longitude) {
    return false;
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return false;
  }

  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function getGoogleMapEmbedUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
}

function getGoogleMapOpenUrl(latitude: string, longitude: string) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

function getPositiveNumber(value: string, fallback: number) {
  const numberValue = Number(value);

  if (Number.isNaN(numberValue) || numberValue < 0) {
    return fallback;
  }

  return numberValue;
}

function getNullablePositiveNumber(value: string) {
  if (!value.trim()) {
    return null;
  }

  const numberValue = Number(value);

  if (Number.isNaN(numberValue) || numberValue < 0) {
    return null;
  }

  return numberValue;
}

export default function RestaurantForm({
  mode,
  initialData,
}: RestaurantFormProps) {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");

  const [form, setForm] = useState({
    name: initialData?.name || "",
    shortDescription: initialData?.shortDescription || "",
    description: initialData?.description || "",

    phone: initialData?.phone || "",
    email: initialData?.email || "",
    website: initialData?.website || "",

    logo: initialData?.logo || "",
    coverImage: initialData?.coverImage || "",
    images: initialData?.images?.join(", ") || "",

    cuisineTypes: initialData?.cuisineTypes?.join(", ") || "",

    priceForTwo: initialData?.priceForTwo ? String(initialData.priceForTwo) : "",
    currency: initialData?.currency || "AED",

    address: initialData?.address || "",
    addressLine1: initialData?.addressLine1 || "",
    addressLine2: initialData?.addressLine2 || "",
    country: initialData?.country || "",
    state: initialData?.state || "",
    city: initialData?.city || "",
    area: initialData?.area || "",
    zipCode: initialData?.zipCode || "",

    latitude: initialData?.latitude ? String(initialData.latitude) : "",
    longitude: initialData?.longitude ? String(initialData.longitude) : "",

    isTableReservationAvailable:
      initialData?.isTableReservationAvailable ?? true,

    reservationSlotMinutes: initialData?.reservationSlotMinutes
      ? String(initialData.reservationSlotMinutes)
      : "60",
    reservationBufferMinutes:
      initialData?.reservationBufferMinutes !== undefined &&
      initialData?.reservationBufferMinutes !== null
        ? String(initialData.reservationBufferMinutes)
        : "0",
    reservationAdvanceDays: initialData?.reservationAdvanceDays
      ? String(initialData.reservationAdvanceDays)
      : "30",
    reservationNoticeMinutes: initialData?.reservationNoticeMinutes
      ? String(initialData.reservationNoticeMinutes)
      : "60",
    reservationMinGuests: initialData?.reservationMinGuests
      ? String(initialData.reservationMinGuests)
      : "1",
    reservationMaxGuests:
      initialData?.reservationMaxGuests !== undefined &&
      initialData?.reservationMaxGuests !== null
        ? String(initialData.reservationMaxGuests)
        : "",
    reservationAutoConfirm: initialData?.reservationAutoConfirm ?? false,
    allowSameDayReservation: initialData?.allowSameDayReservation ?? true,
    allowGuestReservation: initialData?.allowGuestReservation ?? false,
    reservationTerms: initialData?.reservationTerms || "",
    reservationCancellationNote: initialData?.reservationCancellationNote || "",

    status: initialData?.status || "DRAFT",
  });

  function updateField(key: keyof typeof form, value: string | boolean) {
    setForm((previousForm) => ({
      ...previousForm,
      [key]: value,
    }));
  }

  function handleUseCurrentLocation() {
    setLocationMessage("");

    if (typeof window === "undefined" || !navigator.geolocation) {
      setLocationMessage("Your browser does not support location services.");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(7);
        const longitude = position.coords.longitude.toFixed(7);

        setForm((previousForm) => ({
          ...previousForm,
          latitude,
          longitude,
        }));

        setLocationMessage(
          "Location has been set successfully. Please verify it in the map preview."
        );
        setLocating(false);
      },
      (error) => {
        console.error("GEOLOCATION_ERROR", error);

        if (error.code === error.PERMISSION_DENIED) {
          setLocationMessage(
            "Location permission was denied. Please allow location access in your browser settings."
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setLocationMessage(
            "Your location is currently unavailable. Please enter the coordinates manually."
          );
        } else if (error.code === error.TIMEOUT) {
          setLocationMessage("The location request timed out. Please try again.");
        } else {
          setLocationMessage("Unable to retrieve your location.");
        }

        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }

  async function uploadImages(files: File[]) {
    const formData = new FormData();

    files.forEach((file) => {
      formData.append("files", file);
    });

    const response = await fetch("/api/upload/restaurant-image", {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    const data = await response.json();

    if (response.status === 401) {
      router.push("/login");
      return [];
    }

    if (!response.ok) {
      throw new Error(data.message || "Unable to upload the image.");
    }

    return data.urls as string[];
  }

  async function handleSingleImageUpload(
    field: "logo" | "coverImage",
    file: File | undefined
  ) {
    if (!file) {
      return;
    }

    try {
      if (field === "logo") {
        setUploadingLogo(true);
      }

      if (field === "coverImage") {
        setUploadingCover(true);
      }

      const urls = await uploadImages([file]);

      if (urls[0]) {
        updateField(field, urls[0]);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setUploadingLogo(false);
      setUploadingCover(false);
    }
  }

  async function handleGalleryUpload(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }

    try {
      setUploadingGallery(true);

      const uploadedUrls = await uploadImages(Array.from(files));
      const oldImages = getImageList(form.images);
      const newImages = [...oldImages, ...uploadedUrls];

      updateField("images", newImages.join(", "));
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gallery upload failed.");
    } finally {
      setUploadingGallery(false);
    }
  }

  function removeGalleryImage(url: string) {
    const images = getImageList(form.images).filter((item) => item !== url);

    updateField("images", images.join(", "));
  }

  async function handleSubmit(status: "DRAFT" | "PENDING_APPROVAL") {
    if (!form.name.trim()) {
      alert("Restaurant name is required.");
      return;
    }

    if (form.isTableReservationAvailable) {
      const slotMinutes = getPositiveNumber(form.reservationSlotMinutes, 60);
      const minGuests = getPositiveNumber(form.reservationMinGuests, 1);
      const maxGuests = getNullablePositiveNumber(form.reservationMaxGuests);

      if (slotMinutes <= 0) {
        alert("Reservation slot duration must be greater than zero.");
        return;
      }

      if (minGuests <= 0) {
        alert("Minimum guest count must be greater than zero.");
        return;
      }

      if (maxGuests !== null && maxGuests < minGuests) {
        alert("Maximum guest count cannot be lower than the minimum guest count.");
        return;
      }
    }

    try {
      setSaving(true);

      const payload = {
        name: form.name.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        website: form.website.trim(),

        logo: form.logo.trim(),
        coverImage: form.coverImage.trim(),
        images: form.images,
        cuisineTypes: form.cuisineTypes,

        priceForTwo: form.priceForTwo,
        currency: form.currency || "AED",

        address: form.address.trim(),
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        country: form.country.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        area: form.area.trim(),
        zipCode: form.zipCode.trim(),

        latitude: form.latitude,
        longitude: form.longitude,

        isTableReservationAvailable: form.isTableReservationAvailable,
        reservationSlotMinutes: getPositiveNumber(
          form.reservationSlotMinutes,
          60
        ),
        reservationBufferMinutes: getPositiveNumber(
          form.reservationBufferMinutes,
          0
        ),
        reservationAdvanceDays: getPositiveNumber(
          form.reservationAdvanceDays,
          30
        ),
        reservationNoticeMinutes: getPositiveNumber(
          form.reservationNoticeMinutes,
          60
        ),
        reservationMinGuests: getPositiveNumber(form.reservationMinGuests, 1),
        reservationMaxGuests: getNullablePositiveNumber(
          form.reservationMaxGuests
        ),
        reservationAutoConfirm: form.reservationAutoConfirm,
        allowSameDayReservation: form.allowSameDayReservation,
        allowGuestReservation: form.allowGuestReservation,
        reservationTerms: form.reservationTerms.trim(),
        reservationCancellationNote: form.reservationCancellationNote.trim(),

        status,
      };

      const url =
        mode === "create"
          ? "/api/vendor/restaurants"
          : `/api/vendor/restaurants/${initialData?.id}`;

      const response = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Unable to save the restaurant.");
        return;
      }

      router.push("/vendor/restaurants");
      router.refresh();
    } catch (error) {
      console.error("RESTAURANT_FORM_SAVE_ERROR", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initialData?.id) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this restaurant? This action cannot be undone."
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeleting(true);

      const response = await fetch(`/api/vendor/restaurants/${initialData.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Unable to delete the restaurant.");
        return;
      }

      router.push("/vendor/restaurants");
      router.refresh();
    } catch (error) {
      console.error("RESTAURANT_DELETE_ERROR", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const galleryImages = getImageList(form.images);
  const showMapPreview = hasValidCoordinates(form.latitude, form.longitude);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900">
          {mode === "create" ? "Add Restaurant" : "Edit Restaurant"}
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Enter the restaurant profile, images, location details, and table
          reservation settings.
        </p>
      </div>

      <div className="space-y-8">
        <section>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-700">
            Basic Details
          </h3>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Restaurant Name *
              </label>

              <input
                type="text"
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Example: OREYA Cafe"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Phone Number
              </label>

              <input
                type="text"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="+971..."
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Email Address
              </label>

              <input
                type="email"
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="restaurant@example.com"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Website
              </label>

              <input
                type="text"
                value={form.website}
                onChange={(event) => updateField("website", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="https://example.com"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Short Description
              </label>

              <input
                type="text"
                value={form.shortDescription}
                onChange={(event) =>
                  updateField("shortDescription", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Brief introduction for restaurant cards"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Full Description
              </label>

              <textarea
                value={form.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                className="min-h-28 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-black"
                placeholder="Write a detailed description of this restaurant."
              />
            </div>
          </div>
        </section>

        <section>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-700">
            Images and Cuisine
          </h3>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Restaurant Logo
              </label>

              <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-4 text-center transition hover:bg-gray-100">
                {form.logo ? (
                  <img
                    src={form.logo}
                    alt="Restaurant logo"
                    className="h-28 w-28 rounded-2xl object-cover"
                  />
                ) : (
                  <>
                    <UploadCloud className="mb-2 h-8 w-8 text-gray-500" />

                    <span className="text-sm font-semibold text-gray-700">
                      {uploadingLogo ? "Uploading..." : "Upload Logo"}
                    </span>

                    <span className="mt-1 text-xs text-gray-500">
                      JPG, PNG, or WEBP up to 5 MB
                    </span>
                  </>
                )}

                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingLogo}
                  onChange={(event) =>
                    handleSingleImageUpload("logo", event.target.files?.[0])
                  }
                />
              </label>

              {form.logo && (
                <button
                  type="button"
                  onClick={() => updateField("logo", "")}
                  className="mt-2 text-xs font-semibold text-red-600"
                >
                  Remove Logo
                </button>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Cover Image
              </label>

              <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-4 text-center transition hover:bg-gray-100">
                {form.coverImage ? (
                  <img
                    src={form.coverImage}
                    alt="Restaurant cover"
                    className="h-32 w-full rounded-2xl object-cover"
                  />
                ) : (
                  <>
                    <UploadCloud className="mb-2 h-8 w-8 text-gray-500" />

                    <span className="text-sm font-semibold text-gray-700">
                      {uploadingCover ? "Uploading..." : "Upload Cover Image"}
                    </span>

                    <span className="mt-1 text-xs text-gray-500">
                      JPG, PNG, or WEBP up to 5 MB
                    </span>
                  </>
                )}

                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingCover}
                  onChange={(event) =>
                    handleSingleImageUpload(
                      "coverImage",
                      event.target.files?.[0]
                    )
                  }
                />
              </label>

              {form.coverImage && (
                <button
                  type="button"
                  onClick={() => updateField("coverImage", "")}
                  className="mt-2 text-xs font-semibold text-red-600"
                >
                  Remove Cover Image
                </button>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Gallery Images
              </label>

              <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-4 text-center transition hover:bg-gray-100">
                <ImagePlus className="mb-2 h-8 w-8 text-gray-500" />

                <span className="text-sm font-semibold text-gray-700">
                  {uploadingGallery ? "Uploading..." : "Upload Gallery Images"}
                </span>

                <span className="mt-1 text-xs text-gray-500">
                  You can select multiple images at once.
                </span>

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={uploadingGallery}
                  onChange={(event) => handleGalleryUpload(event.target.files)}
                />
              </label>

              {galleryImages.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-5">
                  {galleryImages.map((image) => (
                    <div
                      key={image}
                      className="group relative h-28 overflow-hidden rounded-2xl bg-gray-100"
                    >
                      <img
                        src={image}
                        alt="Restaurant gallery image"
                        className="h-full w-full object-cover"
                      />

                      <button
                        type="button"
                        onClick={() => removeGalleryImage(image)}
                        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-red-600 opacity-0 shadow transition group-hover:opacity-100"
                        aria-label="Remove image"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Cuisine Types
              </label>

              <input
                type="text"
                value={form.cuisineTypes}
                onChange={(event) =>
                  updateField("cuisineTypes", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Indian, Italian, Chinese"
              />
            </div>

            <div>
  <label className="mb-1 block text-sm font-medium text-gray-700">
    Price for Two
  </label>

  <input
    type="number"
    value={form.priceForTwo}
    onChange={(event) =>
      updateField("priceForTwo", event.target.value)
    }
    className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
    placeholder="100"
  />
</div>

  <div>
    <label className="mb-1 block text-sm font-medium text-gray-700">
      Currency
    </label>

    <select
      value={form.currency}
      onChange={(event) => updateField("currency", event.target.value)}
      className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
    >
      <option value="AED">AED</option>
      <option value="INR">INR</option>
      <option value="USD">USD</option>
      <option value="EUR">EUR</option>
      <option value="GBP">GBP</option>
    </select>
  </div>
          </div>
        </section>

        <section>
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-gray-700">
                Location
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Enter the address manually or use browser location access to set
                the coordinates automatically.
              </p>
            </div>

            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
            >
              {locating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MapPin className="h-4 w-4" />
              )}

              {locating ? "Finding Location..." : "Use My Current Location"}
            </button>
          </div>

          {locationMessage && (
            <div className="mb-4 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
              {locationMessage}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Full Address
              </label>

              <input
                type="text"
                value={form.address}
                onChange={(event) => updateField("address", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Enter the full address"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Address Line 1
              </label>

              <input
                type="text"
                value={form.addressLine1}
                onChange={(event) =>
                  updateField("addressLine1", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Street address, building name, or shop number"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Address Line 2
              </label>

              <input
                type="text"
                value={form.addressLine2}
                onChange={(event) =>
                  updateField("addressLine2", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Landmark, floor, or additional address details"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Country
              </label>

              <input
                type="text"
                value={form.country}
                onChange={(event) => updateField("country", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Country"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                State
              </label>

              <input
                type="text"
                value={form.state}
                onChange={(event) => updateField("state", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="State"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                City
              </label>

              <input
                type="text"
                value={form.city}
                onChange={(event) => updateField("city", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="City"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Area
              </label>

              <input
                type="text"
                value={form.area}
                onChange={(event) => updateField("area", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Area or neighborhood"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                ZIP Code
              </label>

              <input
                type="text"
                value={form.zipCode}
                onChange={(event) => updateField("zipCode", event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="ZIP or postal code"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Latitude
              </label>

              <input
                type="number"
                value={form.latitude}
                onChange={(event) =>
                  updateField("latitude", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Latitude"
                step="any"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Longitude
              </label>

              <input
                type="number"
                value={form.longitude}
                onChange={(event) =>
                  updateField("longitude", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Longitude"
                step="any"
              />
            </div>

            <div className="md:col-span-2">
              {showMapPreview ? (
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
                  <div className="flex flex-col gap-2 border-b border-gray-200 p-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        Map Preview
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Latitude: {form.latitude}, Longitude: {form.longitude}
                      </p>
                    </div>

                    <a
                      href={getGoogleMapOpenUrl(form.latitude, form.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center rounded-full border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-white"
                    >
                      Open in Google Maps
                    </a>
                  </div>

                  <iframe
                    title="Restaurant location map"
                    src={getGoogleMapEmbedUrl(form.latitude, form.longitude)}
                    className="h-[320px] w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-6 text-center">
                  <MapPin className="mx-auto mb-2 h-8 w-8 text-gray-400" />

                  <p className="text-sm font-semibold text-gray-700">
                    Add latitude and longitude to preview the location on the
                    map.
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    You can also use the “Use My Current Location” button to
                    fill the coordinates automatically.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        <section>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-700">
            Table Reservation Settings
          </h3>

          <div className="mb-5 flex flex-wrap gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-300 px-4 py-2 text-sm">
              <input
                type="checkbox"
                checked={form.isTableReservationAvailable}
                onChange={(event) =>
                  updateField(
                    "isTableReservationAvailable",
                    event.target.checked
                  )
                }
              />
              Enable Table Reservation
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-300 px-4 py-2 text-sm">
              <input
                type="checkbox"
                checked={form.reservationAutoConfirm}
                onChange={(event) =>
                  updateField("reservationAutoConfirm", event.target.checked)
                }
              />
              Auto-confirm Reservations
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-300 px-4 py-2 text-sm">
              <input
                type="checkbox"
                checked={form.allowSameDayReservation}
                onChange={(event) =>
                  updateField("allowSameDayReservation", event.target.checked)
                }
              />
              Allow Same-day Reservations
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-300 px-4 py-2 text-sm">
              <input
                type="checkbox"
                checked={form.allowGuestReservation}
                onChange={(event) =>
                  updateField("allowGuestReservation", event.target.checked)
                }
              />
              Allow Guest Reservations
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Slot Duration
              </label>

              <input
                type="number"
                min="1"
                value={form.reservationSlotMinutes}
                onChange={(event) =>
                  updateField("reservationSlotMinutes", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="60"
              />

              <p className="mt-1 text-xs text-gray-500">In minutes.</p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Buffer Time
              </label>

              <input
                type="number"
                min="0"
                value={form.reservationBufferMinutes}
                onChange={(event) =>
                  updateField("reservationBufferMinutes", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="0"
              />

              <p className="mt-1 text-xs text-gray-500">
                Gap between reservation slots, in minutes.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Advance Booking Window
              </label>

              <input
                type="number"
                min="1"
                value={form.reservationAdvanceDays}
                onChange={(event) =>
                  updateField("reservationAdvanceDays", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="30"
              />

              <p className="mt-1 text-xs text-gray-500">In days.</p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Minimum Notice
              </label>

              <input
                type="number"
                min="0"
                value={form.reservationNoticeMinutes}
                onChange={(event) =>
                  updateField("reservationNoticeMinutes", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="60"
              />

              <p className="mt-1 text-xs text-gray-500">
                Minimum notice before reservation time, in minutes.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Minimum Guests
              </label>

              <input
                type="number"
                min="1"
                value={form.reservationMinGuests}
                onChange={(event) =>
                  updateField("reservationMinGuests", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="1"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Maximum Guests
              </label>

              <input
                type="number"
                min="1"
                value={form.reservationMaxGuests}
                onChange={(event) =>
                  updateField("reservationMaxGuests", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-gray-300 px-4 text-sm outline-none focus:border-black"
                placeholder="Leave empty for no fixed limit"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Reservation Terms
              </label>

              <textarea
                value={form.reservationTerms}
                onChange={(event) =>
                  updateField("reservationTerms", event.target.value)
                }
                className="min-h-24 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-black"
                placeholder="Add reservation rules, policies, or guest instructions."
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Cancellation Note
              </label>

              <textarea
                value={form.reservationCancellationNote}
                onChange={(event) =>
                  updateField("reservationCancellationNote", event.target.value)
                }
                className="min-h-24 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-black"
                placeholder="Add cancellation instructions or policy notes."
              />
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-6">
          <div>
            {mode === "edit" && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || saving}
                className="rounded-full border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete Restaurant"}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => router.push("/vendor/restaurants")}
              className="rounded-full border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => handleSubmit("DRAFT")}
              disabled={saving}
              className="rounded-full border border-black px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-gray-100 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Draft"}
            </button>

            <button
              type="button"
              onClick={() => handleSubmit("PENDING_APPROVAL")}
              disabled={saving}
              className="rounded-full bg-black px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
            >
              {saving ? "Submitting..." : "Submit for Approval"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}