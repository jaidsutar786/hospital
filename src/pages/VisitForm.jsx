import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import { getPatient, getPatients } from '../services/patients';
import { createVisit, getHospitalDoctors } from '../services/visits';

export default function VisitForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const patientIdFromUrl = searchParams.get('patient') || '';
  const { selectedMembership } = useHospital();
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientSearchResult, setPatientSearchResult] = useState({
    query: '',
    results: [],
    error: '',
  });
  const [patientId, setPatientId] = useState(patientIdFromUrl);
  const [doctorId, setDoctorId] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const patientSearchQuery = patientSearch.trim();
  const currentPatientSearch = patientSearchResult.query === patientSearchQuery
    ? patientSearchResult
    : null;

  useEffect(() => {
    let active = true;
    Promise.all([
      getPatients({ active: 'active', page_size: 100 }),
      getHospitalDoctors(),
      patientIdFromUrl ? getPatient(patientIdFromUrl) : Promise.resolve(null),
    ])
      .then(([patientData, doctorData, selectedPatient]) => {
        if (active) {
          const listedPatients = patientData.results;
          setPatients(selectedPatient && !listedPatients.some((item) => item.id === selectedPatient.id)
            ? [selectedPatient, ...listedPatients]
            : listedPatients);
          setDoctors(doctorData);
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
  }, [patientIdFromUrl, selectedMembership?.hospital_id]);

  useEffect(() => {
    if (patientSearchQuery.length < 2) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      getPatients({
        active: 'active',
        page: 1,
        page_size: 10,
        search: patientSearchQuery,
        search_by: 'all',
      })
        .then((data) => {
          if (active) {
            setPatientSearchResult({
              query: patientSearchQuery,
              results: data.results,
              error: '',
            });
          }
        })
        .catch((requestError) => {
          if (active) {
            setPatientSearchResult({
              query: patientSearchQuery,
              results: [],
              error: getApiError(requestError),
            });
          }
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [patientSearchQuery]);

  const choosePatient = (patient) => {
    setPatients((current) => (
      current.some((item) => item.id === patient.id)
        ? current
        : [patient, ...current]
    ));
    setPatientId(patient.id);
    setPatientSearch('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const visit = await createVisit({
        patient_id: patientId,
        assigned_doctor_id: Number(doctorId),
        ...(visitDate ? { visit_datetime: new Date(visitDate).toISOString() } : {}),
      });
      navigate(`/visits/${visit.id}`, { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="patient-state-panel" role="status">Loading visit form…</p>;

  return (
    <div className="patient-page">
      <header className="admin-page-heading patient-page-heading">
        <div>
          <p className="static-eyebrow">{selectedMembership?.hospital_name}</p>
          <h1>Create visit</h1>
          <p>New visits start with In Progress status. The assigned Doctor records clinical details.</p>
        </div>
        <Link className="admin-action-button" to={patientId ? `/patients/${patientId}` : '/visits'}>Cancel</Link>
      </header>
      <form className="admin-panel patient-form" onSubmit={submit}>
        {error && <p className="auth-error patient-form-error" role="alert">{error}</p>}
        <div className="patient-form-grid">
          <div className="visit-patient-picker">
            <label className="admin-field">
              <span>Find patient</span>
              <input
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={patientSearchQuery.length >= 2}
                aria-controls={patientSearchQuery.length >= 2 ? 'visit-patient-search-results' : undefined}
                value={patientSearch}
                onChange={(event) => setPatientSearch(event.target.value)}
                placeholder="Search by name, mobile, or patient number"
              />
            </label>
            {patientSearchQuery.length >= 2 && (
              <div
                id="visit-patient-search-results"
                className="visit-patient-search-results"
                role="listbox"
                aria-label="Matching patients"
                aria-live="polite"
              >
                {!currentPatientSearch ? (
                  <p role="status">Searching active patients…</p>
                ) : currentPatientSearch.error ? (
                  <p className="auth-error" role="alert">{currentPatientSearch.error}</p>
                ) : currentPatientSearch.results.length === 0 ? (
                  <p>No active patients match “{patientSearchQuery}”.</p>
                ) : (
                  <ul>
                    {currentPatientSearch.results.map((patient) => (
                      <li key={patient.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={patient.id === patientId}
                          onClick={() => choosePatient(patient)}
                        >
                          <span className="visit-patient-option-main">
                            <strong>{patient.full_name}</strong>
                            <small>{patient.patient_number}</small>
                          </span>
                          <span className="visit-patient-option-mobile">{patient.mobile || 'No mobile'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <label className="admin-field">
            <span>Patient <b aria-hidden="true">*</b></span>
            <select required value={patientId} onChange={(event) => setPatientId(event.target.value)}>
              <option value="">Select a patient</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.patient_number} · {patient.full_name} · {patient.mobile}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>Assigned Doctor <b aria-hidden="true">*</b></span>
            <select required value={doctorId} onChange={(event) => setDoctorId(event.target.value)}>
              <option value="">Select a Doctor</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>{doctor.full_name}</option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>Visit date and time</span>
            <input
              type="datetime-local"
              value={visitDate}
              onChange={(event) => setVisitDate(event.target.value)}
            />
          </label>
        </div>
        {patients.length === 0 && (
          <p className="visit-form-hint" role="status">
            No active patients match. <Link to="/patients/new">Register a patient</Link> first.
          </p>
        )}
        {doctors.length === 0 && <p className="visit-form-hint" role="status">No active Doctors are available at this hospital.</p>}
        <div className="patient-form-actions">
          <button className="auth-submit" type="submit" disabled={submitting || !patients.length || !doctors.length}>
            {submitting ? 'Creating visit…' : 'Create visit'}
          </button>
        </div>
      </form>
    </div>
  );
}
