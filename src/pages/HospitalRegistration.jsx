import { useEffect, useState } from 'react';
import { getApiError } from '../services/auth';
import { getHospitalLogoProfile, uploadHospitalLogo } from '../services/hospital';
import { getHospitalApplications, submitHospitalApplication } from '../services/platform';
import { useHospital } from '../context/useHospital';

const initialForm = {
  name: '',
  registration_number: '',
  phone: '',
  email: '',
  address: '',
  village: '',
  district: '',
  state: '',
  pincode: '',
};

function statusClass(status) {
  if (status === 'approved') return 'is-active';
  if (status === 'rejected' || status === 'suspended') return 'is-rejected';
  return 'is-pending';
}

export default function HospitalRegistration() {
  const { selectedMembership } = useHospital();
  const [values, setValues] = useState(initialForm);
  const [applications, setApplications] = useState([]);
  const [logoProfile, setLogoProfile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [logoErrorState, setLogoErrorState] = useState({ hospitalId: '', message: '' });
  const [logoNoticeState, setLogoNoticeState] = useState({ hospitalId: '', message: '' });
  const [logoSaving, setLogoSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const selectedHospitalId = selectedMembership?.hospital_id;
  const canManageHospitalLogo = selectedMembership?.roles?.includes('hospital_admin');
  const logoError = logoErrorState.hospitalId === selectedHospitalId ? logoErrorState.message : '';
  const logoNotice = logoNoticeState.hospitalId === selectedHospitalId ? logoNoticeState.message : '';

  useEffect(() => {
    let active = true;
    getHospitalApplications()
      .then((data) => { if (active) setApplications(data); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedHospitalId || !canManageHospitalLogo) return () => { active = false; };
    getHospitalLogoProfile()
      .then((profile) => { if (active) setLogoProfile(profile); })
      .catch((requestError) => {
        if (active) {
          setLogoErrorState({
            hospitalId: selectedHospitalId,
            message: getApiError(requestError),
          });
        }
      });
    return () => { active = false; };
  }, [canManageHospitalLogo, selectedHospitalId]);

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const application = await submitHospitalApplication(values);
      setApplications((current) => [application, ...current]);
      setValues(initialForm);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoSubmit = async (event) => {
    event.preventDefault();
    if (!logoFile || logoSaving) return;
    const formElement = event.currentTarget;
    setLogoErrorState({ hospitalId: selectedHospitalId, message: '' });
    setLogoNoticeState({ hospitalId: selectedHospitalId, message: '' });
    setLogoSaving(true);
    try {
      const profile = await uploadHospitalLogo(logoFile);
      setLogoProfile(profile);
      setLogoFile(null);
      setLogoNoticeState({
        hospitalId: selectedHospitalId,
        message: 'Hospital logo saved. It will appear on prescription printouts for this hospital.',
      });
      formElement.reset();
    } catch (requestError) {
      setLogoErrorState({
        hospitalId: selectedHospitalId,
        message: getApiError(requestError),
      });
    } finally {
      setLogoSaving(false);
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="static-eyebrow">HOSPITAL ONBOARDING</p>
          <h1>Register a hospital</h1>
          <p>Your application is reviewed by the MediRecord platform administrator.</p>
        </div>
      </header>

      {canManageHospitalLogo && (
        <section className="admin-panel hospital-branding-panel">
          <div className="hospital-branding-heading">
            <div>
              <h2>Prescription header logo</h2>
              <p>Set the logo printed on prescriptions for {selectedMembership.hospital_name}.</p>
            </div>
            {logoProfile?.id === selectedHospitalId && logoProfile.logo_url && (
              <img className="hospital-branding-preview" src={logoProfile.logo_url} alt={`${selectedMembership.hospital_name} logo`} />
            )}
          </div>
          {logoError && <p className="auth-error" role="alert">{logoError}</p>}
          {logoNotice && <p className="auth-success" role="status">{logoNotice}</p>}
          <form className="hospital-logo-form" onSubmit={handleLogoSubmit}>
            <label className="admin-field">
              <span>Logo image <small>(PNG, JPEG, or WebP; maximum 2 MB)</small></span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setLogoFile(event.target.files?.[0] || null)}
              />
            </label>
            <button className="admin-action-button is-primary" type="submit" disabled={!logoFile || logoSaving}>
              {logoSaving ? 'Saving logo…' : 'Save logo'}
            </button>
          </form>
        </section>
      )}

      <section className="admin-panel">
        <form className="admin-form-grid" onSubmit={handleSubmit}>
          <label className="admin-field">
            <span>Hospital name</span>
            <input value={values.name} onChange={update('name')} maxLength={200} required />
          </label>
          <label className="admin-field">
            <span>Registration number <small>(optional)</small></span>
            <input value={values.registration_number} onChange={update('registration_number')} maxLength={100} />
          </label>
          <label className="admin-field">
            <span>Hospital phone</span>
            <input type="tel" value={values.phone} onChange={update('phone')} maxLength={20} required />
          </label>
          <label className="admin-field">
            <span>Hospital email</span>
            <input type="email" value={values.email} onChange={update('email')} maxLength={254} required />
          </label>
          <label className="admin-field admin-field-wide">
            <span>Address</span>
            <textarea value={values.address} onChange={update('address')} rows={3} required />
          </label>
          <label className="admin-field">
            <span>Village / town</span>
            <input value={values.village} onChange={update('village')} maxLength={150} required />
          </label>
          <label className="admin-field">
            <span>District</span>
            <input value={values.district} onChange={update('district')} maxLength={150} required />
          </label>
          <label className="admin-field">
            <span>State</span>
            <input value={values.state} onChange={update('state')} maxLength={100} required />
          </label>
          <label className="admin-field">
            <span>Pincode</span>
            <input inputMode="numeric" value={values.pincode} onChange={update('pincode')} maxLength={10} required />
          </label>
          {error && <p className="auth-error admin-field-wide" role="alert">{error}</p>}
          <div className="admin-form-actions admin-field-wide">
            <button className="auth-submit" type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit for review'}
            </button>
          </div>
        </form>
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <p className="static-eyebrow">YOUR APPLICATIONS</p>
            <h2>Application status</h2>
          </div>
        </div>
        {loading ? <p role="status">Loading applications…</p> : applications.length === 0 ? (
          <p className="admin-empty">No hospital applications submitted yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th className="table-serial-heading">Sr. No.</th><th>Hospital</th><th>Code</th><th>Submitted</th><th>Status</th><th>Review note</th></tr></thead>
              <tbody>
                {applications.map((application, index) => (
                  <tr key={application.id}>
                    <td className="table-serial-cell"><span className="table-serial-value">{index + 1}</span></td>
                    <td>{application.name}</td>
                    <td>{application.hospital_code}</td>
                    <td>{new Date(application.created_at).toLocaleDateString()}</td>
                    <td><span className={`static-status ${statusClass(application.status)}`}>{application.status.replace('_', ' ')}</span></td>
                    <td>{application.review_note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
