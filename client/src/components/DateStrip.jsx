import { dayShort } from "../lib/format.js";

// Horizontal strip of the next two weeks. Closed days stay visible but
// disabled, so the week's rhythm (closed Sundays) is obvious at a glance.
export default function DateStrip({ days, selected, closedDays, onSelect }) {
  return (
    <div className="date-strip" role="listbox" aria-label="Choose a date">
      {days.map((day) => {
        const closed = closedDays.includes(day.dayOfWeek);
        return (
          <button
            key={day.date}
            type="button"
            role="option"
            aria-selected={selected === day.date}
            className={`date-chip${selected === day.date ? " selected" : ""}${closed ? " closed" : ""}`}
            disabled={closed}
            onClick={() => onSelect(day.date)}
            title={closed ? "Closed" : undefined}
          >
            <span className="date-chip-day">{day.isToday ? "Today" : dayShort(day.dayOfWeek)}</span>
            <span className="date-chip-num">{day.day}</span>
            <span className="date-chip-note">{closed ? "Closed" : ""}</span>
          </button>
        );
      })}
    </div>
  );
}
