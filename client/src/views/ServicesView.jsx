import { useState } from "react";
import Icon from "../components/Icon.jsx";
import Modal from "../components/Modal.jsx";
import ServiceForm from "../components/ServiceForm.jsx";
import { api } from "../lib/api.js";
import { dayShort, durationLabel, initials, money } from "../lib/format.js";

// Services & team. The catalogue and rota are public to read; adding,
// editing and deactivating services is admin-only (enforced by the API —
// the controls below simply don't render for anyone else). Services are
// deactivated rather than deleted, so past bookings keep their meaning.
export default function ServicesView({ services, staff, user, onServicesChanged }) {
  const isAdmin = user?.role === "admin";
  const [editing, setEditing] = useState(null); // service object, "new", or null
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  async function save(input) {
    if (editing === "new") {
      await api.createService(input);
    } else {
      await api.updateService(editing.id, input);
    }
    setEditing(null);
    await onServicesChanged();
  }

  async function toggleActive(service) {
    setBusyId(service.id);
    setError("");
    try {
      await api.updateService(service.id, { active: !service.active });
      await onServicesChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="admin-layout">
      <section className="panel">
        <div className="panel-head">
          <h2>Services</h2>
          {isAdmin && (
            <button type="button" className="btn btn-primary btn-small" onClick={() => setEditing("new")}>
              <Icon name="plus" size={15} /> Add service
            </button>
          )}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="table-wrap">
          <table className="diary-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Duration</th>
                <th>Buffer</th>
                <th>Price</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id} className={service.active ? "" : "row-dim"}>
                  <td>
                    <span className="block strong">{service.name}</span>
                    <span className="block muted small">{service.description}</span>
                  </td>
                  <td>{durationLabel(service.durationMinutes)}</td>
                  <td>{service.bufferMinutes} min</td>
                  <td>{money(service.price)}</td>
                  <td>
                    <span className={`badge ${service.active ? "badge-confirmed" : "badge-cancelled"}`}>
                      {service.active ? "Bookable" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    {isAdmin && (
                      <span className="row-actions">
                        <button type="button" className="btn btn-small btn-quiet" onClick={() => setEditing(service)}>
                          <Icon name="pencil" size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-small btn-quiet"
                          disabled={busyId === service.id}
                          onClick={() => toggleActive(service)}
                        >
                          {service.active ? "Deactivate" : "Reactivate"}
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">
          {isAdmin
            ? "New services are bookable straight away, but no staff member offers them until their rota is updated — the booking page only shows staff who can do a service."
            : user
              ? "You're signed in as staff: the catalogue is read-only for your role. An admin can add, edit or hide services."
              : "This catalogue is public to browse. Service management needs an admin sign-in."}
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Team &amp; rota</h2>
          <span className="muted small">{staff.length} team members</span>
        </div>
        <div className="team-grid">
          {staff.map((member) => (
            <article key={member.id} className="team-card">
              <span className="avatar avatar-large" aria-hidden="true">{initials(member.name)}</span>
              <div>
                <p className="strong">{member.name}</p>
                <p className="muted small">{member.role}</p>
                <p className="small">
                  {member.workingDays.map(dayShort).join(" · ")} · {member.startTime}–{member.endTime}
                </p>
                <p className="muted small">{member.services.join(", ")}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {editing && (
        <Modal title={editing === "new" ? "Add a service" : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <ServiceForm
            initial={editing === "new" ? null : editing}
            onSubmit={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </div>
  );
}
