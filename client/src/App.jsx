import { useState } from "react";
import Icon from "./components/Icon.jsx";
import { ErrorView, LoadingView } from "./components/StateViews.jsx";
import { useSlotDesk } from "./hooks/useSlotDesk.js";
import { useTilt } from "./hooks/useTilt.js";
import { api } from "./lib/api.js";
import AdminView from "./views/AdminView.jsx";
import BookView from "./views/BookView.jsx";
import LoginView from "./views/LoginView.jsx";
import ServicesView from "./views/ServicesView.jsx";

const VIEWS = [
  { id: "book", label: "Book appointment", icon: "calendar" },
  { id: "admin", label: "Admin diary", icon: "book" },
  { id: "services", label: "Services & team", icon: "scissors" },
];

export default function App() {
  const [view, setView] = useState("book");
  // Tilt decorative cards only — the summary panel holds the details form,
  // so it stays still for typing/clicking.
  useTilt(".service-card, .team-card, .kpi-card, .ticket");
  const {
    business, services, staff, bookings, stats, user, loading, error,
    reload, refreshDiary, refreshServices, login, register, logout,
  } = useSlotDesk();

  async function handleStatusChange(id, status) {
    await api.updateBookingStatus(id, status);
    await refreshDiary();
  }

  async function handleLogout() {
    await logout();
    setView("book");
  }

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <h1 className="visually-hidden">SlotDesk — appointment booking</h1>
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
                {item.id === "admin" && user && stats?.pendingCount > 0 && (
                  <span className="nav-count">{stats.pendingCount}</span>
                )}
              </button>
            ))}
            {user ? (
              <span className="user-chip">
                <span className="user-chip-label">
                  {user.name} · {user.role}
                  {user.demo ? " (demo)" : ""}
                </span>
                <button type="button" className="topnav-link" onClick={handleLogout}>
                  Sign out
                </button>
              </span>
            ) : (
              <button
                type="button"
                className={`topnav-link${view === "login" ? " active" : ""}`}
                onClick={() => setView("login")}
              >
                <Icon name="users" size={16} /> Sign in
              </button>
            )}
          </nav>
        </div>
        <div className="demo-strip">
          Demo studio with sample data — bookings and demo logins reset when the demo server restarts.
          {business && <> Open {business.openTime}–{business.closeTime}, closed Sundays.</>}
        </div>
      </header>

      <main className="page" id="main-content" tabIndex={-1}>
        {loading ? (
          <LoadingView />
        ) : error ? (
          <ErrorView message={error} onRetry={reload} />
        ) : view === "book" ? (
          <BookView business={business} services={services} staff={staff} onBooked={refreshDiary} />
        ) : view === "login" ? (
          user ? (
            <AdminView bookings={bookings} stats={stats} user={user} onStatusChange={handleStatusChange} />
          ) : (
            <LoginView
              onLogin={async (email, password) => { await login(email, password); setView("admin"); }}
              onRegister={async (name, email, password) => { await register(name, email, password); setView("admin"); }}
            />
          )
        ) : view === "admin" ? (
          user ? (
            <AdminView bookings={bookings} stats={stats} user={user} onStatusChange={handleStatusChange} />
          ) : (
            <LoginView
              onLogin={async (email, password) => { await login(email, password); }}
              onRegister={async (name, email, password) => { await register(name, email, password); }}
            />
          )
        ) : (
          <ServicesView services={services} staff={staff} user={user} onServicesChanged={refreshServices} />
        )}
      </main>

      <footer className="footer">
        <p>
          SlotDesk — appointment booking for local service businesses. Double-booking
          protection, staff rotas and buffers are enforced by the API, not just the page.
          The diary sits behind staff/admin sign-in; booking stays public.
        </p>
      </footer>
    </div>
  );
}
