import { dayShort, parseDateString } from "../lib/format.js";

// Seven-day occupancy as plain CSS bars: booked minutes against the total
// staffed minutes that day. No chart library for seven bars.
export default function OccupancyChart({ occupancy }) {
  if (!occupancy) return null;
  return (
    <div className="occupancy">
      {occupancy.map((day) => {
        const { day: dayNum, dayOfWeek } = parseDateString(day.date);
        return (
          <div key={day.date} className="occupancy-day" title={
            day.closed ? "Closed" : `${day.percent}% booked (${Math.round(day.bookedMinutes / 60 * 10) / 10} of ${Math.round(day.capacityMinutes / 60 * 10) / 10} staffed hours)`
          }>
            <div className="occupancy-track">
              <div
                className={`occupancy-bar${day.closed ? " closed" : ""}`}
                style={{ height: `${day.closed ? 4 : Math.max(day.percent, 3)}%` }}
              />
            </div>
            <span className="occupancy-pct">{day.closed ? "—" : `${day.percent}%`}</span>
            <span className="occupancy-label">{dayShort(dayOfWeek)} {dayNum}</span>
          </div>
        );
      })}
    </div>
  );
}
