export type PaymentMethod = "cc" | "ach" | "crypto" | "venmo";
export type DonationStatus = "new" | "pending" | "success" | "failure";

export interface Donation {
  uuid: string;
  amount: number;
  currency: "USD";
  paymentMethod: PaymentMethod;
  nonprofitId: string;
  donorId: string;
  status: DonationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ListResponse {
  donations: Donation[];
}

export function nextActions(status: DonationStatus): { label: string; to: DonationStatus }[] {
  switch (status) {
    case "new":
      return [{ label: "Mark pending", to: "pending" }];
    case "pending":
      return [
        { label: "Mark success", to: "success" },
        { label: "Mark failure", to: "failure" },
      ];
    default:
      return [];
  }
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}
