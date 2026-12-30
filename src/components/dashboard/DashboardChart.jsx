import { lazy, Suspense } from 'react';

const DashboardChartContent = lazy(() => import('./DashboardChartContent'));

export default function DashboardChart({
  title,
  description,
  data,
  loading = false,
  error = '',
  onRetry,
}) {
  return (
    <section className="dashboard-panel dashboard-chart-panel" aria-labelledby="dashboard-chart-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="dashboard-chart-title">{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {loading ? (
        <p className="dashboard-chart-state" role="status">Loading chart data…</p>
      ) : error ? (
        <div className="dashboard-chart-state" role="alert">
          <p>{error}</p>
          {onRetry && (
            <button className="admin-action-button" type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      ) : (
        <div className="dashboard-chart" role="img" aria-label={`${title}: ${data.map(({ label, value }) => `${label}, ${value}`).join('; ')}`}>
          <Suspense fallback={<span className="dashboard-chart-state" role="status">Loading chart…</span>}>
            <DashboardChartContent data={data} />
          </Suspense>
        </div>
      )}
    </section>
  );
}
