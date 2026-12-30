import { useMemo, useState } from "react";
import BookingTable from "../components/BookingTable.jsx";
import Icon from "../components/Icon.jsx";
import KpiCards from "../components/KpiCards.jsx";
import OccupancyChart from "../components/OccupancyChart.jsx";
import { EmptyView } from "../components/StateViews.jsx";
import { todayString } from "../lib/dates.js";
import { prettyDate } from "../lib/format.js";

const STATUS_FILTERS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no-show", label: "No-show" },
];

// Admin diary, behind staff/admin sign-in (the API enforces it too — this
// view only renders for a signed-in user). Staff and admin both run the
// diary; catalogue and rota changes are admin-only in Services & team.
export default function AdminView({ bookings, stats, user, onStatusChange }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const today = todayString();

  const todaysBookings = useMemo(
    () => bookings.filter((b) => b.date === today),
    [bookings, today]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (status && b.status !== status) return false;
      if (dateRange === "today" && b.date !== today) return false;
      if (dateRange === "upcoming" && b.date < today) return false;
      if (
        term &&
        !`${b.customerName} ${b.email} ${b.phone} ${b.reference} ${b.serviceName} ${b.staffName}`
          .toLowerCase()
          .includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [bookings, search, status, dateRange, today]);

  return (
    <div className="admin-layout">
      {user && (
        <p className="muted small" style={{ margin: 0 }}>
          Signed in as {user.name} ({user.role}{user.demo ? ", demo account" : ""}).
        </p>
      )}
      <KpiCards stats={stats} />

      <div className="admin-columns">
        <section className="panel">
          <div className="panel-head">
            <h2>Today's schedule</h2>
            <span className="muted small">{prettyDate(today)}</span>
          </div>
          {todaysBookings.length === 0 ? (
            <EmptyView title="Nothing booked today">New requests will appear here as they arrive.</EmptyView>
          ) : (
            <ol className="schedule-list">
              {todaysBookings.map((booking) => (
                <li key={booking.id} className={`schedule-item status-${booking.status}`}>
                  <span className="schedule-time">{booking.time}</span>
                  <span className="schedule-body">
                    <span className="block strong">{booking.serviceName}</span>
                    <span className="block muted small">
                      {booking.customerName} · with {booking.staffName} · until {booking.endTime}
                    </span>
                  </span>
                  <span className={`badge badge-${booking.status}`}>{booking.status}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Next 7 days</h2>
            <span className="muted small">booked share of staffed hours</span>
          </div>
          <OccupancyChart occupancy={stats?.occupancy} />
          <p className="muted small">
            Occupancy counts pending, confirmed and completed appointments against
            each day's staffed hours. Sundays are closed.
          </p>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Diary</h2>
          <span className="muted small">{filtered.length} of {bookings.length} bookings</span>
        </div>
        <div className="diary-controls">
          <label className="search-box">
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, reference, service…"
              aria-label="Search bookings"
            />
          </label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            {STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <select value={dateRange} onChange={(e) => setDateRange(e.target.value)} aria-label="Filter bookings by date">
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="upcoming">Today and upcoming</option>
          </select>
        </div>
        <BookingTable bookings={filtered} onStatusChange={onStatusChange} />
      </section>
    </div>
  );
}
