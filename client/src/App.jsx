import { useState } from "react";
import Icon from "./components/Icon.jsx";
import { ErrorView, LoadingView } from "./components/StateViews.jsx";
import { useSlotDesk } from "./hooks/useSlotDesk.js";
import { api } from "./lib/api.js";
import AdminView from "./views/AdminView.jsx";
import BookView from "./views/BookView.jsx";
import ServicesView from "./views/ServicesView.jsx";

const VIEWS = [
  { id: "book", label: "Book appointment", icon: "calendar" },
  { id: "admin", label: "Admin diary", icon: "book" },
  { id: "services", label: "Services & team", icon: "scissors" },
];

export default function App() {
  const [view, setView] = useState("book");
  const {
    business, services, staff, bookings, stats, loading, error,
    reload, refreshDiary, refreshServices,
  } = useSlotDesk();

  async function handleStatusChange(id, status) {
    await api.updateBookingStatus(id, status);
    await refreshDiary();
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><Icon name="ticket" size={20} /></span>
            <span>
              <span className="brand-name">SlotDesk</span>
              <span className="brand-sub">
                {business ? `${business.name} · ${business.tagline}` : "Appointment booking"}
              </span>
            </span>
          </div>
          <nav className="topnav" aria-label="Main">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`topnav-link${view === item.id ? " active" : ""}`}
                onClick={() => setView(item.id)}
                aria-current={view === item.id ? "page" : undefined}
              >
                <Icon name={item.icon} size={16} /> {item.label}
                {item.id === "admin" && stats?.pendingCount > 0 && (
                  <span className="nav-count">{stats.pendingCount}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
        <div className="demo-strip">
          Demo studio with sample data — bookings reset when the demo server restarts.
          {business && <> Open {business.openTime}–{business.closeTime}, closed Sundays.</>}
        </div>
      </header>

      <main className="page">
        {loading ? (
          <LoadingView />
        ) : error ? (
          <ErrorView message={error} onRetry={reload} />
        ) : view === "book" ? (
          <BookView business={business} services={services} staff={staff} onBooked={refreshDiary} />
        ) : view === "admin" ? (
          <AdminView bookings={bookings} stats={stats} onStatusChange={handleStatusChange} />
        ) : (
          <ServicesView services={services} staff={staff} onServicesChanged={refreshServices} />
        )}
      </main>

      <footer className="footer">
        <p>
          SlotDesk — appointment booking for local service businesses. Double-booking
          protection, staff rotas and buffers are enforced by the API, not just the page.
        </p>
      </footer>
    </div>
  );
}
