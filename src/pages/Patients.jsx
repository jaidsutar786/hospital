import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { useHospital } from '../context/useHospital';
import PatientRegistrationDialog from '../components/patients/PatientRegistrationDialog';
import { getApiError } from '../services/auth';
import { getPatients, updatePatient } from '../services/patients';

const pageSize = 20;

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
    .format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function statusClass(isActive) {
  return isActive ? 'is-active' : 'is-rejected';
}

export default function Patients() {
  const location = useLocation();
  const navigate = useNavigate();
  const { selectedMembership } = useHospital();
  const showRegistrationDialog = location.pathname === '/patients/new';
  const roles = selectedMembership?.roles || [];
  const canWrite = roles.includes('hospital_admin') || roles.includes('receptionist');
  const [patients, setPatients] = useState([]);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [searchBy, setSearchBy] = useState('all');
  const [activeFilter, setActiveFilter] = useState('active');
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [savingPatientId, setSavingPatientId] = useState('');

  useEffect(() => {
    const refreshSyncedRecords = () => setReloadKey((key) => key + 1);
    window.addEventListener('medirecord-data-synced', refreshSyncedRecords);
    return () => window.removeEventListener('medirecord-data-synced', refreshSyncedRecords);
  }, []);

  useEffect(() => {
    let active = true;
    getPatients({
      page,
      page_size: pageSize,
      active: activeFilter,
      ...(search ? { search, search_by: searchBy } : {}),
    })
      .then((data) => {
        if (active) {
          setPatients(data.results);
          setCount(data.count);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [activeFilter, page, reloadKey, search, searchBy]);

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const clearSearch = () => {
    setSearchDraft('');
    setSearch('');
    setSearchBy('all');
    setPage(1);
  };

  const togglePatientStatus = async (patient) => {
    const nextIsActive = !patient.is_active;
    const confirmation = nextIsActive
      ? `Reactivate ${patient.full_name}?`
      : `Deactivate ${patient.full_name}? Their visit history will be retained.`;
    if (!window.confirm(confirmation)) return;

    setSavingPatientId(patient.id);
    setActionError('');
    try {
      await updatePatient(patient.id, { is_active: nextIsActive });
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setActionError(getApiError(requestError));
    } finally {
      setSavingPatientId('');
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const firstResult = count === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastResult = Math.min(page * pageSize, count);

  return (
    <>
    <div className="patient-page">
      <header className="record-list-header">
        <div className="record-list-heading">
          <span className="record-list-icon" aria-hidden="true">
            <UsersRound size={20} />
          </span>
          <div>
            <h1>Patients</h1>
            <p>Search and manage patient registrations for this hospital.</p>
          </div>
        </div>
        {canWrite && (
          <Link className="admin-link-button patient-register-action" to="/patients/new">
            <UserPlus aria-hidden="true" size={15} />
            Register patient
          </Link>
        )}
      </header>

      <form className="patient-list-search" onSubmit={submitSearch}>
        <label className="patient-search-input">
          <Search aria-hidden="true" size={16} />
          <span className="list-control-sr-only">Search patients</span>
          <input
            placeholder="Search patients..."
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
          />
        </label>
        <label className="patient-search-select">
          <span className="list-control-sr-only">Search by</span>
          <select value={searchBy} onChange={(event) => setSearchBy(event.target.value)}>
            <option value="all">All fields</option>
            <option value="name">Name</option>
            <option value="mobile">Mobile</option>
            <option value="patient_number">Patient number</option>
          </select>
        </label>
        <label className="patient-search-select">
          <span className="list-control-sr-only">Patient status</span>
          <select
            value={activeFilter}
            onChange={(event) => { setPage(1); setActiveFilter(event.target.value); }}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="all">All patients</option>
          </select>
        </label>
        <div className="patient-search-actions">
          <button className="admin-action-button is-primary" type="submit">
            <Search aria-hidden="true" size={14} />
            Search
          </button>
          {(search || searchDraft) && (
            <button className="admin-action-button" type="button" onClick={clearSearch}>Clear</button>
          )}
        </div>
      </form>

      {actionError && <p className="auth-error patient-list-action-error" role="alert">{actionError}</p>}
      {error ? (
        <div className="patient-state-panel">
          <p className="auth-error" role="alert">{error}</p>
          <button className="admin-action-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <p className="patient-state-panel" role="status">Loading patients…</p>
      ) : patients.length === 0 ? (
        <div className="patient-state-panel" role="status">
          <strong>{search ? 'No patients found' : 'No patients registered yet'}</strong>
          <span>{search ? 'Try another name, mobile number, or patient number.' : 'Register a patient to get started.'}</span>
          {canWrite && !search && <Link className="admin-link-button" to="/patients/new">Register patient</Link>}
        </div>
      ) : (
        <>
          <div className="admin-table-wrap patient-table-wrap">
            <table className="admin-table patient-table">
              <thead>
                <tr>
                  <th className="table-serial-heading" scope="col">Sr. No.</th>
                  <th>Patient number</th>
                  <th>Patient</th>
                  <th>Mobile</th>
                  <th>Date of birth</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient, index) => (
                  <tr
                    key={patient.id}
                    className="patient-clickable-row"
                    tabIndex={0}
                    aria-label={`Open patient profile for ${patient.full_name}`}
                    onClick={() => navigate(`/patients/${patient.id}`)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(`/patients/${patient.id}`);
                      }
                    }}
                  >
                    <td className="table-serial-cell"><span className="table-serial-value">{firstResult + index}</span></td>
                    <td className="patient-number-cell">
                      <Link
                        to={`/patients/${patient.id}`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {patient.patient_number}
                      </Link>
                    </td>
                    <td className="patient-name-cell">{patient.full_name}</td>
                    <td>{patient.mobile || '—'}</td>
                    <td>{formatDate(patient.date_of_birth)}</td>
                    <td>
                      <span className={`static-status ${patient.offline_status === 'pending' ? 'is-pending' : statusClass(patient.is_active)}`}>
                        {patient.offline_status === 'pending'
                          ? 'Pending sync'
                          : patient.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="patient-row-actions">
                        <Link
                          className="patient-icon-action"
                          to={`/patients/${patient.id}`}
                          aria-label={`View ${patient.full_name}`}
                          title="View patient"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Eye aria-hidden="true" size={15} />
                        </Link>
                        {canWrite && (
                          <Link
                            className="patient-icon-action"
                            to={`/patients/${patient.id}/edit`}
                            aria-label={`Edit ${patient.full_name}`}
                            title="Edit patient"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Pencil aria-hidden="true" size={14} />
                          </Link>
                        )}
                        {canWrite && (
                          <button
                            className={`patient-icon-action${patient.is_active ? ' is-danger' : ' is-restore'}`}
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              togglePatientStatus(patient);
                            }}
                            disabled={savingPatientId === patient.id}
                            aria-label={`${patient.is_active ? 'Deactivate' : 'Reactivate'} ${patient.full_name}`}
                            title={patient.is_active ? 'Deactivate patient' : 'Reactivate patient'}
                          >
                            {patient.is_active
                              ? <Trash2 aria-hidden="true" size={14} />
                              : <RotateCcw aria-hidden="true" size={14} />}
                          </button>
                        )}
                      </div>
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
    {showRegistrationDialog && (
      <PatientRegistrationDialog />
    )}
    </>
  );
}
