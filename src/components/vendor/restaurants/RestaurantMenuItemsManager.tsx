"use client";

import { FormEvent, useMemo, useState } from "react";

type RestaurantSummary = {
  id: string;
  name: string;
  currency: string;
};

type RestaurantMenuItemSummary = {
  id: string;
  restaurantId: string;
  name: string;
  slug: string;
  description: string | null;
  price: string | number;
  currency: string;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string | Date;
  updatedAt: string | Date;
};

type RestaurantMenuItemsManagerProps = {
  restaurant: RestaurantSummary;
  initialMenuItems: RestaurantMenuItemSummary[];
};

type MessageState = {
  type: "success" | "error";
  text: string;
} | null;

type MenuFormState = {
  name: string;
  description: string;
  price: string;
  currency: string;
  image: string;
  isActive: boolean;
  sortOrder: string;
};

const initialFormState: MenuFormState = {
  name: "",
  description: "",
  price: "",
  currency: "AED",
  image: "",
  isActive: true,
  sortOrder: "0",
};

const inputClassName =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30";

const textareaClassName =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30";

function formatCurrency(currency: string, amount: string | number) {
  const value = Number(amount);

  if (!Number.isFinite(value)) {
    return `${currency} 0.00`;
  }

  return `${currency} ${value.toFixed(2)}`;
}

function getDateLabel(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function RestaurantMenuItemsManager({
  restaurant,
  initialMenuItems,
}: RestaurantMenuItemsManagerProps) {
  const [menuItems, setMenuItems] =
    useState<RestaurantMenuItemSummary[]>(initialMenuItems);
  const [formState, setFormState] = useState<MenuFormState>({
    ...initialFormState,
    currency: restaurant.currency || "AED",
  });
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<MessageState>(null);

  const activeMenuItemsCount = useMemo(() => {
    return menuItems.filter((menuItem) => menuItem.isActive).length;
  }, [menuItems]);

  function updateField<K extends keyof MenuFormState>(
    field: K,
    value: MenuFormState[K]
  ) {
    setFormState((currentState) => ({
      ...currentState,
      [field]: value,
    }));
  }

  function resetForm() {
    setFormState({
      ...initialFormState,
      currency: restaurant.currency || "AED",
    });
    setEditingMenuItemId(null);
    setMessage(null);
  }

  function handleEdit(menuItem: RestaurantMenuItemSummary) {
    setEditingMenuItemId(menuItem.id);
    setFormState({
      name: menuItem.name || "",
      description: menuItem.description || "",
      price: String(menuItem.price || ""),
      currency: menuItem.currency || restaurant.currency || "AED",
      image: menuItem.image || "",
      isActive: menuItem.isActive,
      sortOrder: String(menuItem.sortOrder || 0),
    });

    setMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const priceValue = Number(formState.price);

    if (!formState.name.trim()) {
      setMessage({
        type: "error",
        text: "Menu name is required.",
      });
      return;
    }

    if (!Number.isFinite(priceValue) || priceValue < 0) {
      setMessage({
        type: "error",
        text: "A valid menu price is required.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      setMessage(null);

      const endpoint = editingMenuItemId
        ? `/api/vendor/restaurants/${restaurant.id}/menu-items/${editingMenuItemId}`
        : `/api/vendor/restaurants/${restaurant.id}/menu-items`;

      const response = await fetch(endpoint, {
        method: editingMenuItemId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          name: formState.name,
          description: formState.description,
          price: formState.price,
          currency: formState.currency,
          image: formState.image,
          isActive: formState.isActive,
          sortOrder: formState.sortOrder,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Unable to save menu item.");
      }

      const savedMenuItem = result.menuItem as RestaurantMenuItemSummary;

      setMenuItems((currentItems) => {
        if (editingMenuItemId) {
          return currentItems
            .map((item) => (item.id === savedMenuItem.id ? savedMenuItem : item))
            .sort((firstItem, secondItem) => {
              return firstItem.sortOrder - secondItem.sortOrder;
            });
        }

        return [savedMenuItem, ...currentItems].sort((firstItem, secondItem) => {
          return firstItem.sortOrder - secondItem.sortOrder;
        });
      });

      setMessage({
        type: "success",
        text: editingMenuItemId
          ? "Menu item updated successfully."
          : "Menu item created successfully.",
      });

      setFormState({
        ...initialFormState,
        currency: restaurant.currency || "AED",
      });
      setEditingMenuItemId(null);
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error ? error.message : "Unable to save menu item.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(menuItemId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this menu item?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsDeletingId(menuItemId);
      setMessage(null);

      const response = await fetch(
        `/api/vendor/restaurants/${restaurant.id}/menu-items/${menuItemId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Unable to delete menu item.");
      }

      setMenuItems((currentItems) =>
        currentItems.filter((item) => item.id !== menuItemId)
      );

      if (editingMenuItemId === menuItemId) {
        resetForm();
      }

      setMessage({
        type: "success",
        text: "Menu item deleted successfully.",
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to delete menu item.",
      });
    } finally {
      setIsDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03] lg:p-7">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">
              Restaurant Menu Packages
            </h2>

            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Add menu or package options for table reservations. The selected
              menu price will be used during checkout.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              Total: {menuItems.length}
            </span>

            <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400">
              Active: {activeMenuItemsCount}
            </span>
          </div>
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

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="menuName"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Menu / Package Name <span className="text-error-500">*</span>
              </label>

              <input
                id="menuName"
                type="text"
                value={formState.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Example: Premium Dinner Package"
                className={inputClassName}
              />
            </div>

            <div>
              <label
                htmlFor="menuPrice"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Price <span className="text-error-500">*</span>
              </label>

              <input
                id="menuPrice"
                type="number"
                min="0"
                step="0.01"
                value={formState.price}
                onChange={(event) => updateField("price", event.target.value)}
                placeholder="100"
                className={inputClassName}
              />
            </div>

            <div>
              <label
                htmlFor="menuCurrency"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Currency
              </label>

              <select
                id="menuCurrency"
                value={formState.currency}
                onChange={(event) =>
                  updateField("currency", event.target.value)
                }
                className={inputClassName}
              >
                <option value="AED">AED</option>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="menuSortOrder"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Sort Order
              </label>

              <input
                id="menuSortOrder"
                type="number"
                value={formState.sortOrder}
                onChange={(event) =>
                  updateField("sortOrder", event.target.value)
                }
                placeholder="0"
                className={inputClassName}
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="menuImage"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Image URL
              </label>

              <input
                id="menuImage"
                type="text"
                value={formState.image}
                onChange={(event) => updateField("image", event.target.value)}
                placeholder="/uploads/restaurants/menu-package.jpg"
                className={inputClassName}
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="menuDescription"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Description
              </label>

              <textarea
                id="menuDescription"
                rows={4}
                value={formState.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                placeholder="Describe what is included in this menu or package."
                className={textareaClassName}
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="menuIsActive"
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                <input
                  id="menuIsActive"
                  type="checkbox"
                  checked={formState.isActive}
                  onChange={(event) =>
                    updateField("isActive", event.target.checked)
                  }
                  className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                />
                Active Menu Item
              </label>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-5 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={resetForm}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              Clear
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-full bg-gray-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-gray-900"
            >
              {isSubmitting
                ? editingMenuItemId
                  ? "Saving Changes..."
                  : "Creating Menu Item..."
                : editingMenuItemId
                  ? "Save Changes"
                  : "Create Menu Item"}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03] lg:p-7">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">
            Menu Items
          </h2>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            These options will be visible on the restaurant detail page.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] table-auto">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800">
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 dark:text-gray-400">
                  Menu
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 dark:text-gray-400">
                  Price
                </th>
                <th className="px-4 py-3 text-center text-sm font-medium text-gray-500 dark:text-gray-400">
                  Sort
                </th>
                <th className="px-4 py-3 text-center text-sm font-medium text-gray-500 dark:text-gray-400">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 dark:text-gray-400">
                  Created
                </th>
                <th className="px-4 py-3 text-right text-sm font-medium text-gray-500 dark:text-gray-400">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {menuItems.length > 0 ? (
                menuItems.map((menuItem) => (
                  <tr
                    key={menuItem.id}
                    className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-14 w-14 overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800">
                          {menuItem.image ? (
                            <img
                              src={menuItem.image}
                              alt={menuItem.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-gray-500">
                              {menuItem.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>

                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {menuItem.name}
                          </p>

                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            {menuItem.description || "No description added."}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4 text-sm font-medium text-gray-900 dark:text-white">
                      {formatCurrency(menuItem.currency, menuItem.price)}
                    </td>

                    <td className="px-4 py-4 text-center text-sm text-gray-700 dark:text-gray-300">
                      {menuItem.sortOrder}
                    </td>

                    <td className="px-4 py-4 text-center">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                          menuItem.isActive
                            ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                            : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                        }`}
                      >
                        {menuItem.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                      {getDateLabel(menuItem.createdAt)}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(menuItem)}
                          disabled={isDeletingId === menuItem.id}
                          className="inline-flex items-center justify-center rounded-full border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(menuItem.id)}
                          disabled={isDeletingId === menuItem.id}
                          className="inline-flex items-center justify-center rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isDeletingId === menuItem.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                  >
                    No menu items found. Create your first restaurant menu or
                    reservation package.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}