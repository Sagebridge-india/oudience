"use client";

import { useMemo, useState } from "react";

type DetailImageGalleryProps = {
  title: string;
  images: string[];
};

export default function DetailImageGallery({
  title,
  images,
}: DetailImageGalleryProps) {
  const safeImages = useMemo(() => {
    const filteredImages = images.filter(Boolean);

    if (filteredImages.length > 0) {
      return filteredImages;
    }

    return ["/placeholder-product.jpg"];
  }, [images]);

  const [activeImage, setActiveImage] = useState(safeImages[0]);

  return (
    <div className="w-full">
      <div className="flex gap-4">
        <div className="flex w-14 shrink-0 flex-col gap-3">
          {safeImages.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              onClick={() => setActiveImage(image)}
              className={`overflow-hidden rounded-xl border bg-white ${
                activeImage === image
                  ? "border-black"
                  : "border-gray-200 hover:border-gray-400"
              }`}
            >
              <img
                src={image}
                alt={`${title} thumbnail ${index + 1}`}
                className="h-16 w-full object-cover"
              />
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-hidden rounded-3xl bg-gray-100">
          <img
            src={activeImage}
            alt={title}
            className="h-[280px] w-full object-cover sm:h-[360px] lg:h-[430px]"
          />
        </div>
      </div>

      <div className="mt-6 rounded-3xl bg-[#f3f4ff] p-6">
        <h3 className="font-heading text-base uppercase text-gray-900">
          Payment & Security
        </h3>

        <div className="mt-4 flex flex-wrap gap-2">
          {["AMEX", "Apple Pay", "Diners", "Discover", "G Pay", "JCB", "Mastercard", "PayPal", "VISA"].map(
            (item) => (
              <span
                key={item}
                className="rounded bg-white px-2.5 py-1 text-[10px] font-semibold text-gray-700 shadow-sm"
              >
                {item}
              </span>
            )
          )}
        </div>

        <p className="mt-5 text-sm leading-6 text-gray-600">
          Your payment information is processed securely. We do not store credit
          card details nor have access to your credit card information.
        </p>
      </div>
    </div>
  );
}