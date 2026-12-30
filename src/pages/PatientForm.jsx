import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useHospital } from '../context/useHospital';
import PatientFields from '../components/patients/PatientFields';
import { emptyPatientValues } from '../components/patients/patientFormValues';
import { getApiError } from '../services/auth';
import { createPatient, getPatient, updatePatient } from '../services/patients';

function formValues(patient) {
  return Object.fromEntries(Object.keys(emptyPatientValues).map((field) => [
    field,
    patient[field] ?? '',
  ]));
}

export default function PatientForm() {
  const { patientId } = useParams();
  const isEditing = Boolean(patientId);
  const navigate = useNavigate();
  const { selectedMembership } = useHospital();
  const [values, setValues] = useState(emptyPatientValues);
  const [patientNumber, setPatientNumber] = useState('');
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  useEffect(() => {
    if (!isEditing) return undefined;
    let active = true;
    getPatient(patientId)
      .then((patient) => {
        if (active) {
          setValues(formValues(patient));
          setPatientNumber(patient.patient_number);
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
  }, [isEditing, patientId, reloadKey]);

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const payload = {
      ...values,
      date_of_birth: values.date_of_birth || null,
      email: values.email.trim(),
    };
    try {
      const patient = isEditing
        ? await updatePatient(patientId, payload)
        : await createPatient(payload);
      navigate(`/patients/${patient.id}`, { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="patient-state-panel" role="status">Loading patient…</p>;
  if (isEditing && error && !patientNumber) {
    return (
      <div className="patient-state-panel">
        <p className="auth-error" role="alert">{error}</p>
        <button className="admin-action-button" type="button" onClick={() => { setLoading(true); setReloadKey((key) => key + 1); }}>
          Try again
        </button>
        <Link className="patient-back-link" to="/patients">Back to patients</Link>
      </div>
    );
  }

  return (
    <div className="patient-page">
      <header className="admin-page-heading patient-page-heading">
        <div>
          <p className="static-eyebrow">{selectedMembership?.hospital_name}</p>
          <h1>{isEditing ? 'Edit patient' : 'Register patient'}</h1>
          <p>{isEditing ? `Patient number: ${patientNumber}` : 'Patient number is assigned automatically after registration.'}</p>
        </div>
        <Link className="admin-action-button" to={isEditing ? `/patients/${patientId}` : '/patients'}>
          Cancel
        </Link>
      </header>

      <form className="admin-panel patient-form" onSubmit={submit}>
        <PatientFields values={values} onChange={update} today={today} />
        {error && <p className="auth-error patient-form-error" role="alert">{error}</p>}
        <div className="admin-form-actions patient-form-actions">
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Register patient'}
          </button>
        </div>
      </form>
    </div>
  );
}
