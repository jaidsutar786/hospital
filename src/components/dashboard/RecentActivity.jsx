function formatActivityDate(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

export default function RecentActivity({ items }) {
  return (
    <section className="dashboard-panel" aria-labelledby="recent-activity-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="recent-activity-title">Recent activity</h2>
          <p>Latest staff updates for this hospital</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="hospital-dashboard-empty">No staff activity has been recorded yet.</p>
      ) : (
        <ol className="hospital-dashboard-activity">
          {items.map((item) => (
            <li key={item.id}>
              <span className="hospital-activity-marker" aria-hidden="true" />
              <div>
                <p>
                  {item.summary}
                  {item.target ? <strong> · {item.target}</strong> : null}
                </p>
                <span>{item.actor} · {formatActivityDate(item.created_at)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
