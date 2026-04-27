import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Donation, DonationIngest, DonationStatus } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(__dirname, "seed.json"), "utf-8");
const SEED: Donation[] = JSON.parse(raw);

const donations = new Map<string, Donation>();

for (const d of SEED) {
  donations.set(d.uuid, { ...d });
}

export function getAllDonations(): Donation[] {
  return [...donations.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getByUuid(uuid: string): Donation | undefined {
  return donations.get(uuid);
}

function isNewDonationPayloadEqual(
  a: DonationIngest,
  b: Donation
): boolean {
  return (
    a.amount === b.amount &&
    a.currency === b.currency &&
    a.paymentMethod === b.paymentMethod &&
    a.nonprofitId === b.nonprofitId &&
    a.donorId === b.donorId &&
    a.status === b.status &&
    a.createdAt === b.createdAt
  );
}

export function ingestDonation(body: DonationIngest):
  | { kind: "created" | "idempotent"; donation: Donation }
  | { kind: "conflict" } {
  const existing = donations.get(body.uuid);
  const now = new Date().toISOString();
  if (existing) {
    if (isNewDonationPayloadEqual(body, existing)) {
      return { kind: "idempotent", donation: existing };
    }
    return { kind: "conflict" };
  }
  const donation: Donation = {
    ...body,
    updatedAt: now,
  };
  donations.set(donation.uuid, donation);
  return { kind: "created", donation };
}

const VALID_TRANSITIONS: Record<DonationStatus, DonationStatus[]> = {
  new: ["pending"],
  pending: ["success", "failure"],
  success: [],
  failure: [],
};

export function isValidTransition(from: DonationStatus, to: DonationStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function updateStatus(
  uuid: string,
  newStatus: DonationStatus
):
  | { ok: true; donation: Donation }
  | { ok: false; error: "not_found" | "same_status" | "invalid_transition" } {
  const d = donations.get(uuid);
  if (!d) return { ok: false, error: "not_found" };
  if (d.status === newStatus) {
    return { ok: false, error: "same_status" };
  }
  if (!isValidTransition(d.status, newStatus)) {
    return { ok: false, error: "invalid_transition" };
  }
  const updated: Donation = {
    ...d,
    status: newStatus,
    updatedAt: new Date().toISOString(),
  };
  donations.set(uuid, updated);
  return { ok: true, donation: updated };
}
