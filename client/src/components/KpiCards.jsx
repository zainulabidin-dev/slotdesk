import Icon from "./Icon.jsx";
import { money } from "../lib/format.js";

export default function KpiCards({ stats }) {
  if (!stats) return null;
  const cards = [
    { icon: "calendar", label: "Bookings today", value: stats.todayCount, note: "pending, confirmed & completed" },
    { icon: "clock", label: "Awaiting confirmation", value: stats.pendingCount, note: "pending requests in the diary" },
    { icon: "ticket", label: "This week's takings", value: money(stats.weekRevenue), note: "confirmed & completed, Mon–Sun" },
    { icon: "alert", label: "Cancellation rate", value: `${stats.cancellationRate}%`, note: "cancelled & no-show of finished" },
  ];
  return (
    <div className="kpi-row">
      {cards.map((card) => (
        <article key={card.label} className="kpi-card">
          <span className="kpi-icon"><Icon name={card.icon} /></span>
          <p className="kpi-value">{card.value}</p>
          <p className="kpi-label">{card.label}</p>
          <p className="kpi-note">{card.note}</p>
        </article>
      ))}
    </div>
  );
}
