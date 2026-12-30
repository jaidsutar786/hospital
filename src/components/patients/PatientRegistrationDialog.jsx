import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, UserPlus, X } from 'lucide-react';
import PatientFields from './PatientFields';
import { emptyPatientValues } from './patientFormValues';
import { getApiError } from '../../services/auth';
import { createPatient, getPatients } from '../../services/patients';

function todayInIndia() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function formatAge(dateOfBirth) {
  if (!dateOfBirth) return '';
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  if (!year || !month || !day) return '';
  const now = new Date();
  let age = now.getFullYear() - year;
  if (
    now.getMonth() + 1 < month
    || (now.getMonth() + 1 === month && now.getDate() < day)
  ) age -= 1;
  return age >= 0 ? `${age} years` : '';
}

function formatGender(value) {
  return value ? value.replaceAll('_', ' ') : '';
}

export default function PatientRegistrationDialog() {
  const navigate = useNavigate();
  const closeButtonRef = useRef(null);
  const [tab, setTab] = useState('new');
  const [values, setValues] = useState(emptyPatientValues);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [searchState, setSearchState] = useState({
    query: '',
    results: [],
    error: '',
  });

  const close = () => navigate('/patients', { replace: true });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const query = search.trim();
  useEffect(() => {
    if (tab !== 'existing' || query.length < 2) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      getPatients({
        page: 1,
        page_size: 10,
        active: 'active',
        search: query,
        search_by: 'all',
      })
        .then((data) => {
          if (active) {
            setSearchState({ query, results: data.results, error: '' });
          }
        })
        .catch((requestError) => {
          if (active) {
            setSearchState({
              query,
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
  }, [query, tab]);

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const patient = await createPatient({
        ...values,
        date_of_birth: values.date_of_birth || null,
        email: values.email.trim(),
      });
      navigate(`/patients/${patient.id}`, { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const currentSearch = searchState.query === query ? searchState : null;

  return (
    <div
      className="patient-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) close();
      }}
    >
      <section
        className="patient-registration-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-dialog-title"
        aria-describedby="patient-dialog-description"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !submitting) {
            close();
            return;
          }
          if (event.key !== 'Tab') return;

          const focusable = event.currentTarget.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
          );
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <header className="patient-dialog-header">
          <div className="patient-dialog-title">
            <span className="patient-dialog-icon" aria-hidden="true">
              <UserPlus size={18} />
            </span>
            <div>
              <h2 id="patient-dialog-title">Add patient</h2>
              <p id="patient-dialog-description">Register a new patient or find one already registered.</p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            className="patient-dialog-close"
            type="button"
            aria-label="Close add patient dialog"
            onClick={close}
            disabled={submitting}
          >
            <X aria-hidden="true" size={19} />
          </button>
        </header>

        <div className="patient-dialog-tabs" role="tablist" aria-label="Patient option">
          <button
            id="new-patient-tab"
            className={tab === 'new' ? 'is-selected' : ''}
            type="button"
            role="tab"
            aria-selected={tab === 'new'}
            aria-controls="new-patient-panel"
            onClick={() => { setTab('new'); setError(''); }}
          >
            New patient
          </button>
          <button
            id="existing-patient-tab"
            className={tab === 'existing' ? 'is-selected' : ''}
            type="button"
            role="tab"
            aria-selected={tab === 'existing'}
            aria-controls="existing-patient-panel"
            onClick={() => { setTab('existing'); setError(''); }}
          >
            Existing patient
          </button>
        </div>

        {tab === 'new' ? (
          <form
            id="new-patient-panel"
            className="patient-dialog-panel"
            role="tabpanel"
            aria-labelledby="new-patient-tab"
            onSubmit={submit}
          >
            <div className="patient-dialog-fields">
              <PatientFields values={values} onChange={update} today={todayInIndia()} />
            </div>
            {error && <p className="auth-error patient-form-error" role="alert">{error}</p>}
            <footer className="patient-dialog-actions">
              <button
                className="admin-action-button"
                type="button"
                onClick={close}
                disabled={submitting}
              >
                Cancel
              </button>
              <button className="admin-action-button is-primary" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save patient'}
              </button>
            </footer>
          </form>
        ) : (
          <div
            id="existing-patient-panel"
            className="patient-dialog-panel existing-patient-panel"
            role="tabpanel"
            aria-labelledby="existing-patient-tab"
          >
            <label className="existing-patient-search">
              <Search aria-hidden="true" size={17} />
              <span className="list-control-sr-only">Search existing patients</span>
              <input
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, mobile, or patient number..."
              />
            </label>
            <div className="existing-patient-results" aria-live="polite">
              {query.length < 2 ? (
                <p>Type at least 2 characters to search this hospital’s active patients.</p>
              ) : !currentSearch ? (
                <p role="status">Searching patients…</p>
              ) : currentSearch.error ? (
                <p className="auth-error" role="alert">{currentSearch.error}</p>
              ) : currentSearch.results.length === 0 ? (
                <p>No matching active patients found.</p>
              ) : (
                <ul>
                  {currentSearch.results.map((patient) => (
                    <li key={patient.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${patient.id}`)}
                      >
                        <span className="existing-patient-main">
                          <strong>{patient.full_name}</strong>
                          <small>{patient.patient_number}</small>
                        </span>
                        <span className="existing-patient-meta">
                          {patient.mobile || 'No mobile'}
                          {patient.date_of_birth && ` · ${formatAge(patient.date_of_birth)}`}
                          {patient.gender && ` · ${formatGender(patient.gender)}`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
