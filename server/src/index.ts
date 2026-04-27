import cors from "cors";
import express from "express";
import donationsRouter from "./routes/donations.js";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(
  cors({
    origin: [/^http:\/\/localhost:\d+$/u, /^http:\/\/127\.0\.0\.1:\d+$/u],
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/donations", donationsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(PORT, () => {
  console.log(`Donation API listening on http://localhost:${PORT}`);
});
