import { useState } from "react";
import StatusBadge from "./StatusBadge.jsx";
import { EmptyView } from "./StateViews.jsx";
import { initials, money, prettyDate } from "../lib/format.js";

// Mirrors the server's transition rules so the diary only offers actions
// the API will accept.
const ACTIONS = {
  pending: [
    { status: "confirmed", label: "Confirm", kind: "primary" },
    { status: "cancelled", label: "Cancel", kind: "quiet" },
  ],
  confirmed: [
    { status: "completed", label: "Complete", kind: "primary" },
    { status: "no-show", label: "No-show", kind: "quiet" },
    { status: "cancelled", label: "Cancel", kind: "quiet" },
  ],
  completed: [],
  cancelled: [],
  "no-show": [],
};

export default function BookingTable({ bookings, onStatusChange, showDate = true }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  async function act(booking, status) {
    setBusyId(booking.id);
    setError("");
    try {
      await onStatusChange(booking.id, status);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (bookings.length === 0) {
    return <EmptyView title="No bookings here">Nothing matches — try a different search or filter.</EmptyView>;
  }

  return (
    <div className="table-wrap">
      {error && <p className="form-error" role="alert">{error}</p>}
      <table className="diary-table">
        <thead>
          <tr>
            <th>Customer</th>
            <th>Appointment</th>
            {showDate && <th>When</th>}
            <th>Price</th>
            <th>Status</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking.id} className={booking.status === "cancelled" || booking.status === "no-show" ? "row-dim" : ""}>
              <td>
                <span className="customer-cell">
                  <span className="avatar" aria-hidden="true">{initials(booking.customerName)}</span>
                  <span>
                    <span className="block strong">{booking.customerName}</span>
                    <span className="block muted small">{booking.email} · {booking.phone}</span>
                    {booking.notes && <span className="block muted small">“{booking.notes}”</span>}
                  </span>
                </span>
              </td>
              <td>
                <span className="block strong">{booking.serviceName}</span>
                <span className="block muted small">with {booking.staffName} · {booking.reference}</span>
              </td>
              {showDate && (
                <td>
                  <span className="block">{prettyDate(booking.date)}</span>
                  <span className="block muted small">{booking.time}–{booking.endTime}</span>
                </td>
              )}
              <td>{money(booking.price)}</td>
              <td><StatusBadge status={booking.status} /></td>
              <td>
                <span className="row-actions">
                  {(ACTIONS[booking.status] || []).map((action) => (
                    <button
                      key={action.status}
                      type="button"
                      className={`btn btn-small ${action.kind === "primary" ? "btn-primary" : "btn-quiet"}`}
                      disabled={busyId === booking.id}
                      onClick={() => act(booking, action.status)}
                    >
                      {busyId === booking.id ? "…" : action.label}
                    </button>
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
