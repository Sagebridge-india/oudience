import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import RestaurantForm from "@/components/vendor/restaurants/RestaurantForm";

export default function AddRestaurantPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/vendor/restaurants"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-black"
        >
          <ChevronLeft size={17} />
          Back to restaurants
        </Link>

        <h1 className="text-2xl font-bold text-gray-950">Add Restaurant</h1>
        <p className="mt-1 text-sm text-gray-500">
          Create your restaurant profile and submit it for admin approval.
        </p>
      </div>

      <RestaurantForm mode="create" />
    </div>
  );
}