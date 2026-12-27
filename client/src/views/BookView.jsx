import { useCallback, useEffect, useMemo, useState } from "react";
import DateStrip from "../components/DateStrip.jsx";
import Icon from "../components/Icon.jsx";
import SlotGrid from "../components/SlotGrid.jsx";
import { api } from "../lib/api.js";
import { nextDays, todayString } from "../lib/dates.js";
import { durationLabel, initials, money, prettyDate } from "../lib/format.js";

// Public booking flow: service -> staff -> date -> genuinely-free slot ->
// details -> confirmation ticket. Availability always comes from the API,
// never from client-side guessing.
export default function BookView({ business, services, staff, onBooked }) {
  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const days = useMemo(() => nextDays(14), []);

  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("any");
  const [date, setDate] = useState(() => {
    const firstOpen = days.find((d) => !(business?.closedDays || [0]).includes(d.dayOfWeek));
    return firstOpen ? firstOpen.date : todayString();
  });
  const [slot, setSlot] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");

  const [form, setForm] = useState({ customerName: "", email: "", phone: "", notes: "" });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  const service = activeServices.find((s) => s.id === serviceId) || null;
  const eligibleStaff = useMemo(
    () => (service ? staff.filter((m) => m.serviceIds.includes(service.id)) : staff),
    [staff, service]
  );

  useEffect(() => {
    if (!serviceId && activeServices.length > 0) setServiceId(activeServices[0].id);
  }, [activeServices, serviceId]);

  const loadSlots = useCallback(async () => {
    if (!serviceId || !date) return;
    setSlotsLoading(true);
    setSlotsError("");
    try {
      const result = await api.availability({ serviceId, staffId, date });
      setAvailability(result);
      setSlot((current) =>
        current && result.slots.some((s) => s.time === current.time) ? current : null
      );
    } catch (err) {
      setSlotsError(err.message);
      setAvailability(null);
    } finally {
      setSlotsLoading(false);
    }
  }, [serviceId, staffId, date]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  function chooseService(id) {
    setServiceId(id);
    setSlot(null);
    // Keep the staff choice only if they offer the new service.
    if (staffId !== "any") {
      const member = staff.find((m) => m.id === staffId);
      if (!member || !member.serviceIds.includes(id)) setStaffId("any");
    }
  }

  const setField = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (!service || !slot) return setFormError("Choose a service and a time first.");
    if (form.customerName.trim().length < 2) return setFormError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setFormError("Please enter a valid email address.");
    }
    if (!/^[+()\-\s.\d]{7,20}$/.test(form.phone.trim())) {
      return setFormError("Please enter a valid phone number (digits, spaces and + ( ) - . only).");
    }
    setSubmitting(true);
    setFormError("");
    try {
      const booking = await api.createBooking({
        serviceId: service.id,
        staffId,
        date,
        time: slot.time,
        customerName: form.customerName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        notes: form.notes.trim(),
      });
      setConfirmed(booking);
      onBooked();
    } catch (err) {
      setFormError(err.message);
      loadSlots(); // the slot may have just been taken — refresh the grid
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <section className="panel ticket-panel">
        <span className="ticket-check"><Icon name="check" size={22} /></span>
        <h2>Request received</h2>
        <p className="muted">
          Your appointment is <strong>pending confirmation</strong> from the studio.
          Keep your reference code — quote it if you need to change anything.
        </p>
        <div className="ticket">
          <div className="ticket-main">
            <p className="ticket-service">{confirmed.serviceName}</p>
            <p className="muted">with {confirmed.staffName}</p>
            <p className="ticket-when">
              {prettyDate(confirmed.date)} · {confirmed.time}–{confirmed.endTime}
            </p>
            <p className="muted">{confirmed.customerName} · {money(confirmed.price)} payable at the studio</p>
          </div>
          <div className="ticket-stub">
            <span className="ticket-stub-label">Reference</span>
            <span className="ticket-reference">{confirmed.reference}</span>
            <span className="badge badge-pending">Pending</span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setConfirmed(null);
            setSlot(null);
            setForm({ customerName: "", email: "", phone: "", notes: "" });
            loadSlots();
          }}
        >
          Book another appointment
        </button>
      </section>
    );
  }

  return (
    <div className="book-layout">
      <section className="panel">
        <div className="step-head"><span className="step-num">1</span><h2>Choose a service</h2></div>
        <div className="service-grid">
          {activeServices.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`service-card${serviceId === item.id ? " selected" : ""}`}
              onClick={() => chooseService(item.id)}
              aria-pressed={serviceId === item.id}
            >
              <span className="service-card-top">
                <span className="service-name">{item.name}</span>
                <span className="service-price">{money(item.price)}</span>
              </span>
              <span className="service-desc">{item.description}</span>
              <span className="service-meta">
                <Icon name="clock" size={14} /> {durationLabel(item.durationMinutes)}
                {item.bufferMinutes > 0 && <> · {item.bufferMinutes} min turnaround</>}
              </span>
            </button>
          ))}
        </div>

        <div className="step-head"><span className="step-num">2</span><h2>Who with?</h2></div>
        <div className="staff-row">
          <button
            type="button"
            className={`staff-chip${staffId === "any" ? " selected" : ""}`}
            onClick={() => { setStaffId("any"); setSlot(null); }}
            aria-pressed={staffId === "any"}
          >
            <span className="avatar avatar-any" aria-hidden="true"><Icon name="users" size={16} /></span>
            <span><span className="block strong">First available</span><span className="block muted small">Any team member</span></span>
          </button>
          {eligibleStaff.map((member) => (
            <button
              key={member.id}
              type="button"
              className={`staff-chip${staffId === member.id ? " selected" : ""}`}
              onClick={() => { setStaffId(member.id); setSlot(null); }}
              aria-pressed={staffId === member.id}
            >
              <span className="avatar" aria-hidden="true">{initials(member.name)}</span>
              <span><span className="block strong">{member.name}</span><span className="block muted small">{member.role}</span></span>
            </button>
          ))}
        </div>

        <div className="step-head"><span className="step-num">3</span><h2>Pick a day &amp; time</h2></div>
        <DateStrip
          days={days}
          selected={date}
          closedDays={business?.closedDays || [0]}
          onSelect={(next) => { setDate(next); setSlot(null); }}
        />
        <p className="muted small slot-caption">
          {service ? `${service.name} · ${prettyDate(date)}` : prettyDate(date)} — only genuinely
          free times are shown.
        </p>
        <SlotGrid
          availability={availability}
          loading={slotsLoading}
          error={slotsError}
          selectedTime={slot?.time}
          onSelect={setSlot}
          onRetry={loadSlots}
        />
      </section>

      <aside className="panel summary-panel">
        <h2>Your appointment</h2>
        {service ? (
          <dl className="summary-list">
            <div><dt>Service</dt><dd>{service.name}</dd></div>
            <div><dt>With</dt><dd>{staffId === "any" ? "First available" : staff.find((m) => m.id === staffId)?.name}</dd></div>
            <div><dt>When</dt><dd>{slot ? `${prettyDate(date)}, ${slot.time}–${slot.endTime}` : `${prettyDate(date)} — pick a time`}</dd></div>
            <div><dt>Duration</dt><dd>{durationLabel(service.durationMinutes)}</dd></div>
            <div className="summary-total"><dt>To pay at studio</dt><dd>{money(service.price)}</dd></div>
          </dl>
        ) : (
          <p className="muted">Choose a service to get started.</p>
        )}

        <form onSubmit={submit} noValidate>
          <div className="step-head"><span className="step-num">4</span><h2>Your details</h2></div>
          <label className="field">
            <span>Full name</span>
            <input value={form.customerName} onChange={setField("customerName")} placeholder="e.g. Alex Morgan" autoComplete="name" />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" value={form.email} onChange={setField("email")} placeholder="you@example.com" autoComplete="email" />
          </label>
          <label className="field">
            <span>Phone</span>
            <input type="tel" value={form.phone} onChange={setField("phone")} placeholder="+44 20 7946 0000" autoComplete="tel" />
          </label>
          <label className="field">
            <span>Notes <span className="muted">(optional)</span></span>
            <textarea value={form.notes} onChange={setField("notes")} rows={2} placeholder="Anything the studio should know" />
          </label>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting || !slot}>
            {submitting ? "Sending request…" : slot ? `Request ${slot.time} appointment` : "Pick a time to continue"}
          </button>
          <p className="muted small">
            No payment now. The studio confirms every request before it is final.
          </p>
        </form>
      </aside>
    </div>
  );
}
