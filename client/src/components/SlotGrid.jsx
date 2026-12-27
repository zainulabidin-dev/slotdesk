import { EmptyView, ErrorView, LoadingView } from "./StateViews.jsx";

// The slot grid only ever shows times the API says are genuinely free:
// business hours, staff rota, service length, buffer and existing bookings
// have all been accounted for server-side.
export default function SlotGrid({ availability, loading, error, selectedTime, onSelect, onRetry }) {
  if (loading) return <LoadingView label="Checking the diary…" />;
  if (error) return <ErrorView message={error} onRetry={onRetry} />;
  if (!availability) return null;
  if (availability.closed || availability.slots.length === 0) {
    return (
      <EmptyView title="No times available">
        {availability.reason || "Try another day, service or staff member."}
      </EmptyView>
    );
  }
  return (
    <div className="slot-grid" role="listbox" aria-label="Available times">
      {availability.slots.map((slot) => (
        <button
          key={slot.time}
          type="button"
          role="option"
          aria-selected={selectedTime === slot.time}
          className={`slot${selectedTime === slot.time ? " selected" : ""}`}
          onClick={() => onSelect(slot)}
        >
          <span className="slot-time">{slot.time}</span>
          <span className="slot-end">to {slot.endTime}</span>
        </button>
      ))}
    </div>
  );
}
