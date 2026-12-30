import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Building2,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock3,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import DashboardChart from '../components/dashboard/DashboardChart';
import DashboardMetrics from '../components/dashboard/DashboardMetrics';
import HospitalOverview from '../components/dashboard/HospitalOverview';
import RecentActivity from '../components/dashboard/RecentActivity';
import StaffOverview from '../components/dashboard/StaffOverview';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import { getDashboardSummary } from '../services/dashboard';
import { getPatients } from '../services/patients';
import { getHospitalApplications } from '../services/platform';
import { getVisits } from '../services/visits';

const visitStatuses = [
  ['scheduled', 'Scheduled'],
  ['in_progress', 'In progress'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
];

function roleLabel(role) {
  return role.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDashboardDate(value) {
  const date = value ? new Date(`${value}T00:00:00`) : new Date();
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function ApplicationStatus({ applications }) {
  return (
    <section className="dashboard-panel" aria-labelledby="hospital-applications-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="hospital-applications-title">Hospital applications</h2>
          <p>Current review status</p>
        </div>
      </div>
      {!applications.length ? (
        <p className="hospital-dashboard-empty">No hospital applications yet.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th className="table-serial-heading">Sr. No.</th><th>Hospital</th><th>Code</th><th>Status</th></tr></thead>
            <tbody>
              {applications.map((application, index) => (
                <tr key={application.id}>
                  <td className="table-serial-cell"><span className="table-serial-value">{index + 1}</span></td>
                  <td>{application.name}</td>
                  <td>{application.hospital_code}</td>
                  <td>
                    <span className={`static-status ${application.status === 'approved' ? 'is-active' : ['rejected', 'suspended'].includes(application.status) ? 'is-rejected' : 'is-pending'}`}>
                      {application.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function HospitalRegistrationDashboard({ user, applications, activeMemberships }) {
  const countStatus = (status) => applications.filter((application) => application.status === status).length;
  const chartData = [
    { label: 'Pending', value: countStatus('pending') },
    { label: 'Approved', value: countStatus('approved') },
    { label: 'Rejected', value: countStatus('rejected') },
    { label: 'Suspended', value: countStatus('suspended') },
  ];

  return (
    <div className="hospital-dashboard">
      <header className="hospital-dashboard-heading">
        <div>
          <p className="static-eyebrow">MEDIRECORD WORKSPACE</p>
          <h1>Welcome back, {user?.full_name || user?.username || 'there'}</h1>
          <p>Manage your hospital application and workspace access.</p>
        </div>
        <div className="hospital-dashboard-heading-actions">
          {activeMemberships.length > 1 ? (
            <Link className="admin-link-button" to="/select-hospital">Select hospital</Link>
          ) : (
            <Link className="admin-link-button" to="/hospital-registration">Register a hospital</Link>
          )}
        </div>
      </header>

      <DashboardMetrics
        label="Application metrics"
        items={[
          { label: 'Applications', value: applications.length, note: 'Your hospitals', icon: Building2 },
          { label: 'Under review', value: countStatus('pending'), note: 'Awaiting a decision', icon: Clock3 },
          { label: 'Approved', value: countStatus('approved'), note: 'Ready to access', icon: CheckCircle2 },
          {
            label: 'Needs attention',
            value: countStatus('rejected') + countStatus('suspended'),
            note: 'Rejected or suspended',
            icon: ClipboardList,
          },
        ]}
      />

      <div className="dashboard-content-grid">
        <DashboardChart
          title="Application status"
          description="Status of your submitted hospital applications"
          data={chartData}
        />
        <section className="dashboard-panel dashboard-notice" aria-labelledby="account-access-title">
          <div className="dashboard-panel-heading">
            <div>
              <h2 id="account-access-title">Workspace access</h2>
              <p>Account and approval details</p>
            </div>
          </div>
          <span className="static-card-label">Signed in as</span>
          <strong className="dashboard-account-name">{user?.email}</strong>
          <span className="static-card-note">
            Hospital access is enabled after a platform administrator approves its application.
          </span>
        </section>
      </div>
      <ApplicationStatus applications={applications} />
    </div>
  );
}

function HospitalQuickActions({ isHospitalAdmin, isReceptionist }) {
  if (isHospitalAdmin) return <StaffOverview />;

  return (
    <section className="dashboard-panel" aria-labelledby="patient-actions-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="patient-actions-title">Quick actions</h2>
          <p>Patient and visit workflows</p>
        </div>
      </div>
      <div className="dashboard-quick-links">
        <Link to="/patients"><UsersRound aria-hidden="true" size={16} />Find patients</Link>
        {isReceptionist && (
          <Link to="/patients/new"><UserPlus aria-hidden="true" size={16} />Register patient</Link>
        )}
        <Link to="/visits"><ClipboardList aria-hidden="true" size={16} />View visits</Link>
        {isReceptionist && (
          <Link to="/visits/new"><CalendarPlus aria-hidden="true" size={16} />Create visit</Link>
        )}
      </div>
    </section>
  );
}

function SelectedHospitalDashboard({ summary, activeMemberships }) {
  const isHospitalAdmin = summary.roles.includes('hospital_admin');
  const isDoctor = summary.roles.includes('doctor');
  const isReceptionist = summary.roles.includes('receptionist');
  const hospital = summary.hospital;
  const [operationalResult, setOperationalResult] = useState({
    hospitalId: null,
    reloadKey: -1,
    stats: null,
    error: '',
  });
  const [reloadKey, setReloadKey] = useState(0);
  const hasCurrentOperationalResult = operationalResult.hospitalId === hospital.id
    && operationalResult.reloadKey === reloadKey;
  const operationalStats = hasCurrentOperationalResult ? operationalResult.stats : null;
  const operationalError = hasCurrentOperationalResult ? operationalResult.error : '';
  const operationalLoading = !isHospitalAdmin && !hasCurrentOperationalResult;

  useEffect(() => {
    if (isHospitalAdmin) return undefined;

    let active = true;
    Promise.all([
      getPatients({ page: 1, page_size: 1, active: 'all' }),
      ...visitStatuses.map(async ([status]) => {
        const data = await getVisits({ status, page: 1, page_size: 1 });
        return [status, data.count];
      }),
    ])
      .then(([patients, ...visitCounts]) => {
        if (active) {
        setOperationalResult({
          hospitalId: hospital.id,
          reloadKey,
          stats: {
            patients: patients.count,
            visits: Object.fromEntries(visitCounts),
          },
          error: '',
          });
        }
      })
      .catch((requestError) => {
      if (active) {
        setOperationalResult({
          hospitalId: hospital.id,
          reloadKey,
          stats: null,
          error: getApiError(requestError),
        });
      }
      });

    return () => { active = false; };
  }, [hospital.id, isHospitalAdmin, reloadKey]);

  const visitTotal = operationalStats
    ? Object.values(operationalStats.visits).reduce((total, count) => total + count, 0)
    : null;
  const chartData = operationalStats
    ? visitStatuses.map(([status, label]) => ({
      label,
      value: operationalStats.visits[status],
    }))
    : [];
  const workspaceLabel = isDoctor && isReceptionist
    ? 'Clinical and reception workspace'
    : isDoctor
      ? 'Doctor workspace'
      : isReceptionist
        ? 'Reception workspace'
        : 'Hospital workspace';

  const metricItems = isHospitalAdmin
    ? [
      { label: 'Total staff', value: summary.staff_summary.total, note: 'Hospital team', icon: UsersRound },
      { label: 'Active staff', value: summary.staff_summary.active, note: 'With active access', icon: CheckCircle2 },
      { label: 'Inactive staff', value: summary.staff_summary.inactive, note: 'Access not active', icon: Clock3 },
      { label: 'Pending invites', value: summary.staff_summary.pending_invitations, note: 'Awaiting response', icon: UserPlus },
    ]
    : [
      { label: 'Patients', value: operationalStats?.patients, note: 'In this hospital register', icon: UsersRound },
      { label: 'Total visits', value: visitTotal, note: 'All recorded visits', icon: ClipboardList },
      { label: 'In progress', value: operationalStats?.visits.in_progress, note: 'Open consultations', icon: Clock3 },
      { label: 'Completed', value: operationalStats?.visits.completed, note: 'Completed visits', icon: CheckCircle2 },
    ];

  return (
    <div className="hospital-dashboard">
      <header className="hospital-dashboard-heading">
        <div>
          <p className="static-eyebrow">{workspaceLabel.toUpperCase()}</p>
          <h1>Welcome back, {summary.welcome_name}</h1>
          <p className="hospital-dashboard-context">
            <strong>{hospital.name}</strong>
            <span>{summary.roles.map(roleLabel).join(' · ')}</span>
          </p>
        </div>
        <div className="hospital-dashboard-heading-actions">
          <time dateTime={summary.today}>{formatDashboardDate(summary.today)}</time>
          {activeMemberships.length > 1 && (
            <Link className="admin-link-button" to="/select-hospital">Switch hospital</Link>
          )}
        </div>
      </header>

      <DashboardMetrics label="Hospital dashboard metrics" items={metricItems} />
      <div className="dashboard-content-grid">
        <DashboardChart
          title={isHospitalAdmin ? 'Staff by role' : 'Visits by status'}
          description={isHospitalAdmin
            ? 'Doctors and receptionists with access to this hospital'
            : `All recorded visits at ${hospital.name}`}
          data={isHospitalAdmin
            ? [
              { label: 'Doctors', value: summary.staff_summary.doctors },
              { label: 'Receptionists', value: summary.staff_summary.receptionists },
            ]
            : chartData}
          loading={!isHospitalAdmin && operationalLoading}
          error={!isHospitalAdmin ? operationalError : ''}
          onRetry={!isHospitalAdmin ? () => setReloadKey((key) => key + 1) : undefined}
        />
        <div className="dashboard-side-stack">
          <HospitalQuickActions
            isHospitalAdmin={isHospitalAdmin}
            isReceptionist={isReceptionist}
          />
          <HospitalOverview hospital={hospital} />
        </div>
      </div>
      {isHospitalAdmin && <RecentActivity items={summary.recent_activity} />}
    </div>
  );
}

export default function Dashboard() {
  const { user, loading: authLoading } = useAuth();
  const {
    activeMemberships,
    selectedMembership,
    loading: membershipsLoading,
    loadError: membershipsError,
  } = useHospital();
  const [summary, setSummary] = useState(null);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applicationsForUserId, setApplicationsForUserId] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const selectedHospitalId = selectedMembership?.hospital_id;
  const userId = user?.id;
  const isSuperuser = user?.is_superuser;

  useEffect(() => {
    let active = true;
    if (authLoading || membershipsLoading || membershipsError || !userId || isSuperuser) {
      return () => { active = false; };
    }

    if (selectedHospitalId) {
      getDashboardSummary()
        .then((data) => {
          if (active) {
            setSummary(data);
            setError('');
          }
        })
        .catch((requestError) => {
          if (active) setError(getApiError(requestError));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      getHospitalApplications()
        .then((data) => {
          if (active) {
            setApplications(data);
            setError('');
          }
        })
        .catch((requestError) => {
          if (active) setError(getApiError(requestError));
        })
        .finally(() => {
          if (active) {
            setApplicationsForUserId(userId);
            setLoading(false);
          }
        });
    }

    return () => { active = false; };
  }, [authLoading, isSuperuser, membershipsError, membershipsLoading, reloadKey, selectedHospitalId, userId]);

  const requestError = membershipsError || error;
  if (authLoading) {
    return <p className="hospital-dashboard-state" role="status">Loading hospital dashboard…</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (requestError) {
    return (
      <div className="hospital-dashboard">
        <p className="auth-error" role="alert">{requestError}</p>
        <button
          className="admin-action-button"
          type="button"
          onClick={() => {
            if (membershipsError) {
              window.location.reload();
              return;
            }
            setReloadKey((key) => key + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  const selectedSummaryPending = selectedHospitalId && summary?.hospital.id !== selectedHospitalId;
  const applicationsPending = !selectedHospitalId
    && !user?.is_superuser
    && applicationsForUserId !== user?.id;
  if (membershipsLoading || (!user?.is_superuser && (loading || selectedSummaryPending || applicationsPending))) {
    return <p className="hospital-dashboard-state" role="status">Loading hospital dashboard…</p>;
  }

  if (user?.is_superuser) {
    return <Navigate to="/platform-admin" replace />;
  }

  if (selectedMembership && summary) {
    return <SelectedHospitalDashboard summary={summary} activeMemberships={activeMemberships} />;
  }

  return (
    <HospitalRegistrationDashboard
      user={user}
      applications={applications}
      activeMemberships={activeMemberships}
    />
  );
}
