import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  Search,
  UserRound,
} from 'lucide-react';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import { getPatient, getPatientHistory, getPatients, updatePatient } from '../services/patients';
import { getPrescriptions } from '../services/prescriptions';

function displayDate(value) {
  if (!value) return 'Not provided';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' })
    .format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function displayValue(value) {
  return value === null || value === undefined || value === '' ? 'Not provided' : value;
}

function displayGender(value) {
  return value ? value.replaceAll('_', ' ') : 'Not provided';
}

function displayDateTime(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function PatientVisitHistory({
  history,
  historyLoading,
  historyPageNumber,
  historyReload,
  onPageChange,
  patientId,
  canCreateVisit,
  patient,
  hasDoctorRole,
}) {
  const totalPages = Math.max(1, Math.ceil(history.count / 10));

  return (
    <section className="patient-profile-panel" aria-labelledby="patient-history-heading">
      <div className="patient-profile-panel-heading">
        <div>
          <h2 id="patient-history-heading">Visit history</h2>
          <p>Consultations recorded for this patient</p>
        </div>
        {canCreateVisit && patient.is_active && patient.offline_status !== 'pending' && (
          <Link className="admin-link-button" to={`/visits/new?patient=${patient.id}`}>
            New visit
          </Link>
        )}
      </div>
      {historyLoading ? (
        <p className="patient-history-empty" role="status">Loading visit history…</p>
      ) : history.error ? (
        <div className="patient-history-empty">
          <p className="auth-error" role="alert">{history.error}</p>
          <button className="admin-action-button" type="button" onClick={historyReload}>
            Try again
          </button>
        </div>
      ) : history.results.length === 0 ? (
        <div className="patient-history-empty" role="status">
          <strong>No visits recorded yet.</strong>
          <p>Visits for this patient will appear here.</p>
        </div>
      ) : (
        <div className="visit-history-list">
          {history.results.map((visit) => (
            <article className="visit-history-item" key={visit.id}>
              <div>
                <strong>{visit.visit_number}</strong>
                <span>{displayDateTime(visit.visit_datetime)}</span>
              </div>
              <span className={`static-status ${visit.status === 'completed' ? 'is-active' : visit.status === 'in_progress' ? 'is-pending' : 'is-info'}`}>
                {visit.status.replaceAll('_', ' ')}
              </span>
              <Link className="patient-row-link" to={`/visits/${visit.id}`}>Open visit</Link>
              {hasDoctorRole && visit.diagnosis && <p>{visit.diagnosis}</p>}
            </article>
          ))}
          {history.count > 10 && (
            <div className="staff-pagination patient-pagination">
              <button
                className="admin-action-button"
                type="button"
                disabled={historyPageNumber <= 1}
                onClick={() => onPageChange({ patientId, page: historyPageNumber - 1 })}
              >
                Previous
              </button>
              <span>Page {historyPageNumber} of {totalPages}</span>
              <button
                className="admin-action-button"
                type="button"
                disabled={historyPageNumber >= totalPages}
                onClick={() => onPageChange({ patientId, page: historyPageNumber + 1 })}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function PatientPrescriptionHistory({
  history,
  loading,
  pageNumber,
  onPageChange,
  patientId,
  onRetry,
}) {
  const totalPages = Math.max(1, Math.ceil(history.count / 10));

  return (
    <section className="patient-profile-panel" aria-labelledby="patient-prescription-history-heading">
      <div className="patient-profile-panel-heading">
        <div>
          <h2 id="patient-prescription-history-heading">Prescription history</h2>
          <p>Prescriptions saved during this patient’s visits</p>
        </div>
      </div>
      {loading ? (
        <p className="patient-history-empty" role="status">Loading prescription history…</p>
      ) : history.error ? (
        <div className="patient-history-empty">
          <p className="auth-error" role="alert">{history.error}</p>
          <button className="admin-action-button" type="button" onClick={onRetry}>Try again</button>
        </div>
      ) : history.results.length === 0 ? (
        <div className="patient-history-empty" role="status">
          <strong>No prescriptions recorded for this patient at this hospital.</strong>
        </div>
      ) : (
        <>
          <div className="visit-history-list">
            {history.results.map((prescription) => (
              <article className="visit-history-item prescription-history-item" key={prescription.id}>
                <div>
                  <strong>{prescription.prescription_number}</strong>
                  <span>{displayDate(prescription.prescription_date)}</span>
                </div>
                <span>{prescription.prescribing_doctor_name}</span>
                <span>{prescription.medicine_count} medicine{prescription.medicine_count === 1 ? '' : 's'}</span>
                <span className="prescription-status">
                  {prescription.status === 'cancelled' ? 'Cancelled' : 'Saved'}
                </span>
                <Link className="patient-row-link" to={`/visits/${prescription.visit}`}>
                  View prescription
                </Link>
              </article>
            ))}
          </div>
          {history.count > 10 && (
            <div className="staff-pagination patient-pagination">
              <button
                className="admin-action-button"
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => onPageChange({ patientId, page: pageNumber - 1 })}
              >
                Previous
              </button>
              <span>Page {pageNumber} of {totalPages}</span>
              <button
                className="admin-action-button"
                type="button"
                disabled={pageNumber >= totalPages}
                onClick={() => onPageChange({ patientId, page: pageNumber + 1 })}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  if (!year || !month || !day) return null;

  const todayParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const today = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
  const todayYear = Number(today.year);
  const todayMonth = Number(today.month);
  const todayDay = Number(today.day);
  const birthdayHasNotPassed = todayMonth < month
    || (todayMonth === month && todayDay < day);
  const age = todayYear - year - Number(birthdayHasNotPassed);
  return age >= 0 ? age : null;
}

function PatientInfoSection({ title, items }) {
  return (
    <section className="patient-profile-panel patient-profile-section">
      <h2>{title}</h2>
      <dl className="hospital-overview-details patient-detail-grid">
        {items.map(([label, value]) => (
          <div className="hospital-overview-item" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function PatientDetails() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const { selectedMembership } = useHospital();
  const selectedHospitalId = selectedMembership?.hospital_id;
  const patientPickerRef = useRef(null);
  const canWrite = selectedMembership?.roles.some(
    (role) => role === 'hospital_admin' || role === 'receptionist',
  );
  const hasDoctorRole = selectedMembership?.roles.includes('doctor');
  const [profile, setProfile] = useState({
    patient: null,
    patientId: null,
    hospitalId: null,
    reloadKey: null,
    loading: true,
    error: '',
  });
  const [statusError, setStatusError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState('analytics');
  const [patientPickerOpen, setPatientPickerOpen] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientPickerTab, setPatientPickerTab] = useState('patients');
  const [patientPickerResult, setPatientPickerResult] = useState({
    query: '',
    results: [],
    count: 0,
    error: '',
  });
  const [recentPatients, setRecentPatients] = useState({
    hospitalId: null,
    results: [],
    error: '',
  });
  const [history, setHistory] = useState({
    results: [],
    count: 0,
    error: '',
  });
  const [historyPage, setHistoryPage] = useState({ patientId: null, page: 1 });
  const [historyReloadKey, setHistoryReloadKey] = useState(0);
  const [historyLoadedKey, setHistoryLoadedKey] = useState('');
  const [prescriptionHistory, setPrescriptionHistory] = useState({
    results: [],
    count: 0,
    error: '',
  });
  const [prescriptionPage, setPrescriptionPage] = useState({ patientId: null, page: 1 });
  const [prescriptionReloadKey, setPrescriptionReloadKey] = useState(0);
  const [prescriptionLoadedKey, setPrescriptionLoadedKey] = useState('');
  const historyPageNumber = historyPage.patientId === patientId ? historyPage.page : 1;
  const historyRequestKey = `${patientId}:${selectedHospitalId}:${historyPageNumber}:${historyReloadKey}`;
  const historyLoading = historyLoadedKey !== historyRequestKey;
  const prescriptionPageNumber = prescriptionPage.patientId === patientId ? prescriptionPage.page : 1;
  const prescriptionRequestKey = `${patientId}:${selectedHospitalId}:${prescriptionPageNumber}:${prescriptionReloadKey}`;
  const prescriptionLoading = prescriptionLoadedKey !== prescriptionRequestKey;
  const canCreateVisit = selectedMembership?.roles.some(
    (role) => role === 'hospital_admin' || role === 'receptionist',
  );
  const patientPickerQuery = patientSearch.trim();
  const patientPickerCurrentResult = patientPickerResult.query === patientPickerQuery
    ? patientPickerResult
    : null;
  const recentPatientsForHospital = recentPatients.hospitalId === selectedHospitalId
    ? recentPatients.results
    : [];
  const recentPatientsError = recentPatients.hospitalId === selectedHospitalId
    ? recentPatients.error
    : '';

  useEffect(() => {
    const refreshSyncedRecords = () => {
      setReloadKey((key) => key + 1);
      setHistoryReloadKey((key) => key + 1);
      setPrescriptionReloadKey((key) => key + 1);
    };
    window.addEventListener('medirecord-data-synced', refreshSyncedRecords);
    return () => window.removeEventListener('medirecord-data-synced', refreshSyncedRecords);
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedHospitalId) return () => { active = false; };

    getPatient(patientId)
      .then((data) => {
        if (active) {
          setProfile({
            patient: data,
            patientId,
            hospitalId: selectedHospitalId,
            reloadKey,
            loading: false,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setProfile({
            patient: null,
            patientId,
            hospitalId: selectedHospitalId,
            reloadKey,
            loading: false,
            error: getApiError(requestError),
          });
        }
      });
    return () => { active = false; };
  }, [patientId, reloadKey, selectedHospitalId]);

  useEffect(() => {
    let active = true;
    if (!selectedHospitalId) return () => { active = false; };
    getPatientHistory(patientId, { page: historyPageNumber, page_size: 10 })
      .then((data) => {
        if (active) {
          setHistory((current) => ({
            ...current,
            results: data.results,
            count: data.count,
            error: '',
          }));
          setHistoryLoadedKey(historyRequestKey);
        }
      })
      .catch((requestError) => {
        if (active) {
          setHistory((current) => ({
            ...current,
            error: getApiError(requestError),
          }));
          setHistoryLoadedKey(historyRequestKey);
        }
      });
    return () => { active = false; };
  }, [historyPageNumber, historyReloadKey, historyRequestKey, patientId, selectedHospitalId]);

  useEffect(() => {
    let active = true;
    if (!selectedHospitalId || !hasDoctorRole) return () => { active = false; };
    getPrescriptions({
      patient_id: patientId,
      page: prescriptionPageNumber,
      page_size: 10,
    })
      .then((data) => {
        if (active) {
          setPrescriptionHistory({
            results: data.results,
            count: data.count,
            error: '',
          });
          setPrescriptionLoadedKey(prescriptionRequestKey);
        }
      })
      .catch((requestError) => {
        if (active) {
          setPrescriptionHistory((current) => ({
            ...current,
            error: getApiError(requestError),
          }));
          setPrescriptionLoadedKey(prescriptionRequestKey);
        }
      });
    return () => { active = false; };
  }, [
    hasDoctorRole,
    patientId,
    prescriptionPageNumber,
    prescriptionReloadKey,
    prescriptionRequestKey,
    selectedHospitalId,
  ]);

  useEffect(() => {
    let active = true;
    if (!patientPickerOpen || !selectedHospitalId) return () => { active = false; };
    getPatients({ page: 1, page_size: 10, active: 'active' })
      .then((data) => {
        if (active) {
          setRecentPatients({
            hospitalId: selectedHospitalId,
            results: data.results,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setRecentPatients({
            hospitalId: selectedHospitalId,
            results: [],
            error: getApiError(requestError),
          });
        }
      });
    return () => { active = false; };
  }, [patientPickerOpen, selectedHospitalId]);

  useEffect(() => {
    if (!patientPickerOpen || patientPickerQuery.length < 2) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      getPatients({
        page: 1,
        page_size: 10,
        active: 'active',
        search: patientPickerQuery,
        search_by: 'all',
      })
        .then((data) => {
          if (active) {
            setPatientPickerResult({
              query: patientPickerQuery,
              results: data.results,
              count: data.count,
              error: '',
            });
          }
        })
        .catch((requestError) => {
          if (active) {
            setPatientPickerResult({
              query: patientPickerQuery,
              results: [],
              count: 0,
              error: getApiError(requestError),
            });
          }
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [patientPickerOpen, patientPickerQuery]);

  useEffect(() => {
    if (!patientPickerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPatientPickerOpen(false);
    };
    const onPointerDown = (event) => {
      if (!patientPickerRef.current?.contains(event.target)) setPatientPickerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [patientPickerOpen]);

  const patient = profile.patient;
  const requestMatchesCurrentContext = profile.patientId === patientId
    && profile.hospitalId === selectedHospitalId
    && profile.reloadKey === reloadKey;

  const togglePatientStatus = async () => {
    const nextIsActive = !patient.is_active;
    const confirmation = nextIsActive
      ? `Reactivate ${patient.full_name}?`
      : `Deactivate ${patient.full_name}? They will no longer appear in active patient lists.`;
    if (!window.confirm(confirmation)) return;

    setStatusSaving(true);
    setStatusError('');
    setStatusNotice('');
    try {
      const updatedPatient = await updatePatient(patient.id, { is_active: nextIsActive });
      setProfile((current) => ({ ...current, patient: updatedPatient }));
      setStatusNotice(`Patient ${nextIsActive ? 'reactivated' : 'deactivated'} successfully.`);
    } catch (requestError) {
      setStatusError(getApiError(requestError));
    } finally {
      setStatusSaving(false);
    }
  };

  if (!requestMatchesCurrentContext || profile.loading) {
    return <p className="patient-state-panel" role="status">Loading patient details…</p>;
  }
  if (profile.error) {
    return (
      <div className="patient-state-panel">
        <p className="auth-error" role="alert">{profile.error}</p>
        <button className="admin-action-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        <Link className="patient-back-link" to="/patients">Back to patients</Link>
      </div>
    );
  }
  if (!patient) return <p className="patient-state-panel" role="status">Loading patient details…</p>;

  const age = calculateAge(patient.date_of_birth);
  const ageLabel = age === null ? 'Not provided' : `${age} ${age === 1 ? 'year' : 'years'}`;
  const isPendingSync = patient.offline_status === 'pending';
  const statusLabel = isPendingSync ? 'Pending sync' : patient.is_active ? 'Active' : 'Inactive';
  const latestVisit = historyLoading || history.error ? null : history.results[0] || null;
  const sections = [
    {
      title: 'Personal information',
      items: [
        ['Date of birth', displayDate(patient.date_of_birth)],
        ['Age', ageLabel],
        ['Gender', displayGender(patient.gender)],
        ['Blood group', displayValue(patient.blood_group)],
      ],
    },
    {
      title: 'Contact information',
      items: [
        ['Mobile number', displayValue(patient.mobile)],
        ['Alternate mobile number', displayValue(patient.alternate_mobile)],
        ['Email address', displayValue(patient.email)],
      ],
    },
    {
      title: 'Address information',
      items: [
        ['Address', displayValue(patient.address)],
        ['City', displayValue(patient.city)],
        ['State', displayValue(patient.state)],
        ['PIN code', displayValue(patient.pincode)],
      ],
    },
    {
      title: 'Emergency contact',
      items: [
        ['Contact name', displayValue(patient.emergency_contact_name)],
        ['Contact number', displayValue(patient.emergency_contact_number)],
      ],
    },
    {
      title: 'Registration information',
      items: [
        ['Patient number', patient.patient_number],
        ['Hospital', displayValue(selectedMembership?.hospital_name)],
        ['Status', statusLabel],
        ['Registered on', displayDate(patient.created_at)],
        ['Last updated', displayDate(patient.updated_at)],
      ],
    },
  ];

  const tabs = [
    { id: 'analytics', label: 'Analytics', icon: Activity },
    { id: 'timeline', label: 'Timeline', icon: CalendarDays },
    { id: 'information', label: 'Patient information', icon: UserRound },
    ...(hasDoctorRole ? [{ id: 'prescriptions', label: 'Prescriptions', icon: FileText }] : []),
  ];

  return (
    <div className="patient-page patient-profile-page">
      <header className="patient-profile-header">
        <div className="patient-profile-identity">
          <div className="patient-profile-title-wrap" ref={patientPickerRef}>
            <p className="static-eyebrow">{selectedMembership?.hospital_name}</p>
            <div className="patient-picker-anchor">
              <button
                className="patient-name-picker"
                type="button"
                aria-haspopup="dialog"
                aria-expanded={patientPickerOpen}
                aria-controls="patient-quick-switcher"
                onClick={() => setPatientPickerOpen((open) => !open)}
              >
                <h1>{patient.full_name}</h1>
                <ChevronDown aria-hidden="true" size={17} />
              </button>
              {patientPickerOpen && (
                <section
                  id="patient-quick-switcher"
                  className="patient-quick-switcher"
                  role="dialog"
                  aria-label="Switch patient"
                >
                  <div className="patient-quick-switcher-tabs" role="tablist" aria-label="Patient list">
                    <button
                      id="patient-quick-tab-patients"
                      className={patientPickerTab === 'patients' ? 'is-selected' : ''}
                      type="button"
                      role="tab"
                      aria-selected={patientPickerTab === 'patients'}
                      aria-controls="patient-quick-panel-recent"
                      onClick={() => setPatientPickerTab('patients')}
                    >
                      Patients ({recentPatientsForHospital.length})
                    </button>
                    <button
                      id="patient-quick-tab-search"
                      className={patientPickerTab === 'search' ? 'is-selected' : ''}
                      type="button"
                      role="tab"
                      aria-selected={patientPickerTab === 'search'}
                      aria-controls="patient-quick-panel-recent"
                      onClick={() => setPatientPickerTab('search')}
                    >
                      Search
                    </button>
                  </div>
                  <label className="patient-quick-search">
                    <Search aria-hidden="true" size={16} />
                    <span className="list-control-sr-only">Search patients</span>
                    <input
                      autoFocus
                      value={patientSearch}
                      onChange={(event) => setPatientSearch(event.target.value)}
                      placeholder="Search all patients..."
                    />
                  </label>
                  <div
                    id="patient-quick-panel-recent"
                    className="patient-quick-results"
                    role="tabpanel"
                    aria-labelledby={patientPickerTab === 'patients' ? 'patient-quick-tab-patients' : 'patient-quick-tab-search'}
                    aria-live="polite"
                  >
                    {patientPickerQuery.length >= 2 ? (
                      !patientPickerCurrentResult ? (
                        <p role="status">Searching patients…</p>
                      ) : patientPickerCurrentResult.error ? (
                        <p className="auth-error" role="alert">{patientPickerCurrentResult.error}</p>
                      ) : patientPickerCurrentResult.results.length === 0 ? (
                        <p>No matching active patients found.</p>
                      ) : (
                        <ul>
                          {patientPickerCurrentResult.results.map((resultPatient) => (
                            <li key={resultPatient.id}>
                              <button
                                type="button"
                                className={resultPatient.id === patient.id ? 'is-current' : ''}
                                onClick={() => navigate(`/patients/${resultPatient.id}`)}
                              >
                                <span className="patient-quick-patient-copy">
                                  <strong>{resultPatient.full_name}</strong>
                                  <small>
                                    {resultPatient.patient_number}
                                    {resultPatient.date_of_birth
                                      ? ` · ${calculateAge(resultPatient.date_of_birth) ?? '—'} yrs`
                                      : ''}
                                    {resultPatient.gender ? ` · ${displayGender(resultPatient.gender)}` : ''}
                                  </small>
                                </span>
                                <span className="patient-quick-patient-mobile">{resultPatient.mobile || '—'}</span>
                                {resultPatient.id === patient.id && <Check aria-label="Current patient" size={16} />}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )
                    ) : patientPickerTab === 'search' ? (
                      <p>Type at least 2 characters to search active patients.</p>
                    ) : recentPatientsError ? (
                      <p className="auth-error" role="alert">{recentPatientsError}</p>
                    ) : recentPatients.hospitalId !== selectedHospitalId ? (
                      <p role="status">Loading patients…</p>
                    ) : recentPatientsForHospital.length === 0 ? (
                      <p>No other active patients yet.</p>
                    ) : (
                      <ul>
                        {recentPatientsForHospital.map((resultPatient) => (
                          <li key={resultPatient.id}>
                            <button
                              type="button"
                              className={resultPatient.id === patient.id ? 'is-current' : ''}
                              onClick={() => navigate(`/patients/${resultPatient.id}`)}
                            >
                              <span className="patient-quick-patient-copy">
                                <strong>{resultPatient.full_name}</strong>
                                <small>
                                  {resultPatient.patient_number}
                                  {resultPatient.date_of_birth
                                    ? ` · ${calculateAge(resultPatient.date_of_birth) ?? '—'} yrs`
                                    : ''}
                                  {resultPatient.gender ? ` · ${displayGender(resultPatient.gender)}` : ''}
                                </small>
                              </span>
                              <span className="patient-quick-patient-mobile">{resultPatient.mobile || '—'}</span>
                              {resultPatient.id === patient.id && <Check aria-label="Current patient" size={16} />}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <footer className="patient-quick-switcher-footer">
                    {canWrite && (
                      <Link to="/patients/new">
                        <UserRound aria-hidden="true" size={15} />
                        Add patient
                      </Link>
                    )}
                    <Link to="/patients">
                      <ClipboardList aria-hidden="true" size={15} />
                      All patients
                    </Link>
                  </footer>
                </section>
              )}
            </div>
            <div className="patient-profile-meta">
              <span>{patient.patient_number}</span>
              <span>{displayGender(patient.gender)}</span>
              <span>{ageLabel}</span>
              <span className={`static-status ${isPendingSync ? 'is-pending' : patient.is_active ? 'is-active' : 'is-rejected'}`}>
                {statusLabel}
              </span>
            </div>
          </div>
        </div>
        <div className="patient-detail-actions">
          <Link className="admin-action-button" to="/patients">Back</Link>
          {canWrite && (
            <Link className="admin-action-button" to={`/patients/${patient.id}/edit`}>
              Edit patient
            </Link>
          )}
          {canWrite && (
            <button
              className={`admin-action-button${patient.is_active ? ' is-danger' : ''}`}
              type="button"
              onClick={togglePatientStatus}
              disabled={statusSaving}
            >
              {statusSaving
                ? (patient.is_active ? 'Deactivating…' : 'Reactivating…')
                : (patient.is_active ? 'Deactivate' : 'Reactivate')}
            </button>
          )}
          {canCreateVisit && patient.is_active && !isPendingSync && (
            <Link className="admin-link-button" to={`/visits/new?patient=${patient.id}`}>
              Create visit
            </Link>
          )}
        </div>
      </header>
      {isPendingSync && (
        <p className="offline-sync-warning" role="status">
          This registration is saved only on this device until synchronization succeeds.
        </p>
      )}
      {statusError && <p className="auth-error" role="alert">{statusError}</p>}
      {statusNotice && <p className="auth-success" role="status">{statusNotice}</p>}

      <nav className="patient-profile-tabs" role="tablist" aria-label="Patient record sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={`patient-tab-${id}`}
            className={activeTab === id ? 'is-active' : ''}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`patient-panel-${id}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon aria-hidden="true" size={16} />
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'analytics' && (
        <div id="patient-panel-analytics" className="patient-profile-tab-panel" role="tabpanel" aria-labelledby="patient-tab-analytics">
          <section className="patient-analytics-metrics" aria-label="Patient summary">
            <article className="patient-analytics-metric">
              <span className="patient-analytics-icon"><ClipboardList aria-hidden="true" size={18} /></span>
              <div><span>Total visits</span><strong>{historyLoading || history.error ? '—' : history.count}</strong></div>
            </article>
            <article className="patient-analytics-metric">
              <span className="patient-analytics-icon"><CalendarDays aria-hidden="true" size={18} /></span>
              <div><span>Last visit</span><strong>{latestVisit ? displayDate(latestVisit.visit_datetime) : 'No visits yet'}</strong></div>
            </article>
            <article className="patient-analytics-metric">
              <span className="patient-analytics-icon"><UserRound aria-hidden="true" size={18} /></span>
              <div><span>Patient since</span><strong>{displayDate(patient.created_at)}</strong></div>
            </article>
            <article className="patient-analytics-metric">
              <span className="patient-analytics-icon"><FileText aria-hidden="true" size={18} /></span>
              <div>
                <span>{hasDoctorRole ? 'Prescriptions' : 'Mobile number'}</span>
                <strong>
                  {hasDoctorRole
                    ? (prescriptionLoading ? '—' : prescriptionHistory.count)
                    : displayValue(patient.mobile)}
                </strong>
              </div>
            </article>
          </section>

          <div className="patient-analytics-grid">
            <section className="patient-profile-panel" aria-labelledby="patient-recent-visits-title">
              <div className="patient-profile-panel-heading">
                <div>
                  <h2 id="patient-recent-visits-title">Recent visits</h2>
                  <p>Latest consultations at this hospital</p>
                </div>
                <button className="patient-inline-link" type="button" onClick={() => setActiveTab('timeline')}>
                  View timeline
                </button>
              </div>
              {historyLoading ? (
                <p className="patient-history-empty" role="status">Loading recent visits…</p>
              ) : history.error ? (
                <div className="patient-history-empty">
                  <p className="auth-error" role="alert">{history.error}</p>
                  <button className="admin-action-button" type="button" onClick={() => setHistoryReloadKey((key) => key + 1)}>
                    Try again
                  </button>
                </div>
              ) : history.results.length === 0 ? (
                <div className="patient-history-empty" role="status">
                  <strong>No visits recorded yet.</strong>
                  <p>Visits for this patient will appear here.</p>
                </div>
              ) : (
                <div className="visit-history-list">
                  {history.results.slice(0, 4).map((visit) => (
                    <article className="visit-history-item" key={visit.id}>
                      <div>
                        <strong>{visit.visit_number}</strong>
                        <span>{displayDateTime(visit.visit_datetime)}</span>
                      </div>
                      <span className={`static-status ${visit.status === 'completed' ? 'is-active' : visit.status === 'in_progress' ? 'is-pending' : 'is-info'}`}>
                        {visit.status.replaceAll('_', ' ')}
                      </span>
                      <Link className="patient-row-link" to={`/visits/${visit.id}`}>Open</Link>
                      {hasDoctorRole && visit.diagnosis && <p>{visit.diagnosis}</p>}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="patient-profile-panel" aria-labelledby="patient-health-data-title">
              <div className="patient-profile-panel-heading">
                <div>
                  <h2 id="patient-health-data-title">Health data</h2>
                  <p>Measurements and clinical records</p>
                </div>
              </div>
              <div className="patient-health-empty">
                <Activity aria-hidden="true" size={27} />
                <strong>No health measurements available</strong>
                <span>Vitals and lab measurements are not available in this patient record.</span>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'timeline' && (
        <div id="patient-panel-timeline" className="patient-profile-tab-panel" role="tabpanel" aria-labelledby="patient-tab-timeline">
          <PatientVisitHistory
            history={history}
            historyLoading={historyLoading}
            historyPageNumber={historyPageNumber}
            historyReload={() => setHistoryReloadKey((key) => key + 1)}
            onPageChange={setHistoryPage}
            patientId={patientId}
            canCreateVisit={canCreateVisit}
            patient={patient}
            hasDoctorRole={hasDoctorRole}
          />
        </div>
      )}

      {activeTab === 'information' && (
        <div id="patient-panel-information" className="patient-information-grid" role="tabpanel" aria-labelledby="patient-tab-information">
          {sections.map((section) => (
            <PatientInfoSection key={section.title} {...section} />
          ))}
        </div>
      )}

      {hasDoctorRole && activeTab === 'prescriptions' && (
        <div id="patient-panel-prescriptions" className="patient-profile-tab-panel" role="tabpanel" aria-labelledby="patient-tab-prescriptions">
          <PatientPrescriptionHistory
            history={prescriptionHistory}
            loading={prescriptionLoading}
            pageNumber={prescriptionPageNumber}
            onPageChange={setPrescriptionPage}
            patientId={patientId}
            onRetry={() => setPrescriptionReloadKey((key) => key + 1)}
          />
        </div>
      )}
    </div>
  );
}
