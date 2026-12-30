import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import { getVisits } from '../services/visits';

const pageSize = 20;

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function statusClass(status) {
  if (status === 'completed') return 'is-active';
  if (status === 'in_progress') return 'is-pending';
  if (status === 'cancelled') return 'is-rejected';
  return 'is-info';
}

export default function Visits() {
  const { selectedMembership } = useHospital();
  const roles = selectedMembership?.roles || [];
  const canCreate = roles.includes('hospital_admin') || roles.includes('receptionist');
  const [results, setResults] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const requestKey = `${selectedMembership?.hospital_id}:${page}:${statusFilter}:${reloadKey}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    const refreshSyncedRecords = () => setReloadKey((key) => key + 1);
    window.addEventListener('medirecord-data-synced', refreshSyncedRecords);
    return () => window.removeEventListener('medirecord-data-synced', refreshSyncedRecords);
  }, []);

  useEffect(() => {
    let active = true;
    getVisits({ page, page_size: pageSize, ...(statusFilter ? { status: statusFilter } : {}) })
      .then((data) => {
        if (active) {
          setResults(data.results);
          setCount(data.count);
          setError('');
          setLoadedKey(requestKey);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError));
          setLoadedKey(requestKey);
        }
      });
    return () => { active = false; };
  }, [page, reloadKey, requestKey, statusFilter, selectedMembership?.hospital_id]);

  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const firstResult = count === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastResult = Math.min(page * pageSize, count);

  return (
    <div className="patient-page">
      <header className="record-list-header visit-list-header">
        <div className="record-list-heading">
          <span className="record-list-icon" aria-hidden="true">
            <CalendarDays size={20} />
          </span>
          <div>
            <h1>Visits</h1>
            <p>Manage visits and continue patient consultations at this hospital.</p>
          </div>
        </div>
        <div className="visit-list-actions">
          <label className="patient-search-select visit-status-select">
            <span className="list-control-sr-only">Visit status</span>
            <select
              value={statusFilter || 'all'}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value === 'all' ? '' : event.target.value);
              }}
            >
              <option value="all">All statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          {canCreate && (
            <Link className="admin-link-button patient-register-action" to="/visits/new">
              <CalendarPlus aria-hidden="true" size={15} />
              Create visit
            </Link>
          )}
        </div>
      </header>

      {error ? (
        <div className="patient-state-panel">
          <p className="auth-error" role="alert">{error}</p>
          <button className="admin-action-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <p className="patient-state-panel" role="status">Loading visits…</p>
      ) : results.length === 0 ? (
        <div className="patient-state-panel" role="status">
          <strong>No visits found</strong>
          <span>{statusFilter ? 'Try another status filter.' : 'Create a visit to start recording consultations.'}</span>
          {canCreate && !statusFilter && (
            <Link className="admin-link-button" to="/visits/new">Create visit</Link>
          )}
        </div>
      ) : (
        <>
          <div className="admin-table-wrap patient-table-wrap">
            <table className="admin-table visit-table">
              <thead>
                <tr>
                  <th className="table-serial-heading" scope="col">Sr. No.</th>
                  <th>Visit No.</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Date &amp; Time</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {results.map((visit, index) => (
                  <tr key={visit.id}>
                    <td className="table-serial-cell"><span className="table-serial-value">{firstResult + index}</span></td>
                    <td className="patient-number-cell">{visit.visit_number}</td>
                    <td className="patient-name-cell">
                      <Link className="patient-row-link" to={`/patients/${visit.patient}`}>
                        {visit.patient_name}
                      </Link>
                    </td>
                    <td>{visit.doctor_name || '—'}</td>
                    <td>{formatDate(visit.visit_datetime)}</td>
                    <td>
                      <span className={`static-status ${statusClass(visit.status)}`}>
                        {visit.offline_status === 'pending'
                          ? `Pending sync · ${visit.status.replaceAll('_', ' ')}`
                          : visit.status.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <Link className="patient-row-link" to={`/visits/${visit.id}`}>Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="staff-pagination patient-pagination">
            <button
              className="patient-page-button"
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              aria-label="Previous page"
              title="Previous page"
            >
              <ChevronLeft aria-hidden="true" size={16} />
            </button>
            <span className="patient-result-count">
              Showing {firstResult} to {lastResult} of {count} results
            </span>
            <span className="patient-current-page" aria-current="page">{page}</span>
            <button
              className="patient-page-button"
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
              aria-label="Next page"
              title="Next page"
            >
              <ChevronRight aria-hidden="true" size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
