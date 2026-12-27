import { useState } from "react";

// Add/edit form for a service. Validation mirrors the server rules so most
// mistakes are caught before the request, and server errors still surface.
export default function ServiceForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    description: initial?.description || "",
    durationMinutes: initial?.durationMinutes ?? 45,
    bufferMinutes: initial?.bufferMinutes ?? 10,
    price: initial?.price ?? 30,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    const duration = Number(form.durationMinutes);
    const buffer = Number(form.bufferMinutes);
    const price = Number(form.price);
    if (form.name.trim().length < 2) return setError("Give the service a name (at least 2 characters).");
    if (!Number.isInteger(duration) || duration < 5 || duration > 480) {
      return setError("Duration must be a whole number of minutes between 5 and 480.");
    }
    if (!Number.isInteger(buffer) || buffer < 0 || buffer > 120) {
      return setError("Buffer must be a whole number of minutes between 0 and 120.");
    }
    if (!Number.isFinite(price) || price < 0) return setError("Price must be 0 or more.");

    setSaving(true);
    setError("");
    try {
      await onSubmit({
        name: form.name.trim(),
        description: form.description.trim(),
        durationMinutes: duration,
        bufferMinutes: buffer,
        price,
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>Service name</span>
        <input value={form.name} onChange={set("name")} placeholder="e.g. Haircut & finish" autoFocus />
      </label>
      <label className="field">
        <span>Description</span>
        <textarea value={form.description} onChange={set("description")} rows={2} placeholder="What the appointment includes" />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Duration (minutes)</span>
          <input type="number" min="5" max="480" step="5" value={form.durationMinutes} onChange={set("durationMinutes")} />
        </label>
        <label className="field">
          <span>Buffer after (minutes)</span>
          <input type="number" min="0" max="120" step="5" value={form.bufferMinutes} onChange={set("bufferMinutes")} />
        </label>
        <label className="field">
          <span>Price ($)</span>
          <input type="number" min="0" step="1" value={form.price} onChange={set("price")} />
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : initial ? "Save changes" : "Add service"}
        </button>
      </div>
    </form>
  );
}
