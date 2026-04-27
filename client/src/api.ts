import type { Donation, DonationStatus, ListResponse, PaymentMethod } from "./types";

const base = import.meta.env.VITE_API_BASE ?? "/api";

export function buildQuery(filters: {
  status?: string;
  paymentMethod?: string;
}): string {
  const p = new URLSearchParams();
  if (filters.status) p.set("status", filters.status);
  if (filters.paymentMethod) p.set("paymentMethod", filters.paymentMethod);
  const q = p.toString();
  return q ? `?${q}` : "";
}

export async function listDonations(filters: {
  status?: string;
  paymentMethod?: string;
} = {}): Promise<Donation[]> {
  const res = await fetch(`${base}/donations${buildQuery(filters)}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? res.statusText);
  }
  const data = (await res.json()) as ListResponse;
  return data.donations;
}

export async function updateDonationStatus(
  uuid: string,
  status: DonationStatus
): Promise<Donation> {
  const res = await fetch(`${base}/donations/${encodeURIComponent(uuid)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? res.statusText);
  }
  return (await res.json()) as Donation;
}

export const paymentMethodOptions: { value: PaymentMethod; label: string }[] = [
  { value: "cc", label: "Card" },
  { value: "ach", label: "ACH" },
  { value: "crypto", label: "Crypto" },
  { value: "venmo", label: "Venmo" },
];

export const statusOptions: { value: DonationStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "pending", label: "Pending" },
  { value: "success", label: "Success" },
  { value: "failure", label: "Failure" },
];
