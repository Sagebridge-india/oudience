"use client";

import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useMemo, useState } from "react";

type CategoryOption = {
  id: string;
  name: string;
};

type ProductStatus = "DRAFT" | "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";

type SpecificationRow = {
  id: string;
  label: string;
  value: string;
};

type ProductOptionRow = {
  id: string;
  name: string;
  valuesText: string;
};

type ProductVariantRow = {
  id: string;
  title: string;
  sku: string;
  options: Record<string, string>;
  price: string;
  currency: string;
  stock: string;
  image: string;
  isActive: boolean;
  isDefault: boolean;
};

type ProductForEdit = {
  id: string;
  title: string;
  categoryId: string;
  description?: string | null;
  price: number | string;
  currency: string;
  stock: number;
  images: string[];
  status: ProductStatus;

  specifications?: unknown;
  specificationImage?: string | null;
  exchangePolicy?: string | null;
  refundPolicy?: string | null;
  aboutBrand?: string | null;
  brandImage?: string | null;

  options?: {
    id?: string;
    name?: string;
    values?: unknown;
    sortOrder?: number;
  }[];

  variants?: {
    id?: string;
    title?: string;
    sku?: string | null;
    options?: unknown;
    price?: number | string;
    currency?: string;
    stock?: number;
    image?: string | null;
    isActive?: boolean;
    isDefault?: boolean;
  }[];
};

type ProductEditFormProps = {
  product: ProductForEdit;
  categories: CategoryOption[];
};

type UploadResponse = {
  success?: boolean;
  message?: string;
  urls?: string[];
};

type CleanProductOption = {
  name: string;
  values: string[];
  sortOrder: number;
};

type UploadTarget = "product" | "gallery" | "specification" | "brand";

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getStringValue(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value);
}

function createSpecificationRow(): SpecificationRow {
  return {
    id: createId("specification"),
    label: "",
    value: "",
  };
}

function createProductOptionRow(): ProductOptionRow {
  return {
    id: createId("option"),
    name: "",
    valuesText: "",
  };
}

function getImageListFromText(value: string) {
  return value
    .split(/[\r\n,]+/)
    .map((url) => url.trim())
    .filter(Boolean);
}

function mergeUniqueImages(currentImages: string[], newImages: string[]) {
  return Array.from(
    new Set(
      [...currentImages, ...newImages]
        .map((image) => image.trim())
        .filter(Boolean)
    )
  );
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
        id: `initial-specification-${index}`,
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

function getOptionValuesFromUnknown(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value === "string") {
    return value;
  }

  return "";
}

function getOptionValues(value: string) {
  const values: string[] = [];
  const usedValues = new Set<string>();

  value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .forEach((item) => {
      const normalizedItem = item.toLowerCase();

      if (usedValues.has(normalizedItem)) {
        return;
      }

      usedValues.add(normalizedItem);
      values.push(item);
    });

  return values;
}

function getCleanProductOptions(rows: ProductOptionRow[]): CleanProductOption[] {
  const usedNames = new Set<string>();

  return rows
    .map((row, index) => {
      const name = row.name.trim();
      const values = getOptionValues(row.valuesText);

      if (!name || values.length === 0) {
        return null;
      }

      const normalizedName = name.toLowerCase();

      if (usedNames.has(normalizedName)) {
        return null;
      }

      usedNames.add(normalizedName);

      return {
        name,
        values,
        sortOrder: index,
      };
    })
    .filter((option): option is CleanProductOption => Boolean(option));
}

function getVariantOptions(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  const options: Record<string, string> = {};

  Object.entries(record).forEach(([key, optionValue]) => {
    const name = String(key || "").trim();
    const selectedValue = String(optionValue || "").trim();

    if (name && selectedValue) {
      options[name] = selectedValue;
    }
  });

  return options;
}

function getVariantTitle(
  selectedOptions: Record<string, string>,
  options: CleanProductOption[]
) {
  return options
    .map((option) => selectedOptions[option.name])
    .filter(Boolean)
    .join(" / ");
}

function getVariantSignature(
  selectedOptions: Record<string, string>,
  options: CleanProductOption[]
) {
  return options
    .map((option) => `${option.name}:${selectedOptions[option.name] || ""}`)
    .join("|")
    .toLowerCase();
}

function getVariantCombinations(options: CleanProductOption[]) {
  const combinations: Record<string, string>[] = [];

  function build(index: number, selectedOptions: Record<string, string>) {
    const currentOption = options[index];

    if (!currentOption) {
      combinations.push(selectedOptions);
      return;
    }

    currentOption.values.forEach((value) => {
      build(index + 1, {
        ...selectedOptions,
        [currentOption.name]: value,
      });
    });
  }

  build(0, {});

  return combinations;
}

function getCleanProductVariants(
  variants: ProductVariantRow[],
  options: CleanProductOption[]
) {
  if (options.length === 0) {
    return [];
  }

  return variants
    .map((variant) => {
      const selectedOptions = options.reduce<Record<string, string>>(
        (result, option) => {
          const value = String(variant.options[option.name] || "").trim();

          if (value) {
            result[option.name] = value;
          }

          return result;
        },
        {}
      );

      return {
        title:
          variant.title.trim() || getVariantTitle(selectedOptions, options),
        sku: variant.sku.trim() || null,
        options: selectedOptions,
        price: variant.price,
        currency: variant.currency || "AED",
        stock: Math.max(0, Number(variant.stock || 0)),
        image: variant.image.trim() || null,
        isActive: variant.isActive,
        isDefault: variant.isDefault,
      };
    })
    .filter((variant) => {
      const price = Number(variant.price);

      return (
        variant.title &&
        Number.isFinite(price) &&
        price > 0 &&
        Object.keys(variant.options).length === options.length
      );
    });
}

function getInitialProductOptions(product: ProductForEdit): ProductOptionRow[] {
  if (!Array.isArray(product.options)) {
    return [];
  }

  return product.options
    .map((option, index) => {
      const name = String(option.name || "").trim();

      if (!name) {
        return null;
      }

      return {
        id: option.id || `initial-option-${index}`,
        name,
        valuesText: getOptionValuesFromUnknown(option.values),
      };
    })
    .filter((option): option is ProductOptionRow => Boolean(option));
}

function getInitialProductVariants(product: ProductForEdit): ProductVariantRow[] {
  if (!Array.isArray(product.variants)) {
    return [];
  }

  return product.variants
    .map((variant, index) => {
      const title = String(variant.title || "").trim();

      if (!title) {
        return null;
      }

      return {
        id: variant.id || `initial-variant-${index}`,
        title,
        sku: variant.sku || "",
        options: getVariantOptions(variant.options),
        price: getStringValue(variant.price || product.price),
        currency: variant.currency || product.currency || "AED",
        stock: getStringValue(variant.stock || 0),
        image: variant.image || "",
        isActive: variant.isActive !== false,
        isDefault: Boolean(variant.isDefault),
      };
    })
    .filter((variant): variant is ProductVariantRow => Boolean(variant));
}

function UploadIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 15.5V17.25C5 18.77 6.23 20 7.75 20H16.25C17.77 20 19 18.77 19 17.25V15.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function ProductEditForm({
  product,
  categories,
}: ProductEditFormProps) {
  const router = useRouter();

  const initialImages = Array.isArray(product.images)
    ? product.images.filter(Boolean)
    : [];

  const [title, setTitle] = useState(product.title || "");
  const [categoryId, setCategoryId] = useState(
    product.categoryId || categories[0]?.id || ""
  );
  const [description, setDescription] = useState(product.description || "");
  const [price, setPrice] = useState(getStringValue(product.price));
  const [currency, setCurrency] = useState(product.currency || "AED");
  const [stock, setStock] = useState(getStringValue(product.stock || 0));
  const [status, setStatus] = useState<ProductStatus>(
    product.status || "DRAFT"
  );

  const [productImageUrl, setProductImageUrl] = useState(
    initialImages[0] || ""
  );
  const [galleryImageUrls, setGalleryImageUrls] = useState<string[]>(
    initialImages.slice(1)
  );

  const [specifications, setSpecifications] = useState<SpecificationRow[]>(
    getInitialSpecificationRows(product.specifications)
  );
  const [specificationImage, setSpecificationImage] = useState(
    product.specificationImage || ""
  );
  const [exchangePolicy, setExchangePolicy] = useState(
    product.exchangePolicy || ""
  );
  const [refundPolicy, setRefundPolicy] = useState(product.refundPolicy || "");
  const [aboutBrand, setAboutBrand] = useState(product.aboutBrand || "");
  const [brandImage, setBrandImage] = useState(product.brandImage || "");

  const [productOptions, setProductOptions] = useState<ProductOptionRow[]>(
    getInitialProductOptions(product)
  );
  const [productVariants, setProductVariants] = useState<ProductVariantRow[]>(
    getInitialProductVariants(product)
  );

  const [uploadingTarget, setUploadingTarget] = useState<UploadTarget | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const allProductImages = useMemo(() => {
    return mergeUniqueImages(
      productImageUrl ? [productImageUrl] : [],
      galleryImageUrls
    );
  }, [productImageUrl, galleryImageUrls]);

  const galleryImageText = useMemo(() => {
    return galleryImageUrls.join("\n");
  }, [galleryImageUrls]);

  const cleanOptions = useMemo(() => {
    return getCleanProductOptions(productOptions);
  }, [productOptions]);

  const totalVariantStock = useMemo(() => {
    return productVariants
      .filter((variant) => variant.isActive)
      .reduce((total, variant) => {
        return total + Math.max(0, Number(variant.stock || 0));
      }, 0);
  }, [productVariants]);

  function removeImage(urlToRemove: string) {
    if (productImageUrl === urlToRemove) {
      setProductImageUrl("");
    }

    setGalleryImageUrls((currentImages) =>
      currentImages.filter((url) => url !== urlToRemove)
    );

    if (specificationImage === urlToRemove) {
      setSpecificationImage("");
    }

    if (brandImage === urlToRemove) {
      setBrandImage("");
    }

    setProductVariants((currentVariants) =>
      currentVariants.map((variant) =>
        variant.image === urlToRemove ? { ...variant, image: "" } : variant
      )
    );
  }

  function updateSpecification(
    id: string,
    field: "label" | "value",
    value: string
  ) {
    setSpecifications((currentRows) =>
      currentRows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row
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

  function addProductOption() {
    setProductOptions((currentOptions) => [
      ...currentOptions,
      createProductOptionRow(),
    ]);
  }

  function updateProductOption(
    id: string,
    field: "name" | "valuesText",
    value: string
  ) {
    setProductOptions((currentOptions) =>
      currentOptions.map((option) =>
        option.id === id ? { ...option, [field]: value } : option
      )
    );

    setProductVariants([]);
  }

  function removeProductOption(id: string) {
    setProductOptions((currentOptions) =>
      currentOptions.filter((option) => option.id !== id)
    );
    setProductVariants([]);
  }

  function generateVariants() {
    const options = getCleanProductOptions(productOptions);

    if (options.length === 0) {
      setErrorMessage(
        "Add at least one product option with values before generating variants."
      );
      return;
    }

    const combinations = getVariantCombinations(options);
    const existingVariantMap = new Map<string, ProductVariantRow>();

    productVariants.forEach((variant) => {
      existingVariantMap.set(getVariantSignature(variant.options, options), variant);
    });

    const generatedVariants = combinations.map((combination, index) => {
      const signature = getVariantSignature(combination, options);
      const existingVariant = existingVariantMap.get(signature);

      if (existingVariant) {
        return existingVariant;
      }

      return {
        id: `variant-${Date.now()}-${index}-${Math.random()
          .toString(36)
          .slice(2)}`,
        title: getVariantTitle(combination, options),
        sku: "",
        options: combination,
        price: price || "0",
        currency,
        stock: stock || "0",
        image: productImageUrl,
        isActive: true,
        isDefault: index === 0,
      };
    });

    if (
      generatedVariants.length > 0 &&
      generatedVariants.every((variant) => !variant.isDefault)
    ) {
      generatedVariants[0] = {
        ...generatedVariants[0],
        isDefault: true,
      };
    }

    setProductVariants(generatedVariants);
    setMessage("Product variants generated successfully.");
    setErrorMessage("");
  }

  function updateVariant<K extends keyof ProductVariantRow>(
    id: string,
    field: K,
    value: ProductVariantRow[K]
  ) {
    setProductVariants((currentVariants) =>
      currentVariants.map((variant) => {
        if (field === "isDefault" && value === true && variant.id !== id) {
          return {
            ...variant,
            isDefault: false,
          };
        }

        if (variant.id !== id) {
          return variant;
        }

        return {
          ...variant,
          [field]: value,
        };
      })
    );
  }

  function removeVariant(id: string) {
    setProductVariants((currentVariants) => {
      const remainingVariants = currentVariants.filter(
        (variant) => variant.id !== id
      );

      if (
        remainingVariants.length > 0 &&
        remainingVariants.every((variant) => !variant.isDefault)
      ) {
        return [
          {
            ...remainingVariants[0],
            isDefault: true,
          },
          ...remainingVariants.slice(1),
        ];
      }

      return remainingVariants;
    });
  }

  async function handleImageUpload(
    event: ChangeEvent<HTMLInputElement>,
    target: UploadTarget
  ) {
    const files = Array.from(event.target.files || []);

    if (!files.length) {
      return;
    }

    try {
      setUploadingTarget(target);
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

      if (!uploadedUrls.length) {
        setErrorMessage("No image URL was returned after upload.");
        return;
      }

      if (target === "product") {
        const [firstImage, ...remainingImages] = uploadedUrls;
        setProductImageUrl(firstImage);

        if (remainingImages.length > 0) {
          setGalleryImageUrls((currentImages) =>
            mergeUniqueImages(currentImages, remainingImages)
          );
        }
      }

      if (target === "gallery") {
        setGalleryImageUrls((currentImages) =>
          mergeUniqueImages(currentImages, uploadedUrls)
        );
      }

      if (target === "specification") {
        setSpecificationImage(uploadedUrls[0]);
      }

      if (target === "brand") {
        setBrandImage(uploadedUrls[0]);
      }

      setMessage(data.message || "Images uploaded successfully.");
      event.target.value = "";
    } catch (error) {
      console.error("PRODUCT_IMAGE_UPLOAD_ERROR", error);
      setErrorMessage("Something went wrong while uploading images.");
    } finally {
      setUploadingTarget(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setLoading(true);
      setMessage("");
      setErrorMessage("");

      const options = getCleanProductOptions(productOptions);
      const variants = getCleanProductVariants(productVariants, options);

      if (options.length > 0 && variants.length === 0) {
        setErrorMessage(
          "Please generate and configure at least one product variant before saving this product."
        );
        return;
      }

      const response = await fetch(`/api/vendor/products/${product.id}`, {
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
          stock,
          status,
          images: allProductImages.join("\n"),
          specifications: getCleanSpecifications(specifications),
          specificationImage,
          exchangePolicy,
          refundPolicy,
          aboutBrand,
          brandImage,
          options,
          variants,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        setErrorMessage(data.message || "Unable to update the product.");
        return;
      }

      setMessage(data.message || "Product updated successfully.");
      router.refresh();
    } catch (error) {
      console.error("UPDATE_PRODUCT_ERROR", error);
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
      {message ? (
        <div className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400">
          {message}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-5">
            <p className="text-sm font-medium text-brand-500">
              Product Details
            </p>

            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Basic Information
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Product Title
              </label>

              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Handmade Wooden Bowl"
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30"
                required
              />
            </div>

            <div className="lg:col-span-4">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Category
              </label>

              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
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

            <div className="lg:col-span-12">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Description
              </label>

              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Write a detailed product description."
                className="min-h-[140px] w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Base Price
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="100"
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30"
                required
              />
            </div>

            <div className="lg:col-span-3">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Currency
              </label>

              <select
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="AED">AED</option>
                <option value="USD">USD</option>
                <option value="INR">INR</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Base Stock
              </label>

              <input
                type="number"
                min="0"
                value={stock}
                onChange={(event) => setStock(event.target.value)}
                placeholder="10"
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30"
              />

              {productVariants.length > 0 ? (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Variant stock total: {totalVariantStock}. Variant stock will
                  be used when variations exist.
                </p>
              ) : null}
            </div>

            <div className="lg:col-span-3">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Status
              </label>

              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ProductStatus)
                }
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-5">
            <p className="text-sm font-medium text-brand-500">Media</p>

            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Product Image and Gallery
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Product Image
              </label>

              <input
                id="product-image-upload"
                type="file"
                accept="image/*"
                onChange={(event) => handleImageUpload(event, "product")}
                disabled={Boolean(uploadingTarget)}
                className="hidden"
              />

              <label
                htmlFor="product-image-upload"
                className="flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 text-center text-gray-700 transition hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                  <UploadIcon />
                </span>

                <span className="text-sm font-semibold">
                  {uploadingTarget === "product"
                    ? "Uploading Product Image..."
                    : "Upload Product Image"}
                </span>
              </label>

              <input
                type="text"
                value={productImageUrl}
                onChange={(event) => setProductImageUrl(event.target.value)}
                placeholder="/uploads/products/main-image.jpg"
                className="mt-4 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30"
              />

              {productImageUrl ? (
                <div className="mt-4 h-32 w-32 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800">
                  <img
                    src={productImageUrl}
                    alt="Product preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Gallery Images
              </label>

              <input
                id="gallery-image-upload"
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => handleImageUpload(event, "gallery")}
                disabled={Boolean(uploadingTarget)}
                className="hidden"
              />

              <label
                htmlFor="gallery-image-upload"
                className="flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 text-center text-gray-700 transition hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                  <UploadIcon />
                </span>

                <span className="text-sm font-semibold">
                  {uploadingTarget === "gallery"
                    ? "Uploading Gallery Images..."
                    : "Upload Gallery Images"}
                </span>
              </label>

              <textarea
                value={galleryImageText}
                onChange={(event) =>
                  setGalleryImageUrls(getImageListFromText(event.target.value))
                }
                placeholder={`/uploads/products/one.jpg\n/uploads/products/two.jpg`}
                className="mt-4 min-h-[88px] w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30"
              />
            </div>
          </div>

          {allProductImages.length > 0 ? (
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-5">
              {allProductImages.map((url, index) => (
                <div
                  key={`${url}-${index}`}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-white/[0.03]"
                >
                  <div className="aspect-square overflow-hidden bg-gray-100 dark:bg-gray-900">
                    <img
                      src={url}
                      alt="Uploaded product preview"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="space-y-2 p-3">
                    <p className="truncate text-xs text-gray-600 dark:text-gray-400">
                      {url}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSpecificationImage(url)}
                        className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                      >
                        Specification
                      </button>

                      <button
                        type="button"
                        onClick={() => setBrandImage(url)}
                        className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                      >
                        Brand
                      </button>

                      <button
                        type="button"
                        onClick={() => removeImage(url)}
                        className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-sm font-medium text-brand-500">
                Product Variations
              </p>

              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                Options and Variants
              </h2>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Add flexible options such as Size, Color, Material, Storage,
                Warranty, or any custom variation.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={addProductOption}
                className="rounded-lg bg-gray-200 px-4 py-2.5 text-sm font-medium text-gray-900 hover:bg-gray-300"
              >
                Add Option
              </button>

              <button
                type="button"
                onClick={generateVariants}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
              >
                Generate Variants
              </button>

              {(productOptions.length > 0 || productVariants.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setProductOptions([]);
                    setProductVariants([]);
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                >
                  Clear Variations
                </button>
              )}
            </div>
          </div>

          {productOptions.length > 0 ? (
            <div className="space-y-4">
              {productOptions.map((option, index) => (
                <div
                  key={option.id}
                  className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900 lg:grid-cols-[220px_1fr_auto]"
                >
                  <input
                    type="text"
                    value={option.name}
                    onChange={(event) =>
                      updateProductOption(
                        option.id,
                        "name",
                        event.target.value
                      )
                    }
                    placeholder={index === 0 ? "Size" : "Color"}
                    className="h-11 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white/90"
                  />

                  <input
                    type="text"
                    value={option.valuesText}
                    onChange={(event) =>
                      updateProductOption(
                        option.id,
                        "valuesText",
                        event.target.value
                      )
                    }
                    placeholder={
                      index === 0 ? "S, M, L, XL" : "Red, Blue, White"
                    }
                    className="h-11 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white/90"
                  />

                  <button
                    type="button"
                    onClick={() => removeProductOption(option.id)}
                    className="h-11 rounded-lg border border-red-200 bg-red-50 px-4 text-sm font-medium text-red-600 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-6 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">
              No product options added yet.
            </div>
          )}

          {productVariants.length > 0 ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  Generated Variants
                </h3>

                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                  {productVariants.length} variant
                  {productVariants.length === 1 ? "" : "s"}
                </span>
              </div>

              {productVariants.map((variant) => (
                <div
                  key={variant.id}
                  className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]"
                >
                  <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                        {variant.title || "Product Variant"}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-2">
                        {cleanOptions.map((option) => (
                          <span
                            key={`${variant.id}-${option.name}`}
                            className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                          >
                            {option.name}: {variant.options[option.name]}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeVariant(variant.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                    >
                      Remove Variant
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <input
                      type="text"
                      value={variant.title}
                      onChange={(event) =>
                        updateVariant(variant.id, "title", event.target.value)
                      }
                      placeholder="Variant title"
                      className="h-11 rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 lg:col-span-3"
                    />

                    <input
                      type="text"
                      value={variant.sku}
                      onChange={(event) =>
                        updateVariant(variant.id, "sku", event.target.value)
                      }
                      placeholder="SKU"
                      className="h-11 rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 lg:col-span-2"
                    />

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={variant.price}
                      onChange={(event) =>
                        updateVariant(variant.id, "price", event.target.value)
                      }
                      placeholder="Price"
                      className="h-11 rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 lg:col-span-2"
                    />

                    <input
                      type="number"
                      min="0"
                      value={variant.stock}
                      onChange={(event) =>
                        updateVariant(variant.id, "stock", event.target.value)
                      }
                      placeholder="Stock"
                      className="h-11 rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 lg:col-span-2"
                    />

                    <input
                      type="text"
                      value={variant.image}
                      onChange={(event) =>
                        updateVariant(variant.id, "image", event.target.value)
                      }
                      placeholder="Variant image URL"
                      className="h-11 rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 lg:col-span-3"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <label className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
                      <input
                        type="checkbox"
                        checked={variant.isActive}
                        onChange={(event) =>
                          updateVariant(
                            variant.id,
                            "isActive",
                            event.target.checked
                          )
                        }
                      />
                      Active
                    </label>

                    <label className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
                      <input
                        type="radio"
                        name="defaultVariant"
                        checked={variant.isDefault}
                        onChange={() =>
                          updateVariant(variant.id, "isDefault", true)
                        }
                      />
                      Default Variant
                    </label>

                    {allProductImages.length > 0 ? (
                      <select
                        value={variant.image}
                        onChange={(event) =>
                          updateVariant(
                            variant.id,
                            "image",
                            event.target.value
                          )
                        }
                        className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                      >
                        <option value="">Select Uploaded Image</option>
                        {allProductImages.map((image) => (
                          <option key={`${variant.id}-${image}`} value={image}>
                            {image}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-5">
            <p className="text-sm font-medium text-brand-500">
              Product Detail Page
            </p>

            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Specifications and Policies
            </h2>
          </div>

          <div className="space-y-5">
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Specifications
                </label>

                <button
                  type="button"
                  onClick={addSpecificationRow}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  Add Specification
                </button>
              </div>

              <div className="space-y-3">
                {specifications.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900 md:grid-cols-[1fr_1fr_auto]"
                  >
                    <input
                      type="text"
                      value={row.label}
                      onChange={(event) =>
                        updateSpecification(row.id, "label", event.target.value)
                      }
                      placeholder="Example: Material"
                      className="h-11 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white/90"
                    />

                    <input
                      type="text"
                      value={row.value}
                      onChange={(event) =>
                        updateSpecification(row.id, "value", event.target.value)
                      }
                      placeholder="Example: Cotton"
                      className="h-11 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white/90"
                    />

                    <button
                      type="button"
                      onClick={() => removeSpecificationRow(row.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={specificationImage}
              onChange={(event) => setSpecificationImage(event.target.value)}
              placeholder="Specification image URL"
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />

            <input
              type="text"
              value={brandImage}
              onChange={(event) => setBrandImage(event.target.value)}
              placeholder="Brand image URL"
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />

            <textarea
              value={exchangePolicy}
              onChange={(event) => setExchangePolicy(event.target.value)}
              placeholder="Exchange policy"
              className="min-h-[110px] w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />

            <textarea
              value={refundPolicy}
              onChange={(event) => setRefundPolicy(event.target.value)}
              placeholder="Refund policy"
              className="min-h-[110px] w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />

            <textarea
              value={aboutBrand}
              onChange={(event) => setAboutBrand(event.target.value)}
              placeholder="About brand"
              className="min-h-[130px] w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />
          </div>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-gray-200 px-5 py-2.5 text-sm font-medium text-gray-900 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Updating Product..." : "Update Product"}
          </button>
        </div>
      </form>
    </div>
  );
}