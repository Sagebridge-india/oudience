"use client";

import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useState } from "react";

type CategoryOption = {
  id: string;
  name: string;
};

type SpecificationRow = {
  id: string;
  label: string;
  value: string;
};

type ServiceForEdit = {
  id: string;
  title: string;
  categoryId: string;
  description?: string | null;
  price: number | string;
  currency: string;
  duration?: number | null;
  images: string[];
  status: "DRAFT" | "ACTIVE" | "INACTIVE";

  specifications?: unknown;
  specificationImage?: string | null;
  exchangePolicy?: string | null;
  refundPolicy?: string | null;
  aboutBrand?: string | null;
  brandImage?: string | null;
};

type ServiceEditFormProps = {
  service: ServiceForEdit;
  categories: CategoryOption[];
};

type UploadResponse = {
  success?: boolean;
  message?: string;
  urls?: string[];
};

function getStringValue(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value);
}

function getImageListFromText(value: string) {
  return value
    .split(/\r?\n/)
    .map((url) => url.trim())
    .filter(Boolean);
}

function createSpecificationRow(): SpecificationRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    label: "",
    value: "",
  };
}

function getInitialSpecificationRows(value: unknown): SpecificationRow[] {
  if (!Array.isArray(value)) {
    return [createSpecificationRow()];
  }

  const rows = value
    .map((item, index) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;

      const label = String(row.label || "").trim();
      const itemValue = String(row.value || "").trim();

      if (!label && !itemValue) {
        return null;
      }

      return {
        id: `initial-${index}`,
        label,
        value: itemValue,
      };
    })
    .filter((item): item is SpecificationRow => Boolean(item));

  return rows.length > 0 ? rows : [createSpecificationRow()];
}

function getCleanSpecifications(rows: SpecificationRow[]) {
  return rows
    .map((row) => ({
      label: row.label.trim(),
      value: row.value.trim(),
    }))
    .filter((row) => row.label && row.value);
}

export default function ServiceEditForm({
  service,
  categories,
}: ServiceEditFormProps) {
  const router = useRouter();

  const initialImages = Array.isArray(service.images)
    ? service.images.filter(Boolean)
    : [];

  const [title, setTitle] = useState(service.title || "");
  const [categoryId, setCategoryId] = useState(
    service.categoryId || categories[0]?.id || ""
  );
  const [description, setDescription] = useState(service.description || "");
  const [price, setPrice] = useState(getStringValue(service.price));
  const [currency, setCurrency] = useState(service.currency || "AED");
  const [duration, setDuration] = useState(
    getStringValue(service.duration || "")
  );
  const [status, setStatus] = useState<ServiceForEdit["status"]>(
    service.status || "DRAFT"
  );

  const [images, setImages] = useState(initialImages.join("\n"));
  const [imageUrls, setImageUrls] = useState<string[]>(initialImages);

  const [specifications, setSpecifications] = useState<SpecificationRow[]>(
    getInitialSpecificationRows(service.specifications)
  );
  const [specificationImage, setSpecificationImage] = useState(
    service.specificationImage || ""
  );
  const [exchangePolicy, setExchangePolicy] = useState(
    service.exchangePolicy || ""
  );
  const [refundPolicy, setRefundPolicy] = useState(service.refundPolicy || "");
  const [aboutBrand, setAboutBrand] = useState(service.aboutBrand || "");
  const [brandImage, setBrandImage] = useState(service.brandImage || "");

  const [uploadingImages, setUploadingImages] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  function updateImagesFromText(value: string) {
    setImages(value);
    setImageUrls(getImageListFromText(value));
  }

  function removeImage(urlToRemove: string) {
    const updatedImages = imageUrls.filter((url) => url !== urlToRemove);

    setImageUrls(updatedImages);
    setImages(updatedImages.join("\n"));

    if (specificationImage === urlToRemove) {
      setSpecificationImage("");
    }

    if (brandImage === urlToRemove) {
      setBrandImage("");
    }
  }

  function updateSpecification(
    id: string,
    field: "label" | "value",
    value: string
  ) {
    setSpecifications((currentRows) =>
      currentRows.map((row) =>
        row.id === id
          ? {
              ...row,
              [field]: value,
            }
          : row
      )
    );
  }

  function addSpecificationRow() {
    setSpecifications((currentRows) => [
      ...currentRows,
      createSpecificationRow(),
    ]);
  }

  function removeSpecificationRow(id: string) {
    setSpecifications((currentRows) => {
      if (currentRows.length === 1) {
        return [createSpecificationRow()];
      }

      return currentRows.filter((row) => row.id !== id);
    });
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);

    if (!files.length) {
      return;
    }

    try {
      setUploadingImages(true);
      setErrorMessage("");
      setMessage("");

      const formData = new FormData();

      files.forEach((file) => {
        formData.append("files", file);
      });

      const response = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data: UploadResponse = await response.json();

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        setErrorMessage(data.message || "Unable to upload images.");
        return;
      }

      const uploadedUrls = data.urls || [];
      const updatedImages = [...imageUrls, ...uploadedUrls];

      setImageUrls(updatedImages);
      setImages(updatedImages.join("\n"));

      setMessage(data.message || "Images uploaded successfully.");
      event.target.value = "";
    } catch (error) {
      console.error("SERVICE_IMAGE_UPLOAD_ERROR", error);
      setErrorMessage("Something went wrong while uploading images.");
    } finally {
      setUploadingImages(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setLoading(true);
      setMessage("");
      setErrorMessage("");

      const response = await fetch(`/api/vendor/services/${service.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          title,
          categoryId,
          description,
          price,
          currency,
          duration,
          status,
          images,
          specifications: getCleanSpecifications(specifications),
          specificationImage,
          exchangePolicy,
          refundPolicy,
          aboutBrand,
          brandImage,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        setErrorMessage(data.message || "Unable to update the service.");
        return;
      }

      setMessage(data.message || "Service updated successfully.");
      router.refresh();
    } catch (error) {
      console.error("UPDATE_SERVICE_ERROR", error);
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-[28px] border border-gray-200 bg-white p-6">
      {message && (
        <div className="mb-5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {errorMessage && (
        <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="rounded-3xl border border-gray-100 bg-gray-50 p-5">
          <h2 className="mb-5 font-heading text-lg uppercase text-gray-900">
            Basic Service Details
          </h2>

          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Service Title
              </label>

              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Full Body Scrub for Women"
                className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Category
              </label>

              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
                required
              >
                {categories.length === 0 ? (
                  <option value="">No categories found</option>
                ) : (
                  categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Description
              </label>

              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Write a detailed service description."
                className="min-h-[130px] w-full rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm outline-none focus:border-black"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Price
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="149"
                  className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Currency
                </label>

                <select
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
                >
                  <option value="AED">AED</option>
                  <option value="USD">USD</option>
                  <option value="INR">INR</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Duration in Minutes
                </label>

                <input
                  type="number"
                  min="0"
                  value={duration}
                  onChange={(event) => setDuration(event.target.value)}
                  placeholder="60"
                  className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Status
              </label>

              <select
                value={status}
                onChange={(event) =>
                  setStatus(
                    event.target.value as "DRAFT" | "ACTIVE" | "INACTIVE"
                  )
                }
                className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-gray-50 p-5">
          <h2 className="mb-5 font-heading text-lg uppercase text-gray-900">
            Service Images
          </h2>

          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-5">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              disabled={uploadingImages}
              className="block w-full text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-black file:px-5 file:py-2 file:text-sm file:font-medium file:text-white disabled:cursor-not-allowed disabled:opacity-60"
            />

            <p className="mt-3 text-xs text-gray-500">
              JPG, PNG, WEBP, and GIF formats are allowed. Maximum file size is
              5 MB per image.
            </p>

            {uploadingImages && (
              <p className="mt-3 text-sm font-medium text-blue-600">
                Uploading images...
              </p>
            )}
          </div>

          {imageUrls.length > 0 && (
            <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
              {imageUrls.map((url) => (
                <div
                  key={url}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white"
                >
                  <div className="aspect-square overflow-hidden bg-gray-100">
                    <img
                      src={url}
                      alt="Service preview"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="grid grid-cols-3 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setSpecificationImage(url)}
                      className="bg-white px-2 py-2 text-xs text-blue-600 underline"
                    >
                      Specification Image
                    </button>

                    <button
                      type="button"
                      onClick={() => setBrandImage(url)}
                      className="bg-white px-2 py-2 text-xs text-blue-600 underline"
                    >
                      Brand Image
                    </button>

                    <button
                      type="button"
                      onClick={() => removeImage(url)}
                      className="bg-white px-2 py-2 text-xs text-red-600 underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <textarea
            value={images}
            onChange={(event) => updateImagesFromText(event.target.value)}
            placeholder={`Uploaded image URLs will appear here.\nYou can also paste image URLs manually, one per line.`}
            className="mt-5 min-h-[110px] w-full rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm outline-none focus:border-black"
          />

          <p className="mt-2 text-xs text-gray-500">
            Uploaded image URLs will appear here after upload. Use the
            Specification Image button to select the image displayed in the
            specifications section.
          </p>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-gray-50 p-5">
          <h2 className="mb-5 font-heading text-lg uppercase text-gray-900">
            Service Detail Page Content
          </h2>

          <div className="space-y-6">
            <div>
              <div className="mb-3 flex items-center justify-between gap-4">
                <label className="block text-sm font-medium">
                  Specifications
                </label>

                <button
                  type="button"
                  onClick={addSpecificationRow}
                  className="rounded-full border border-black px-4 py-2 text-xs font-semibold text-black"
                >
                  Add Specification
                </button>
              </div>

              <div className="space-y-3">
                {specifications.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 md:grid-cols-[1fr_1fr_auto]"
                  >
                    <input
                      type="text"
                      value={row.label}
                      onChange={(event) =>
                        updateSpecification(row.id, "label", event.target.value)
                      }
                      placeholder="Example: Duration"
                      className="rounded-full border border-gray-200 px-4 py-3 text-sm outline-none focus:border-black"
                    />

                    <input
                      type="text"
                      value={row.value}
                      onChange={(event) =>
                        updateSpecification(row.id, "value", event.target.value)
                      }
                      placeholder="Example: 60 Minutes"
                      className="rounded-full border border-gray-200 px-4 py-3 text-sm outline-none focus:border-black"
                    />

                    <button
                      type="button"
                      onClick={() => removeSpecificationRow(row.id)}
                      className="rounded-full border border-red-200 px-4 py-3 text-xs font-semibold text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Specification Image URL
              </label>

              <input
                type="text"
                value={specificationImage}
                onChange={(event) => setSpecificationImage(event.target.value)}
                placeholder="Paste a specification image URL or select one from the uploaded images"
                className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
              />

              {specificationImage ? (
                <div className="mt-4 w-40 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <div className="aspect-square overflow-hidden bg-gray-100">
                    <img
                      src={specificationImage}
                      alt="Specification preview"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setSpecificationImage("")}
                    className="w-full bg-white px-3 py-2 text-xs text-red-600 underline"
                  >
                    Clear Specification Image
                  </button>
                </div>
              ) : null}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Exchange Policy
              </label>

              <textarea
                value={exchangePolicy}
                onChange={(event) => setExchangePolicy(event.target.value)}
                placeholder="Write the exchange, rescheduling, or cancellation policy for this service."
                className="min-h-[120px] w-full rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Refund Policy
              </label>

              <textarea
                value={refundPolicy}
                onChange={(event) => setRefundPolicy(event.target.value)}
                placeholder="Write the refund policy for this service."
                className="min-h-[120px] w-full rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                About the Brand
              </label>

              <textarea
                value={aboutBrand}
                onChange={(event) => setAboutBrand(event.target.value)}
                placeholder="Write about the brand, vendor, or service quality."
                className="min-h-[140px] w-full rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Brand Image URL
              </label>

              <input
                type="text"
                value={brandImage}
                onChange={(event) => setBrandImage(event.target.value)}
                placeholder="Paste a brand image URL or select one from the uploaded images"
                className="w-full rounded-full border border-gray-200 bg-white px-5 py-3 text-sm outline-none focus:border-black"
              />

              {brandImage ? (
                <div className="mt-4 w-40 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <div className="aspect-square overflow-hidden bg-gray-100">
                    <img
                      src={brandImage}
                      alt="Brand preview"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setBrandImage("")}
                    className="w-full bg-white px-3 py-2 text-xs text-red-600 underline"
                  >
                    Clear Brand Image
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || uploadingImages || categories.length === 0}
          className="w-full rounded-full bg-black py-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Updating Service..." : "Update Service"}
        </button>
      </form>
    </div>
  );
}
