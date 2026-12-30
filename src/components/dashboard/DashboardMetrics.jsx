export default function DashboardMetrics({ items, label }) {
  return (
    <section className="dashboard-metrics" aria-label={label}>
      {items.map(({ label: metricLabel, value, note, icon: Icon }) => (
        <article className="dashboard-metric" key={metricLabel}>
          <span className="dashboard-metric-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <div className="dashboard-metric-copy">
            <span className="dashboard-metric-label">{metricLabel}</span>
            <strong>{value ?? '—'}</strong>
            {note && <span className="dashboard-metric-note">{note}</span>}
          </div>
        </article>
      ))}
    </section>
  );
}
