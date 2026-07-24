"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type VendorSummary = {
  id: string;
  businessName: string;
  status: string;
};

type VendorRestaurantCreateFormProps = {
  vendor: VendorSummary;
};

type RestaurantFormState = {
  name: string;
  shortDescription: string;
  description: string;
  cuisineTypes: string;
  priceForTwo: string;
  currency: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  addressLine1: string;
  addressLine2: string;
  area: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  latitude: string;
  longitude: string;
  coverImage: string;
  logo: string;
  images: string;
  isTableReservationAvailable: boolean;
  reservationSlotMinutes: string;
  reservationBufferMinutes: string;
  reservationAdvanceDays: string;
  reservationNoticeMinutes: string;
  reservationMinGuests: string;
  reservationMaxGuests: string;
  reservationAutoConfirm: boolean;
  allowSameDayReservation: boolean;
  allowGuestReservation: boolean;
  reservationTerms: string;
  reservationCancellationNote: string;
};

type ImagePreview = {
  id: string;
  name: string;
  size: number;
  previewUrl: string;
  uploadedUrl: string;
};

const initialFormState: RestaurantFormState = {
  name: "",
  shortDescription: "",
  description: "",
  cuisineTypes: "",
  priceForTwo: "",
  currency: "INR",
  phone: "",
  email: "",
  website: "",
  address: "",
  addressLine1: "",
  addressLine2: "",
  area: "",
  city: "",
  state: "",
  country: "India",
  zipCode: "",
  latitude: "",
  longitude: "",
  coverImage: "",
  logo: "",
  images: "",
  isTableReservationAvailable: true,
  reservationSlotMinutes: "60",
  reservationBufferMinutes: "15",
  reservationAdvanceDays: "30",
  reservationNoticeMinutes: "120",
  reservationMinGuests: "1",
  reservationMaxGuests: "20",
  reservationAutoConfirm: false,
  allowSameDayReservation: true,
  allowGuestReservation: true,
  reservationTerms: "",
  reservationCancellationNote: "",
};

const maximumImageSizeInBytes = 5 * 1024 * 1024;

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

const inputClassName =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30";

const textareaClassName =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30";

const selectClassName =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

function UploadIcon() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 15.5V4.75"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M7.75 9L12 4.75L16.25 9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 15.25V17.5C5 18.4665 5.7835 19.25 6.75 19.25H17.25C18.2165 19.25 19 18.4665 19 17.5V15.25"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 21C12 21 18 15.5 18 9.75C18 6.43629 15.3137 3.75 12 3.75C8.68629 3.75 6 6.43629 6 9.75C6 15.5 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 12.25C13.3807 12.25 14.5 11.1307 14.5 9.75C14.5 8.36929 13.3807 7.25 12 7.25C10.6193 7.25 9.5 8.36929 9.5 9.75C9.5 11.1307 10.6193 12.25 12 12.25Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function getGoogleMapPreviewUrl(latitude: string, longitude: string) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const query = encodeURIComponent(`${lat},${lng}`);

  return `https://www.google.com/maps?q=${query}&z=16&output=embed`;
}

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function TextInput({
  id,
  label,
  value,
  placeholder,
  type = "text",
  required = false,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  type?: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        {label}
        {required ? <span className="text-error-500"> *</span> : null}
      </label>

      <input
        id={id}
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={inputClassName}
      />
    </div>
  );
}

function SelectInput({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: Array<{
    label: string;
    value: string;
  }>;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        {label}
      </label>

      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClassName}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function TextareaInput({
  id,
  label,
  value,
  placeholder,
  rows = 4,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  rows?: number;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        {label}
      </label>

      <textarea
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={textareaClassName}
      />
    </div>
  );
}

function ToggleInput({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
      />
      {label}
    </label>
  );
}

function UploadBox({
  title,
  helper,
  multiple = false,
  preview,
  previews = [],
  isUploading = false,
  onFilesSelected,
  onRemovePreview,
  onRemoveGalleryPreview,
}: {
  title: string;
  helper: string;
  multiple?: boolean;
  preview?: ImagePreview | null;
  previews?: ImagePreview[];
  isUploading?: boolean;
  onFilesSelected: (files: File[]) => void | Promise<void>;
  onRemovePreview?: () => void;
  onRemoveGalleryPreview?: (id: string) => void;
}) {
  return (
    <div>
      <label
        className={`flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center transition hover:border-brand-500 hover:bg-brand-50/40 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-brand-500 dark:hover:bg-brand-500/10 ${
          isUploading ? "pointer-events-none opacity-70" : ""
        }`}
      >
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple={multiple}
          disabled={isUploading}
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files || []);
            void onFilesSelected(files);
            event.currentTarget.value = "";
          }}
        />

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700">
          <UploadIcon />
        </div>

        <p className="text-sm font-medium text-gray-800 dark:text-white/90">
          {isUploading ? "Uploading..." : title}
        </p>

        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {helper}
        </p>
      </label>

      {preview ? (
        <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <div className="relative h-48 w-full bg-gray-100 dark:bg-gray-800">
            <img
              src={preview.previewUrl}
              alt={preview.name}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                {preview.name}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {formatFileSize(preview.size)}
              </p>
              <p className="mt-1 truncate text-xs text-green-600 dark:text-green-400">
                {preview.uploadedUrl}
              </p>
            </div>

            {onRemovePreview ? (
              <button
                type="button"
                onClick={onRemovePreview}
                className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {previews.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {previews.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="relative h-36 w-full bg-gray-100 dark:bg-gray-800">
                <img
                  src={item.previewUrl}
                  alt={item.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="p-3">
                <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                  {item.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {formatFileSize(item.size)}
                </p>
                <p className="mt-1 truncate text-xs text-green-600 dark:text-green-400">
                  {item.uploadedUrl}
                </p>

                {onRemoveGalleryPreview ? (
                  <button
                    type="button"
                    onClick={() => onRemoveGalleryPreview(item.id)}
                    className="mt-3 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function VendorRestaurantCreateForm({
  vendor,
}: VendorRestaurantCreateFormProps) {
  const router = useRouter();
  const objectUrlsRef = useRef<string[]>([]);

  const [formState, setFormState] =
    useState<RestaurantFormState>(initialFormState);
  const [logoPreview, setLogoPreview] = useState<ImagePreview | null>(null);
  const [coverPreview, setCoverPreview] = useState<ImagePreview | null>(null);
  const [galleryPreviews, setGalleryPreviews] = useState<ImagePreview[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, []);

  const cuisineTypes = useMemo(() => {
    return formState.cuisineTypes
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }, [formState.cuisineTypes]);

  const galleryImages = useMemo(() => {
    return formState.images
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }, [formState.images]);

  const googleMapPreviewUrl = useMemo(() => {
    return getGoogleMapPreviewUrl(formState.latitude, formState.longitude);
  }, [formState.latitude, formState.longitude]);

  function updateField<K extends keyof RestaurantFormState>(
    field: K,
    value: RestaurantFormState[K]
  ) {
    setFormState((currentState) => ({
      ...currentState,
      [field]: value,
    }));
  }

  function createLocalPreviewUrl(file: File) {
    const previewUrl = URL.createObjectURL(file);
    objectUrlsRef.current.push(previewUrl);

    return previewUrl;
  }

  function createImagePreview(file: File, uploadedUrl: string): ImagePreview {
    return {
      id: `${file.name}-${file.lastModified}-${Math.random()
        .toString(36)
        .slice(2)}`,
      name: file.name,
      size: file.size,
      previewUrl: createLocalPreviewUrl(file),
      uploadedUrl,
    };
  }

  function getValidImageFiles(files: File[]) {
    const validFiles: File[] = [];

    for (const file of files) {
      if (!allowedImageTypes.includes(file.type)) {
        setMessage({
          type: "error",
          text: "Only JPG, PNG, and WEBP images are allowed.",
        });

        continue;
      }

      if (file.size > maximumImageSizeInBytes) {
        setMessage({
          type: "error",
          text: "Each image must be 5 MB or smaller.",
        });

        continue;
      }

      validFiles.push(file);
    }

    return validFiles;
  }

  async function uploadRestaurantImages(files: File[]) {
    const formData = new FormData();

    files.forEach((file) => {
      formData.append("files", file);
    });

    const response = await fetch("/api/vendor/restaurants/upload-image", {
      method: "POST",
      body: formData,
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.success) {
      throw new Error(result?.message || "Unable to upload restaurant image.");
    }

    return result.urls as string[];
  }

  async function handleSingleImageSelection(
    field: "logo" | "coverImage",
    files: File[]
  ) {
    const validFiles = getValidImageFiles(files);

    if (validFiles.length === 0) {
      return;
    }

    setIsUploadingImages(true);
    setMessage(null);

    try {
      const uploadedUrls = await uploadRestaurantImages([validFiles[0]]);
      const uploadedUrl = uploadedUrls[0];

      if (!uploadedUrl) {
        throw new Error("Image upload completed without returning a file URL.");
      }

      const preview = createImagePreview(validFiles[0], uploadedUrl);

      if (field === "logo") {
        setLogoPreview((currentPreview) => {
          if (currentPreview) {
            URL.revokeObjectURL(currentPreview.previewUrl);
          }

          return preview;
        });

        updateField("logo", uploadedUrl);
      }

      if (field === "coverImage") {
        setCoverPreview((currentPreview) => {
          if (currentPreview) {
            URL.revokeObjectURL(currentPreview.previewUrl);
          }

          return preview;
        });

        updateField("coverImage", uploadedUrl);
      }

      setMessage({
        type: "success",
        text: "Image uploaded successfully.",
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to upload restaurant image.",
      });
    } finally {
      setIsUploadingImages(false);
    }
  }

  async function handleGalleryImageSelection(files: File[]) {
    const validFiles = getValidImageFiles(files);

    if (validFiles.length === 0) {
      return;
    }

    setIsUploadingImages(true);
    setMessage(null);

    try {
      const uploadedUrls = await uploadRestaurantImages(validFiles);

      if (uploadedUrls.length !== validFiles.length) {
        throw new Error("Some gallery images were not uploaded successfully.");
      }

      const newPreviews = validFiles.map((file, index) =>
        createImagePreview(file, uploadedUrls[index])
      );

      setGalleryPreviews((currentPreviews) => {
        const nextPreviews = [...currentPreviews, ...newPreviews];

        setFormState((currentState) => {
          const existingImages = currentState.images
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);

          const newImages = newPreviews.map((preview) => preview.uploadedUrl);

          return {
            ...currentState,
            images: Array.from(new Set([...existingImages, ...newImages])).join(
              ", "
            ),
          };
        });

        return nextPreviews;
      });

      setMessage({
        type: "success",
        text: "Gallery images uploaded successfully.",
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to upload gallery images.",
      });
    } finally {
      setIsUploadingImages(false);
    }
  }

  function removeLogoPreview() {
    if (logoPreview) {
      URL.revokeObjectURL(logoPreview.previewUrl);
    }

    setLogoPreview(null);
    updateField("logo", "");
  }

  function removeCoverPreview() {
    if (coverPreview) {
      URL.revokeObjectURL(coverPreview.previewUrl);
    }

    setCoverPreview(null);
    updateField("coverImage", "");
  }

  function removeGalleryPreview(id: string) {
    setGalleryPreviews((currentPreviews) => {
      const previewToRemove = currentPreviews.find((item) => item.id === id);

      if (previewToRemove) {
        URL.revokeObjectURL(previewToRemove.previewUrl);
      }

      const nextPreviews = currentPreviews.filter((item) => item.id !== id);
      const nextUploadedUrls = nextPreviews.map((item) => item.uploadedUrl);

      setFormState((currentState) => ({
        ...currentState,
        images: nextUploadedUrls.join(", "),
      }));

      return nextPreviews;
    });
  }

  function handleUseCurrentLocation() {
    setMessage(null);

    if (!navigator.geolocation) {
      setMessage({
        type: "error",
        text: "Your browser does not support location access.",
      });

      return;
    }

    setIsDetectingLocation(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(7);
        const longitude = position.coords.longitude.toFixed(7);

        setFormState((currentState) => ({
          ...currentState,
          latitude,
          longitude,
        }));

        setMessage({
          type: "success",
          text: "Current location detected successfully. Latitude and longitude have been added.",
        });

        setIsDetectingLocation(false);
      },
      (error) => {
        let errorMessage =
          "Unable to access your current location. Please allow location permission and try again.";

        if (error.code === error.PERMISSION_DENIED) {
          errorMessage =
            "Location permission was denied. Please allow location access from the browser and try again.";
        }

        if (error.code === error.POSITION_UNAVAILABLE) {
          errorMessage =
            "Your current location is unavailable. Please enter latitude and longitude manually.";
        }

        if (error.code === error.TIMEOUT) {
          errorMessage =
            "Location detection timed out. Please try again or enter coordinates manually.";
        }

        setMessage({
          type: "error",
          text: errorMessage,
        });

        setIsDetectingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isUploadingImages) {
      setMessage({
        type: "error",
        text: "Please wait until image upload is complete.",
      });

      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/vendor/restaurants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formState,
          status: "PENDING_APPROVAL",
          cuisineTypes,
          images: galleryImages,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message || "Unable to submit restaurant for approval."
        );
      }

      router.push("/vendor/restaurants");
      router.refresh();
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to submit restaurant for approval.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03] lg:p-7"
    >
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">
          Add Restaurant
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Enter the restaurant profile, images, location details, and table
          reservation settings. After submission, the restaurant will be reviewed
          by the admin team.
        </p>
      </div>

      {message ? (
        <div
          className={`mb-6 rounded-lg px-4 py-3 text-sm ${
            message.type === "success"
              ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
              : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <div className="mb-8 rounded-xl bg-gray-50 p-4 dark:bg-gray-900">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Vendor
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
            {vendor.businessName}
          </h3>

          <span className="inline-flex w-fit rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            {vendor.status}
          </span>
        </div>
      </div>

      <div className="mb-8">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Basic Details
        </h3>

        <div className="grid grid-cols-1 gap-5">
          <TextInput
            id="restaurantName"
            label="Restaurant Name"
            value={formState.name}
            required
            placeholder="Enter restaurant name"
            onChange={(value) => updateField("name", value)}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextInput
              id="phone"
              label="Phone Number"
              value={formState.phone}
              required
              placeholder="Restaurant phone number"
              onChange={(value) => updateField("phone", value)}
            />

            <TextInput
              id="email"
              label="Email Address"
              type="email"
              value={formState.email}
              placeholder="restaurant@example.com"
              onChange={(value) => updateField("email", value)}
            />
          </div>

          <TextInput
            id="website"
            label="Website"
            type="url"
            value={formState.website}
            placeholder="https://example.com"
            onChange={(value) => updateField("website", value)}
          />

          <TextInput
            id="shortDescription"
            label="Short Description"
            value={formState.shortDescription}
            placeholder="Brief introduction for restaurant cards"
            onChange={(value) => updateField("shortDescription", value)}
          />

          <TextareaInput
            id="description"
            label="Full Description"
            value={formState.description}
            placeholder="Write a detailed description of this restaurant."
            rows={5}
            onChange={(value) => updateField("description", value)}
          />
        </div>
      </div>

      <div className="mb-8">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Images and Cuisine
        </h3>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
              Restaurant Logo
            </p>
            <UploadBox
              title="Upload Logo"
              helper="JPG, PNG, or WEBP up to 5 MB"
              preview={logoPreview}
              isUploading={isUploadingImages}
              onFilesSelected={(files) =>
                handleSingleImageSelection("logo", files)
              }
              onRemovePreview={removeLogoPreview}
            />

            <div className="mt-4">
              <TextInput
                id="logo"
                label="Logo URL"
                value={formState.logo}
                placeholder="/uploads/restaurants/logo.jpg"
                onChange={(value) => updateField("logo", value)}
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
              Cover Image
            </p>
            <UploadBox
              title="Upload Cover Image"
              helper="JPG, PNG, or WEBP up to 5 MB"
              preview={coverPreview}
              isUploading={isUploadingImages}
              onFilesSelected={(files) =>
                handleSingleImageSelection("coverImage", files)
              }
              onRemovePreview={removeCoverPreview}
            />

            <div className="mt-4">
              <TextInput
                id="coverImage"
                label="Cover Image URL"
                value={formState.coverImage}
                placeholder="/uploads/restaurants/cover.jpg"
                onChange={(value) => updateField("coverImage", value)}
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
              Gallery Images
            </p>
            <UploadBox
              title="Upload Gallery Images"
              helper="You can select multiple images at once."
              multiple
              previews={galleryPreviews}
              isUploading={isUploadingImages}
              onFilesSelected={handleGalleryImageSelection}
              onRemoveGalleryPreview={removeGalleryPreview}
            />

            <div className="mt-4">
              <TextInput
                id="galleryImages"
                label="Gallery Image URLs"
                value={formState.images}
                placeholder="/uploads/restaurants/one.jpg, /uploads/restaurants/two.jpg"
                onChange={(value) => updateField("images", value)}
              />
            </div>
          </div>

          <TextInput
            id="cuisineTypes"
            label="Cuisine Types"
            value={formState.cuisineTypes}
            placeholder="Indian, Italian, Chinese"
            onChange={(value) => updateField("cuisineTypes", value)}
          />

          <TextInput
            id="priceForTwo"
            label="Price for Two"
            type="number"
            value={formState.priceForTwo}
            placeholder="1000"
            onChange={(value) => updateField("priceForTwo", value)}
          />

          <SelectInput
            id="currency"
            label="Currency"
            value={formState.currency}
            options={[
              { label: "INR", value: "INR" },
              { label: "AED", value: "AED" },
              { label: "USD", value: "USD" },
              { label: "EUR", value: "EUR" },
              { label: "GBP", value: "GBP" },
            ]}
            onChange={(value) => updateField("currency", value)}
          />
        </div>
      </div>

      <div className="mb-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Location
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Enter the address manually. The current location button fills
              latitude and longitude automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isDetectingLocation}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-gray-900"
          >
            <LocationIcon />
            {isDetectingLocation ? "Detecting..." : "Use My Current Location"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <TextInput
              id="fullAddress"
              label="Full Address"
              value={formState.address}
              placeholder="Complete restaurant address"
              onChange={(value) => updateField("address", value)}
            />
          </div>

          <TextInput
            id="addressLine1"
            label="Address Line 1"
            value={formState.addressLine1}
            placeholder="Building, street, or landmark"
            onChange={(value) => updateField("addressLine1", value)}
          />

          <TextInput
            id="addressLine2"
            label="Address Line 2"
            value={formState.addressLine2}
            placeholder="Optional address line"
            onChange={(value) => updateField("addressLine2", value)}
          />

          <TextInput
            id="country"
            label="Country"
            value={formState.country}
            placeholder="India"
            onChange={(value) => updateField("country", value)}
          />

          <TextInput
            id="state"
            label="State"
            value={formState.state}
            placeholder="State"
            onChange={(value) => updateField("state", value)}
          />

          <TextInput
            id="city"
            label="City"
            value={formState.city}
            required
            placeholder="City"
            onChange={(value) => updateField("city", value)}
          />

          <TextInput
            id="area"
            label="Area"
            value={formState.area}
            placeholder="Area or neighborhood"
            onChange={(value) => updateField("area", value)}
          />

          <TextInput
            id="zipCode"
            label="ZIP Code"
            value={formState.zipCode}
            placeholder="ZIP or PIN code"
            onChange={(value) => updateField("zipCode", value)}
          />

          <TextInput
            id="latitude"
            label="Latitude"
            value={formState.latitude}
            placeholder="Latitude"
            onChange={(value) => updateField("latitude", value)}
          />

          <TextInput
            id="longitude"
            label="Longitude"
            value={formState.longitude}
            placeholder="Longitude"
            onChange={(value) => updateField("longitude", value)}
          />
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900">
          {googleMapPreviewUrl ? (
            <iframe
              title="Restaurant Google Map Location Preview"
              src={googleMapPreviewUrl}
              className="h-[320px] w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          ) : (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Add latitude and longitude to preview the location on Google
                Map.
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Click “Use My Current Location” and allow browser location
                permission to show the Google Map preview automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mb-8">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Table Reservation Settings
        </h3>

        <div className="mb-5 flex flex-wrap gap-3">
          <ToggleInput
            id="isTableReservationAvailable"
            label="Enable Table Reservation"
            checked={formState.isTableReservationAvailable}
            onChange={(value) =>
              updateField("isTableReservationAvailable", value)
            }
          />

          <ToggleInput
            id="reservationAutoConfirm"
            label="Auto-confirm Reservations"
            checked={formState.reservationAutoConfirm}
            onChange={(value) => updateField("reservationAutoConfirm", value)}
          />

          <ToggleInput
            id="allowSameDayReservation"
            label="Allow Same-day Reservations"
            checked={formState.allowSameDayReservation}
            onChange={(value) => updateField("allowSameDayReservation", value)}
          />

          <ToggleInput
            id="allowGuestReservation"
            label="Allow Guest Reservations"
            checked={formState.allowGuestReservation}
            onChange={(value) => updateField("allowGuestReservation", value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <TextInput
            id="reservationSlotMinutes"
            label="Slot Duration"
            type="number"
            value={formState.reservationSlotMinutes}
            placeholder="60"
            onChange={(value) => updateField("reservationSlotMinutes", value)}
          />

          <TextInput
            id="reservationBufferMinutes"
            label="Buffer Time"
            type="number"
            value={formState.reservationBufferMinutes}
            placeholder="15"
            onChange={(value) => updateField("reservationBufferMinutes", value)}
          />

          <TextInput
            id="reservationAdvanceDays"
            label="Advance Booking Window"
            type="number"
            value={formState.reservationAdvanceDays}
            placeholder="30"
            onChange={(value) => updateField("reservationAdvanceDays", value)}
          />

          <TextInput
            id="reservationNoticeMinutes"
            label="Minimum Notice"
            type="number"
            value={formState.reservationNoticeMinutes}
            placeholder="120"
            onChange={(value) => updateField("reservationNoticeMinutes", value)}
          />

          <TextInput
            id="reservationMinGuests"
            label="Minimum Guests"
            type="number"
            value={formState.reservationMinGuests}
            placeholder="1"
            onChange={(value) => updateField("reservationMinGuests", value)}
          />

          <TextInput
            id="reservationMaxGuests"
            label="Maximum Guests"
            type="number"
            value={formState.reservationMaxGuests}
            placeholder="20"
            onChange={(value) => updateField("reservationMaxGuests", value)}
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextareaInput
            id="reservationTerms"
            label="Reservation Terms"
            value={formState.reservationTerms}
            placeholder="Add reservation rules, policies, or guest instructions."
            rows={4}
            onChange={(value) => updateField("reservationTerms", value)}
          />

          <TextareaInput
            id="reservationCancellationNote"
            label="Cancellation Note"
            value={formState.reservationCancellationNote}
            placeholder="Add cancellation instructions or policy notes."
            rows={4}
            onChange={(value) =>
              updateField("reservationCancellationNote", value)
            }
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-5 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => router.push("/vendor/restaurants")}
          disabled={isSubmitting || isUploadingImages}
          className="inline-flex items-center justify-center rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={isSubmitting || isUploadingImages}
          className="inline-flex items-center justify-center rounded-full bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-gray-900"
        >
          {isSubmitting
            ? "Submitting for Approval..."
            : isUploadingImages
              ? "Uploading Images..."
              : "Submit for Approval"}
        </button>
      </div>
    </form>
  );
}