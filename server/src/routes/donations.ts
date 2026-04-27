import { Router } from "express";
import { z } from "zod";
import { getAllDonations, getByUuid, ingestDonation, updateStatus } from "../store.js";

const paymentMethodZ = z.enum(["cc", "ach", "crypto", "venmo"]);
const statusZ = z.enum(["new", "pending", "success", "failure"]);

const DonationIngestSchema = z.object({
  uuid: z.string().uuid(),
  amount: z.number().int().positive(),
  currency: z.literal("USD"),
  paymentMethod: paymentMethodZ,
  nonprofitId: z.string().min(1),
  donorId: z.string().min(1),
  status: statusZ,
  createdAt: z.string().datetime(),
});

const StatusPatchSchema = z.object({
  status: statusZ,
});

const router = Router();

router.get("/", (req, res) => {
  const status = req.query.status as string | undefined;
  const paymentMethod = req.query.paymentMethod as string | undefined;
  let list = getAllDonations();
  if (status) {
    list = list.filter((d) => d.status === status);
  }
  if (paymentMethod) {
    list = list.filter((d) => d.paymentMethod === paymentMethod);
  }
  res.json({ donations: list });
});

router.get("/:uuid", (req, res) => {
  const d = getByUuid(req.params.uuid);
  if (!d) {
    return res.status(404).json({ error: "Donation not found" });
  }
  return res.json(d);
});

router.post("/", (req, res) => {
  const parsed = DonationIngestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const result = ingestDonation(parsed.data);
  if (result.kind === "conflict") {
    return res.status(409).json({
      error: "A donation with this uuid already exists with different data",
    });
  }
  return res.status(201).json(result.donation);
});

router.patch("/:uuid/status", (req, res) => {
  const parsed = StatusPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const out = updateStatus(req.params.uuid, parsed.data.status);
  if (out.ok) {
    return res.json(out.donation);
  }
  if (out.error === "not_found") {
    return res.status(404).json({ error: "Donation not found" });
  }
  if (out.error === "same_status") {
    return res.status(409).json({
      error: "Status update conflict: the donation already has the requested status",
    });
  }
  return res.status(422).json({
    error: `Invalid status transition: cannot go from current status to "${parsed.data.status}"`,
  });
});

export default router;
