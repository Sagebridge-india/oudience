"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "../context/SidebarContext";
import { ChevronDownIcon, HorizontaLDots } from "../icons/index";

type NavSubItem = {
  name: string;
  path: string;
  pro?: boolean;
  new?: boolean;
};

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  subItems?: NavSubItem[];
};

function DashboardIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4 4.75C4 3.78 4.78 3 5.75 3h4.5C11.22 3 12 3.78 12 4.75v4.5c0 .97-.78 1.75-1.75 1.75h-4.5C4.78 11 4 10.22 4 9.25v-4.5ZM14 4.75C14 3.78 14.78 3 15.75 3h2.5C19.22 3 20 3.78 20 4.75v7.5c0 .97-.78 1.75-1.75 1.75h-2.5C14.78 14 14 13.22 14 12.25v-7.5ZM4 14.75C4 13.78 4.78 13 5.75 13h4.5c.97 0 1.75.78 1.75 1.75v4.5c0 .97-.78 1.75-1.75 1.75h-4.5C4.78 21 4 20.22 4 19.25v-4.5ZM14 16.75c0-.97.78-1.75 1.75-1.75h2.5c.97 0 1.75.78 1.75 1.75v2.5c0 .97-.78 1.75-1.75 1.75h-2.5c-.97 0-1.75-.78-1.75-1.75v-2.5Z" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM3 19.25C3 15.8 5.8 13 9.25 13h.5C13.2 13 16 15.8 16 19.25c0 .97-.78 1.75-1.75 1.75h-9.5C3.78 21 3 20.22 3 19.25ZM17.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM17.25 13c-.5 0-.98.05-1.45.16A7.7 7.7 0 0 1 18 18.5v.75c0 .63-.16 1.22-.44 1.75h2.69c.97 0 1.75-.78 1.75-1.75A6.25 6.25 0 0 0 15.75 13h1.5Z" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 2.5 3.5 6.75v10.5L12 21.5l8.5-4.25V6.75L12 2.5Zm0 2.24 5.26 2.63L12 10 6.74 7.37 12 4.74ZM5.5 9.12l5.5 2.75v6.9L5.5 16.02v-6.9Zm7.5 9.65v-6.9l5.5-2.75v6.9L13 18.77Z" />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M5.25 3h13.5c.72 0 1.36.46 1.59 1.14L22 9v1.25A3.75 3.75 0 0 1 18.25 14c-.97 0-1.86-.37-2.52-.97A3.73 3.73 0 0 1 13.25 14c-.97 0-1.86-.37-2.52-.97A3.73 3.73 0 0 1 8.25 14c-.97 0-1.86-.37-2.52-.97A3.73 3.73 0 0 1 3.25 14 3.75 3.75 0 0 1-.5 10.25V9l1.66-4.86C1.39 3.46 2.03 3 2.75 3h2.5Zm-1 12.5c.41 0 .75.34.75.75V19h14v-2.75a.75.75 0 0 1 1.5 0V20c0 .55-.45 1-1 1h-16c-.55 0-1-.45-1-1v-3.75c0-.41.34-.75.75-.75Z" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M7 2.75a.75.75 0 0 1 1.5 0V4h7V2.75a.75.75 0 0 1 1.5 0V4h1.25A2.75 2.75 0 0 1 21 6.75v11.5A2.75 2.75 0 0 1 18.25 21H5.75A2.75 2.75 0 0 1 3 18.25V6.75A2.75 2.75 0 0 1 5.75 4H7V2.75ZM4.5 9v9.25c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25V9h-15ZM6 12.75c0-.41.34-.75.75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 6 12.75ZM6.75 15.5a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5h-5.5Z" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M3.25 3a.75.75 0 0 0 0 1.5h1.09l2.25 10.13A2.75 2.75 0 0 0 9.27 16.8h7.98a2.75 2.75 0 0 0 2.65-2.03l1.43-5.24A2 2 0 0 0 19.4 7H7.12L6.48 4.13A1.75 1.75 0 0 0 4.77 3H3.25ZM9 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
    </svg>
  );
}

function PaymentIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4.75 5A2.75 2.75 0 0 0 2 7.75v8.5A2.75 2.75 0 0 0 4.75 19h14.5A2.75 2.75 0 0 0 22 16.25v-8.5A2.75 2.75 0 0 0 19.25 5H4.75ZM3.5 8.75v-1c0-.69.56-1.25 1.25-1.25h14.5c.69 0 1.25.56 1.25 1.25v1h-17Zm0 2h17v5.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-5.5ZM6 14.75c0-.41.34-.75.75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5A.75.75 0 0 1 6 14.75Z" />
    </svg>
  );
}

function CategoryIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4 5.75C4 4.78 4.78 4 5.75 4h2.5C9.22 4 10 4.78 10 5.75v2.5C10 9.22 9.22 10 8.25 10h-2.5C4.78 10 4 9.22 4 8.25v-2.5ZM14 5.75C14 4.78 14.78 4 15.75 4h2.5C19.22 4 20 4.78 20 5.75v2.5c0 .97-.78 1.75-1.75 1.75h-2.5C14.78 10 14 9.22 14 8.25v-2.5ZM4 15.75C4 14.78 4.78 14 5.75 14h2.5c.97 0 1.75.78 1.75 1.75v2.5c0 .97-.78 1.75-1.75 1.75h-2.5C4.78 20 4 19.22 4 18.25v-2.5ZM14 15.75c0-.97.78-1.75 1.75-1.75h2.5c.97 0 1.75.78 1.75 1.75v2.5c0 .97-.78 1.75-1.75 1.75h-2.5c-.97 0-1.75-.78-1.75-1.75v-2.5Z" />
    </svg>
  );
}

function CouponIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4.75 5A2.75 2.75 0 0 0 2 7.75v2.1c0 .38.28.7.65.75A1.5 1.5 0 0 1 4 12a1.5 1.5 0 0 1-1.35 1.4.75.75 0 0 0-.65.75v2.1A2.75 2.75 0 0 0 4.75 19h14.5A2.75 2.75 0 0 0 22 16.25v-2.1a.75.75 0 0 0-.65-.75A1.5 1.5 0 0 1 20 12a1.5 1.5 0 0 1 1.35-1.4.75.75 0 0 0 .65-.75v-2.1A2.75 2.75 0 0 0 19.25 5H4.75Zm9.72 4.47a.75.75 0 1 1 1.06 1.06l-5 5a.75.75 0 0 1-1.06-1.06l5-5ZM9.5 10.5a1 1 0 1 1 2 0 1 1 0 0 1-2 0ZM14.5 14.5a1 1 0 1 1 2 0 1 1 0 0 1-2 0Z" />
    </svg>
  );
}

function ReviewIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 3.5a.9.9 0 0 1 .8.5l1.95 3.95 4.36.63a.9.9 0 0 1 .5 1.54l-3.15 3.07.74 4.34a.9.9 0 0 1-1.31.95L12 16.44l-3.9 2.05a.9.9 0 0 1-1.3-.95l.74-4.34-3.15-3.07a.9.9 0 0 1 .5-1.54l4.36-.63L11.2 4a.9.9 0 0 1 .8-.5Z" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 2.75A5.75 5.75 0 0 0 6.25 8.5v2.7c0 .8-.27 1.57-.76 2.2l-.93 1.18A2.25 2.25 0 0 0 6.33 18.2h11.34a2.25 2.25 0 0 0 1.77-3.62l-.93-1.18a3.55 3.55 0 0 1-.76-2.2V8.5A5.75 5.75 0 0 0 12 2.75ZM9.5 19.25a2.5 2.5 0 0 0 5 0h-5Z" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4.75 20A1.75 1.75 0 0 1 3 18.25V5a.75.75 0 0 1 1.5 0v13.25c0 .14.11.25.25.25H20a.75.75 0 0 1 0 1.5H4.75ZM8 16.25v-5.5C8 9.78 8.78 9 9.75 9s1.75.78 1.75 1.75v5.5A1.75 1.75 0 0 1 9.75 18 1.75 1.75 0 0 1 8 16.25ZM13 16.25v-9.5C13 5.78 13.78 5 14.75 5s1.75.78 1.75 1.75v9.5A1.75 1.75 0 0 1 14.75 18 1.75 1.75 0 0 1 13 16.25ZM18 16.25v-3.5c0-.97.78-1.75 1.75-1.75s1.75.78 1.75 1.75v3.5A1.75 1.75 0 0 1 19.75 18 1.75 1.75 0 0 1 18 16.25Z" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Zm0 1.5a2.25 2.25 0 1 1 0 4.5 2.25 2.25 0 0 1 0-4.5Z" />
      <path d="M10.9 2.5h2.2c.7 0 1.3.48 1.46 1.16l.3 1.25c.36.15.7.35 1.02.59l1.22-.38a1.5 1.5 0 0 1 1.73.67l1.1 1.9a1.5 1.5 0 0 1-.27 1.84l-.92.87c.03.2.04.4.04.6s-.01.4-.04.6l.92.87c.51.48.62 1.25.27 1.84l-1.1 1.9a1.5 1.5 0 0 1-1.73.67l-1.22-.38c-.32.24-.66.44-1.02.59l-.3 1.25A1.5 1.5 0 0 1 13.1 21.5h-2.2a1.5 1.5 0 0 1-1.46-1.16l-.3-1.25a7.08 7.08 0 0 1-1.02-.59l-1.22.38a1.5 1.5 0 0 1-1.73-.67l-1.1-1.9a1.5 1.5 0 0 1 .27-1.84l.92-.87a4.2 4.2 0 0 1 0-1.2l-.92-.87a1.5 1.5 0 0 1-.27-1.84l1.1-1.9a1.5 1.5 0 0 1 1.73-.67l1.22.38c.32-.24.66-.44 1.02-.59l.3-1.25A1.5 1.5 0 0 1 10.9 2.5Z" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg
      className="fill-current"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM4 19.25C4 15.8 6.8 13 10.25 13h3.5C17.2 13 20 15.8 20 19.25c0 .97-.78 1.75-1.75 1.75H5.75C4.78 21 4 20.22 4 19.25Z" />
    </svg>
  );
}

const adminPanelItems: NavItem[] = [
  {
    icon: <DashboardIcon />,
    name: "Dashboard",
    path: "/admin/dashboard",
  },
  {
    icon: <UsersIcon />,
    name: "Users",
    subItems: [
      { name: "Vendors", path: "/admin/vendors", pro: false },
      { name: "Customers", path: "/admin/customers", pro: false },
    ],
  },
  {
    icon: <PackageIcon />,
    name: "Products and Services",
    subItems: [
      { name: "Products", path: "/admin/products", pro: false },
      { name: "Services", path: "/admin/services", pro: false },
      { name: "Categories", path: "/admin/categories", pro: false },
      {
        name: "Category Requests",
        path: "/admin/category-requests",
        pro: false,
        new: true,
      },
      { name: "Coupons", path: "/admin/coupons", pro: false },
      { name: "Reviews", path: "/admin/reviews", pro: false },
    ],
  },
  {
    icon: <StoreIcon />,
    name: "Restaurants",
    subItems: [
      {
        name: "All Restaurants",
        path: "/admin/restaurants",
        pro: false,
        new: true,
      },
      {
        name: "Restaurant Reservations",
        path: "/admin/restaurant-reservations",
        pro: false,
        new: true,
      },
    ],
  },
  {
    icon: <CartIcon />,
    name: "Orders and Bookings",
    subItems: [
      { name: "Orders", path: "/admin/orders", pro: false },
      { name: "Appointments", path: "/admin/appointments", pro: false },
    ],
  },
  {
    icon: <PaymentIcon />,
    name: "Payments",
    path: "/admin/payments",
  },
  {
    icon: <BellIcon />,
    name: "Notifications",
    path: "/admin/notifications",
  },
];

const adminToolItems: NavItem[] = [
  {
    icon: <ChartIcon />,
    name: "Admin Reports",
    subItems: [
      { name: "Sales Report", path: "/reports/sales", pro: false },
      { name: "Orders Report", path: "/reports/orders", pro: false },
      { name: "Vendor Report", path: "/reports/vendors", pro: false },
    ],
  },
  {
    icon: <SettingsIcon />,
    name: "Admin Settings",
    subItems: [
      { name: "General Settings", path: "/settings/general", pro: false },
      { name: "Payment Settings", path: "/settings/payment", pro: false },
      {
        name: "Notification Settings",
        path: "/settings/notifications",
        pro: false,
      },
      { name: "Languages", path: "/settings/languages", pro: false },
      { name: "Currencies", path: "/settings/currencies", pro: false },
    ],
  },
];

const vendorPanelItems: NavItem[] = [
  {
    icon: <DashboardIcon />,
    name: "Dashboard",
    path: "/vendor/dashboard",
  },
  {
    icon: <PackageIcon />,
    name: "Products and Services",
    subItems: [
      { name: "My Products", path: "/vendor/products", pro: false },
      { name: "My Services", path: "/vendor/services", pro: false },
      { name: "Categories", path: "/vendor/categories", pro: false },
      {
        name: "Request Category",
        path: "/vendor/categories/add",
        pro: false,
        new: true,
      },
      { name: "Coupons", path: "/vendor/coupons", pro: false },
      { name: "Reviews", path: "/vendor/reviews", pro: false },
    ],
  },
  {
    icon: <StoreIcon />,
    name: "Restaurants",
    subItems: [
      {
        name: "My Restaurants",
        path: "/vendor/restaurants",
        pro: false,
        new: true,
      },
      {
        name: "Restaurant Reservations",
        path: "/vendor/restaurant-reservations",
        pro: false,
        new: true,
      },
    ],
  },
  {
    icon: <CalendarIcon />,
    name: "Orders and Bookings",
    subItems: [
      { name: "Orders", path: "/vendor/orders", pro: false },
      { name: "Appointments", path: "/vendor/appointments", pro: false },
      { name: "Slots", path: "/vendor/slots", pro: false },
    ],
  },
  {
    icon: <PaymentIcon />,
    name: "Earnings",
    path: "/vendor/earnings",
  },
  {
    icon: <BellIcon />,
    name: "Notifications",
    path: "/vendor/notifications",
  },
];

const vendorToolItems: NavItem[] = [
  {
    icon: <ChartIcon />,
    name: "Vendor Reports",
    subItems: [
      { name: "Sales Report", path: "/vendor/reports/sales", pro: false },
      { name: "Orders Report", path: "/vendor/reports/orders", pro: false },
    ],
  },
  {
    icon: <ProfileIcon />,
    name: "Profile",
    path: "/vendor/profile",
  },
];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();

  const isVendorArea = pathname.startsWith("/vendor");

  const mainItems = isVendorArea ? vendorPanelItems : adminPanelItems;
  const toolItems = isVendorArea ? vendorToolItems : adminToolItems;

  const mainHeading = isVendorArea ? "Vendor Panel" : "Admin Panel";
  const toolsHeading = isVendorArea ? "Vendor Tools" : "Admin Tools";
  const logoLink = isVendorArea ? "/vendor/dashboard" : "/admin/dashboard";

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "tools";
    index: number;
  } | null>(null);

  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {}
  );

  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isActive = useCallback(
    (path: string) => pathname === path || pathname.startsWith(`${path}/`),
    [pathname]
  );

  const handleSubmenuToggle = (index: number, menuType: "main" | "tools") => {
    setOpenSubmenu((prevOpenSubmenu) => {
      if (
        prevOpenSubmenu &&
        prevOpenSubmenu.type === menuType &&
        prevOpenSubmenu.index === index
      ) {
        return null;
      }

      return {
        type: menuType,
        index,
      };
    });
  };

  useEffect(() => {
    let submenuMatched = false;

    [
      { type: "main" as const, items: mainItems },
      { type: "tools" as const, items: toolItems },
    ].forEach((menuGroup) => {
      menuGroup.items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              setOpenSubmenu({
                type: menuGroup.type,
                index,
              });

              submenuMatched = true;
            }
          });
        }

        if (nav.path && isActive(nav.path)) {
          submenuMatched = true;
        }
      });
    });

    if (!submenuMatched) {
      setOpenSubmenu(null);
    }
  }, [pathname, isActive, mainItems, toolItems]);

  useEffect(() => {
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;

      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const renderMenuItems = (items: NavItem[], menuType: "main" | "tools") => (
    <ul className="flex flex-col gap-4">
      {items.map((nav, index) => (
        <li key={nav.name}>
          {nav.subItems ? (
            <button
              type="button"
              onClick={() => handleSubmenuToggle(index, menuType)}
              className={`menu-item group ${
                openSubmenu?.type === menuType && openSubmenu?.index === index
                  ? "menu-item-active"
                  : "menu-item-inactive"
              } cursor-pointer ${
                !isExpanded && !isHovered
                  ? "lg:justify-center"
                  : "lg:justify-start"
              }`}
            >
              <span
                className={`${
                  openSubmenu?.type === menuType &&
                  openSubmenu?.index === index
                    ? "menu-item-icon-active"
                    : "menu-item-icon-inactive"
                }`}
              >
                {nav.icon}
              </span>

              {(isExpanded || isHovered || isMobileOpen) && (
                <span className="menu-item-text"  style={{textAlign:'start'}}>{nav.name}</span>
              )}

              {(isExpanded || isHovered || isMobileOpen) && (
                <ChevronDownIcon
                  className={`ml-auto h-5 w-5 transition-transform duration-200 ${
                    openSubmenu?.type === menuType &&
                    openSubmenu?.index === index
                      ? "rotate-180 text-brand-500"
                      : ""
                  }`}
                />
              )}
            </button>
          ) : (
            nav.path && (
              <Link
                href={nav.path}
                className={`menu-item group ${
                  isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                }`}
              >
                <span
                  className={`${
                    isActive(nav.path)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                  }`}
                >
                  {nav.icon}
                </span>

                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className="menu-item-text" style={{textAlign:'start'}}>{nav.name}</span>
                )}
              </Link>
            )
          )}

          {nav.subItems && (isExpanded || isHovered || isMobileOpen) && (
            <div
              ref={(el) => {
                subMenuRefs.current[`${menuType}-${index}`] = el;
              }}
              className="overflow-hidden transition-all duration-300"
              style={{
                height:
                  openSubmenu?.type === menuType && openSubmenu?.index === index
                    ? `${subMenuHeight[`${menuType}-${index}`]}px`
                    : "0px",
              }}
            >
              <ul className="ml-9 mt-2 space-y-1">
                {nav.subItems.map((subItem) => (
                  <li key={subItem.name}>
                    <Link
                      href={subItem.path}
                      className={`menu-dropdown-item ${
                        isActive(subItem.path)
                          ? "menu-dropdown-item-active"
                          : "menu-dropdown-item-inactive"
                      }`}
                    >
                      {subItem.name}

                      <span className="ml-auto flex items-center gap-1">
                        {/* {subItem.new && (
                          <span
                            className={`menu-dropdown-badge ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            }`}
                          >
                            new
                          </span>
                        )} */}

                        {subItem.pro && (
                          <span
                            className={`menu-dropdown-badge ${
                              isActive(subItem.path)
                                ? "menu-dropdown-badge-active"
                                : "menu-dropdown-badge-inactive"
                            }`}
                          >
                            pro
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <aside
      className={`fixed left-0 top-0 z-50 mt-16 flex h-screen flex-col border-r border-gray-200 bg-white px-5 text-gray-900 transition-all duration-300 ease-in-out dark:border-gray-800 dark:bg-gray-900 lg:mt-0 ${
        isExpanded || isMobileOpen
          ? "w-[290px]"
          : isHovered
          ? "w-[290px]"
          : "w-[90px]"
      } ${
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      } lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`flex py-8 ${
          !isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
        }`}
      >
        <Link href={logoLink}>
          {isExpanded || isHovered || isMobileOpen ? (
            <>
              <Image
                className="dark:hidden"
                src="/images/oreya-logo.svg"
                alt="Oreya"
                width={150}
                height={40}
              />

              <Image
                className="hidden dark:block"
                src="/images/oreya-logo.svg"
                alt="Oreya"
                width={150}
                height={40}
              />
            </>
          ) : (
            <Image
              src="/images/oreya-logo.svg"
              alt="Oreya"
              width={32}
              height={32}
            />
          )}
        </Link>
      </div>

      <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <h2
                className={`mb-4 flex text-xs uppercase leading-[20px] text-gray-400 ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "justify-start"
                }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  mainHeading
                ) : (
                  <HorizontaLDots />
                )}
              </h2>

              {renderMenuItems(mainItems, "main")}
            </div>

            <div>
              <h2
                className={`mb-4 flex text-xs uppercase leading-[20px] text-gray-400 ${
                  !isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "justify-start"
                }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  toolsHeading
                ) : (
                  <HorizontaLDots />
                )}
              </h2>

              {renderMenuItems(toolItems, "tools")}
            </div>
          </div>
        </nav>
      </div>
    </aside>
  );
};

export default AppSidebar;