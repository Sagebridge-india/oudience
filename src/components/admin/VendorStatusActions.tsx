"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type VendorStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

type VendorStatusActionsProps = {
  vendorId: string;
  currentStatus: VendorStatus;
};

export default function VendorStatusActions({
  vendorId,
  currentStatus,
}: VendorStatusActionsProps) {
  const router = useRouter();
  const [loadingStatus, setLoadingStatus] = useState<VendorStatus | null>(null);

  async function updateStatus(status: VendorStatus) {
    try {
      setLoadingStatus(status);

      const response = await fetch("/api/admin/vendors/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          vendorId,
          status,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Vendor status update nahi hua.");
        return;
      }

      alert(data.message || "Vendor status updated.");
      router.refresh();
    } catch (error) {
      console.error(error);
      alert("Something went wrong.");
    } finally {
      setLoadingStatus(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {currentStatus !== "APPROVED" && (
        <button
          type="button"
          onClick={() => updateStatus("APPROVED")}
          disabled={loadingStatus !== null}
          className="rounded-full bg-green-600 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loadingStatus === "APPROVED" ? "Approving..." : "Approve"}
        </button>
      )}

      {currentStatus !== "REJECTED" && (
        <button
          type="button"
          onClick={() => updateStatus("REJECTED")}
          disabled={loadingStatus !== null}
          className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loadingStatus === "REJECTED" ? "Rejecting..." : "Reject"}
        </button>
      )}

      {currentStatus !== "SUSPENDED" && (
        <button
          type="button"
          onClick={() => updateStatus("SUSPENDED")}
          disabled={loadingStatus !== null}
          className="rounded-full bg-gray-900 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loadingStatus === "SUSPENDED" ? "Suspending..." : "Suspend"}
        </button>
      )}
    </div>
  );
}