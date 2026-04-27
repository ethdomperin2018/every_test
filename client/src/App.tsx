import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listDonations,
  paymentMethodOptions,
  statusOptions,
  updateDonationStatus,
} from "./api";
import type { Donation, DonationStatus, PaymentMethod } from "./types";
import { formatUsd, nextActions } from "./types";
import "./App.css";

function Summary({ donations }: { donations: Donation[] }) {
  const byStatus = useMemo(() => {
    const m: Record<DonationStatus, number> = {
      new: 0,
      pending: 0,
      success: 0,
      failure: 0,
    };
    for (const d of donations) m[d.status] += 1;
    return m;
  }, [donations]);

  const byMethod = useMemo(() => {
    const m: Record<PaymentMethod, number> = {
      cc: 0,
      ach: 0,
      crypto: 0,
      venmo: 0,
    };
    for (const d of donations) m[d.paymentMethod] += 1;
    return m;
  }, [donations]);

  const successRate =
    byStatus.success + byStatus.failure > 0
      ? (
          (100 * byStatus.success) /
          (byStatus.success + byStatus.failure)
        ).toFixed(1)
      : "—";

  return (
    <section className="summary" aria-label="Summary">
      <h2>Summary</h2>
      <div className="summary-grid">
        <div>
          <h3>By status</h3>
          <ul>
            {(Object.keys(byStatus) as DonationStatus[]).map((k) => (
              <li key={k}>
                {statusOptions.find((o) => o.value === k)?.label ?? k}: {byStatus[k]}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>By payment method</h3>
          <ul>
            {paymentMethodOptions.map(({ value, label }) => (
              <li key={value}>
                {label}: {byMethod[value]}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Success / failure</h3>
          <p>Terminal success rate: {successRate}%</p>
          <p className="hint">
            Counts only success vs failure. Pending and new are excluded.
          </p>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [rows, setRows] = useState<Donation[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DonationStatus | "">("");
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | "">("");
  const [rowError, setRowError] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState<Record<string, boolean | undefined>>({});

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await listDonations({
        status: statusFilter || undefined,
        paymentMethod: methodFilter || undefined,
      });
      setRows(data);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [statusFilter, methodFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const onStatusAction = useCallback(
    async (uuid: string, to: DonationStatus) => {
      setRowError((e) => ({ ...e, [uuid]: undefined }));
      setBusy((b) => ({ ...b, [uuid]: true }));
      try {
        await updateDonationStatus(uuid, to);
        await load();
      } catch (e) {
        setRowError((err) => ({
          ...err,
          [uuid]: e instanceof Error ? e.message : "Update failed",
        }));
      } finally {
        setBusy((b) => ({ ...b, [uuid]: false }));
      }
    },
    [load]
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Internal · Donation queue</h1>
        <p className="tagline">Every.org manual processing</p>
      </header>

      <div className="filters">
        <label>
          Status{" "}
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter((e.target.value as DonationStatus | "") || "")
            }
          >
            <option value="">All</option>
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Payment method{" "}
          <select
            value={methodFilter}
            onChange={(e) =>
              setMethodFilter((e.target.value as PaymentMethod | "") || "")
            }
          >
            <option value="">All</option>
            {paymentMethodOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      {rows && <Summary donations={rows} />}

      {loadError && (
        <div className="banner error" role="alert">
          {loadError}
        </div>
      )}

      <section>
        <h2>Donations</h2>
        {rows === null && !loadError && <p>Loading…</p>}
        {rows && rows.length === 0 && <p>No rows match the filters.</p>}
        {rows && rows.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Method</th>
                  <th>Nonprofit</th>
                  <th>Donor</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => {
                  const actions = nextActions(d.status);
                  const b = busy[d.uuid];
                  const err = rowError[d.uuid];
                  return (
                    <tr key={d.uuid}>
                      <td className="num">{formatUsd(d.amount)}</td>
                      <td>
                        <span className={`badge status-${d.status}`}>
                          {statusOptions.find((o) => o.value === d.status)
                            ?.label ?? d.status}
                        </span>
                      </td>
                      <td>
                        {paymentMethodOptions.find(
                          (o) => o.value === d.paymentMethod
                        )?.label ?? d.paymentMethod}
                      </td>
                      <td>
                        <code>{d.nonprofitId}</code>
                      </td>
                      <td>
                        <code>{d.donorId}</code>
                      </td>
                      <td>
                        {actions.length === 0 && (
                          <span className="muted">—</span>
                        )}
                        {actions.length > 0 && (
                          <div className="row-actions">
                            {actions.map((a) => (
                              <button
                                type="button"
                                key={a.to}
                                disabled={b}
                                onClick={() => void onStatusAction(d.uuid, a.to)}
                              >
                                {a.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {err && (
                          <p className="row-err" role="alert">
                            {err}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
