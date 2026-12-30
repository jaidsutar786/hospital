import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock3,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import DashboardChart from '../components/dashboard/DashboardChart';
import DashboardMetrics from '../components/dashboard/DashboardMetrics';
import { getApiError } from '../services/auth';
import { getPlatformOverview } from '../services/platform';

export default function PlatformDashboard() {
  const [overviewResult, setOverviewResult] = useState({ reloadKey: -1, data: null, error: '' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getPlatformOverview()
      .then((data) => {
        if (active) setOverviewResult({ reloadKey, data, error: '' });
      })
      .catch((requestError) => {
        if (active) setOverviewResult({
          reloadKey,
          data: null,
          error: getApiError(requestError),
        });
      });
    return () => { active = false; };
  }, [reloadKey]);

  const hasCurrentOverview = overviewResult.reloadKey === reloadKey;
  const overview = hasCurrentOverview ? overviewResult.data : null;
  const error = hasCurrentOverview ? overviewResult.error : '';
  const loading = !hasCurrentOverview;
  const chartData = overview
    ? [
      { label: 'Pending', value: overview.hospitals_pending },
      { label: 'Approved', value: overview.hospitals_approved },
      {
        label: 'Rejected',
        value: overview.hospitals_total
          - overview.hospitals_pending
          - overview.hospitals_approved
          - overview.hospitals_suspended,
      },
      { label: 'Suspended', value: overview.hospitals_suspended },
    ]
    : [];

  return (
    <div className="hospital-dashboard">
      <header className="hospital-dashboard-heading">
        <div>
          <p className="static-eyebrow">PLATFORM ADMINISTRATION</p>
          <h1>Dashboard overview</h1>
          <p>Monitor hospital onboarding and platform access at a glance.</p>
        </div>
        <div className="hospital-dashboard-heading-actions">
          <Link className="admin-link-button" to="/platform-admin/hospitals">Manage hospitals</Link>
          <Link className="admin-link-button" to="/platform-admin/users">Manage users</Link>
        </div>
      </header>

      <DashboardMetrics
        label="Platform metrics"
        items={[
          { label: 'Registered hospitals', value: overview?.hospitals_total, note: 'Across the platform', icon: Building2 },
          { label: 'Awaiting review', value: overview?.hospitals_pending, note: 'Applications to review', icon: Clock3 },
          { label: 'Approved hospitals', value: overview?.hospitals_approved, note: 'Active hospital workspaces', icon: CheckCircle2 },
          { label: 'Suspended hospitals', value: overview?.hospitals_suspended, note: 'Access currently paused', icon: ShieldCheck },
        ]}
      />

      <div className="dashboard-content-grid">
        <DashboardChart
          title="Hospital status"
          description="All registered hospitals by current platform status"
          data={chartData}
          loading={loading}
          error={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
        <section className="dashboard-panel" aria-labelledby="platform-access-title">
          <div className="dashboard-panel-heading">
            <div>
              <h2 id="platform-access-title">Platform access</h2>
              <p>Account totals</p>
            </div>
          </div>
          <div className="dashboard-access-stat">
            <span className="dashboard-metric-icon" aria-hidden="true"><UsersRound size={18} /></span>
            <div><span>User profiles</span><strong>{overview?.accounts_total ?? '—'}</strong></div>
          </div>
          <div className="dashboard-access-stat">
            <span className="dashboard-metric-icon" aria-hidden="true"><ShieldCheck size={18} /></span>
            <div><span>Hospital memberships</span><strong>{overview?.memberships_total ?? '—'}</strong></div>
          </div>
        </section>
      </div>

      <section className="dashboard-panel dashboard-privacy-note">
        <h2>Administrator access</h2>
        <p>Platform screens show hospital and account metadata only. Patient medical records are not included here.</p>
      </section>
    </div>
  );
}
