import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useHospital } from '../context/useHospital';
import PrescriptionPanel from '../components/PrescriptionPanel';
import { getApiError } from '../services/auth';
import { getHospitalDoctors, getVisit, updateVisit } from '../services/visits';

function dateLabel(value) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function localDateTime(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function VisitDetails() {
  const { visitId } = useParams();
  const { selectedMembership } = useHospital();
  const roles = selectedMembership?.roles || [];
  const canWriteOperational = roles.includes('hospital_admin') || roles.includes('receptionist');
  const hasDoctorRole = roles.includes('doctor');
  const hasReceptionistRole = roles.includes('receptionist');
  const [doctors, setDoctors] = useState([]);
  const [assignedDoctorId, setAssignedDoctorId] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visit, setVisit] = useState(null);
  const [values, setValues] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const requestKey = `${visitId}:${selectedMembership?.hospital_id}:${reloadKey}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    const refreshSyncedRecords = () => setReloadKey((key) => key + 1);
    window.addEventListener('medirecord-data-synced', refreshSyncedRecords);
    return () => window.removeEventListener('medirecord-data-synced', refreshSyncedRecords);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getVisit(visitId),
      canWriteOperational ? getHospitalDoctors() : Promise.resolve([]),
    ])
      .then(([data, doctorList]) => {
        if (active) {
          setVisit(data);
          setDoctors(doctorList);
          setAssignedDoctorId(String(data.assigned_doctor));
          setVisitDate(localDateTime(data.visit_datetime));
          setValues({
            chief_complaint: data.chief_complaint || '',
            symptoms: data.symptoms || '',
            diagnosis: data.diagnosis || '',
            consultation_notes: data.consultation_notes || '',
          });
          setError('');
          setLoadError('');
          setLoadedKey(requestKey);
        }
      })
      .catch((requestError) => {
        if (active) {
          setLoadError(getApiError(requestError));
          setLoadedKey(requestKey);
        }
      });
    return () => { active = false; };
  }, [canWriteOperational, visitId, reloadKey, requestKey, selectedMembership?.hospital_id]);
  const currentLoadError = loadedKey === requestKey ? loadError : '';

  const save = async (payload) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateVisit(visit.id, payload);
      setVisit(updated);
      setValues({
        chief_complaint: updated.chief_complaint || '',
        symptoms: updated.symptoms || '',
        diagnosis: updated.diagnosis || '',
        consultation_notes: updated.consultation_notes || '',
      });
      setNotice('Visit updated successfully.');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="patient-state-panel" role="status">Loading visit…</p>;
  if (currentLoadError) {
    return (
      <div className="patient-state-panel">
        <p className="auth-error" role="alert">{currentLoadError}</p>
        <button className="admin-action-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>
          Try again
        </button>
        <Link className="patient-back-link" to="/visits">Back to visits</Link>
      </div>
    );
  }
  if (!visit || !values) return null;

  const isActive = visit.status === 'in_progress' || visit.status === 'scheduled';
  const canWriteClinical = hasDoctorRole
    && !canWriteOperational
    && visit.can_edit_clinical;
  const canManagePrescription = hasReceptionistRole
    || (hasDoctorRole && visit.can_edit_clinical);
  const canCompleteVisit = visit.status === 'in_progress'
    && (hasReceptionistRole || canWriteClinical);
  const fields = [
    ['chief_complaint', 'Chief complaint'],
    ['symptoms', 'Symptoms'],
    ['diagnosis', 'Diagnosis'],
    ['consultation_notes', 'Consultation notes'],
  ];

  const completeWithoutPrescription = async () => {
    const updated = await updateVisit(visit.id, {
      ...(canWriteClinical ? values : {}),
      status: 'completed',
    });
    setVisit(updated);
    setValues({
      chief_complaint: updated.chief_complaint || '',
      symptoms: updated.symptoms || '',
      diagnosis: updated.diagnosis || '',
      consultation_notes: updated.consultation_notes || '',
    });
  };

  const syncCompletedVisit = (clinicalDetails) => {
    setVisit((current) => ({ ...current, status: 'completed' }));
    if (clinicalDetails) setValues(clinicalDetails);
  };

  return (
    <div className="patient-page">
      <header className="admin-page-heading patient-page-heading">
        <div>
          <p className="static-eyebrow">{selectedMembership?.hospital_name}</p>
          <h1>Visit {visit.visit_number}</h1>
          <p>{visit.patient_name} · {visit.patient_number} · {dateLabel(visit.visit_datetime)}</p>
          <span className="static-status visit-status-label">{visit.status.replaceAll('_', ' ')}</span>
        </div>
        <div className="patient-detail-actions">
          <Link className="admin-action-button" to={`/patients/${visit.patient}`}>Patient profile</Link>
          <Link className="admin-action-button" to="/visits">Back to visits</Link>
        </div>
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-success" role="status">{notice}</p>}

      {canWriteClinical && (
        <details className="admin-panel patient-form visit-clinical-details">
          <summary>Clinical details (optional)</summary>
          <div className="visit-clinical-fields">
            {fields.map(([field, label]) => (
              <label className="admin-field" key={field}>
                <span>{label}</span>
                <textarea
                  rows={field === 'consultation_notes' ? 5 : 3}
                  value={values[field]}
                  onChange={(event) => setValues((current) => ({
                    ...current,
                    [field]: event.target.value,
                  }))}
                  disabled={!isActive}
                />
              </label>
            ))}
          </div>
        </details>
      )}

      {!canWriteClinical && visit.can_view_clinical && (
        <section className="hospital-dashboard-panel patient-detail-panel">
          <h2 className="visit-panel-title">Clinical details (read-only)</h2>
          <dl className="visit-clinical-summary">
            {fields.filter(([field]) => visit[field]?.trim()).map(([field, label]) => (
              <div key={field}>
                <dt>{label}</dt>
                <dd>{visit[field]}</dd>
              </div>
            ))}
          </dl>
          {!fields.some(([field]) => visit[field]?.trim()) && (
            <p className="visit-form-hint">No clinical details were recorded for this visit.</p>
          )}
        </section>
      )}

      {!canWriteClinical && !visit.can_view_clinical && (
        <section className="hospital-dashboard-panel patient-detail-panel">
          <h2 className="visit-panel-title">Visit information</h2>
          <dl className="hospital-overview-details patient-detail-grid">
            <div className="hospital-overview-item"><dt>Patient</dt><dd>{visit.patient_name}</dd></div>
            <div className="hospital-overview-item"><dt>Assigned Doctor</dt><dd>{visit.doctor_name}</dd></div>
            <div className="hospital-overview-item"><dt>Date and time</dt><dd>{dateLabel(visit.visit_datetime)}</dd></div>
          </dl>
          <p className="visit-form-hint">Clinical details are available to Doctors in this hospital.</p>
        </section>
      )}

      {canWriteOperational && (
        <details className="admin-panel patient-form visit-administration-details">
          <summary>Visit administration</summary>
          <div className="patient-form-grid">
            <label className="admin-field">
              <span>Assigned Doctor</span>
              <select value={assignedDoctorId} onChange={(event) => setAssignedDoctorId(event.target.value)}>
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
          <div className="patient-form-actions visit-actions">
            <button
              className="admin-action-button"
              type="button"
              disabled={saving || !isActive}
              onClick={() => save({
                ...(Number(assignedDoctorId) !== visit.assigned_doctor
                  ? { assigned_doctor_id: Number(assignedDoctorId) }
                  : {}),
                visit_datetime: new Date(visitDate).toISOString(),
              })}
            >
              Save visit information
            </button>
            {isActive && (
            <button
              className="admin-action-button is-danger"
              type="button"
              disabled={saving}
              onClick={() => save({ status: 'cancelled' })}
            >
              Cancel visit
            </button>
            )}
          </div>
        </details>
      )}

      {canManagePrescription && (
        <PrescriptionPanel
          visit={visit}
          canAccess
          canCompleteVisit={canCompleteVisit}
          clinicalDetails={canWriteClinical && isActive ? values : undefined}
          onCompleteWithoutPrescription={completeWithoutPrescription}
          onVisitCompleted={syncCompletedVisit}
        />
      )}
    </div>
  );
}
