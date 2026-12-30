import { useCallback, useEffect, useState } from 'react';
import { getApiError } from '../services/auth';
import { getPlatformHospitals, updateHospitalStatus } from '../services/platform';

const statusOptions = ['all', 'pending', 'approved', 'rejected', 'suspended'];

export default function PlatformHospitals() {
  const [hospitals, setHospitals] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [busyHospital, setBusyHospital] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchHospitals = useCallback(() => getPlatformHospitals(filter), [filter]);

  const loadHospitals = async () => {
    setLoading(true);
    setError('');
    try {
      setHospitals(await fetchHospitals());
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchHospitals()
      .then((rows) => { if (active) setHospitals(rows); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchHospitals]);

  const takeAction = async (hospital, action) => {
    const prompts = {
      approve: `Approve ${hospital.name}? Its owner will receive hospital admin access.`,
      reject: `Reject ${hospital.name}'s registration?`,
      suspend: `Suspend ${hospital.name}?`,
      activate: `Reactivate ${hospital.name}?`,
    };
    if (!window.confirm(prompts[action])) return;

    setBusyHospital(hospital.id);
    setError('');
    setNotice('');
    try {
      await updateHospitalStatus(hospital.id, action);
      setNotice(`Hospital ${action}d successfully.`);
      await loadHospitals();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusyHospital('');
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="static-eyebrow">PLATFORM ADMINISTRATION</p>
          <h1>Hospital applications</h1>
          <p>Review registration details, approve hospitals, or suspend access.</p>
        </div>
        <label className="admin-filter">
          <span>Status</span>
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            {statusOptions.map((option) => <option value={option} key={option}>{option[0].toUpperCase() + option.slice(1)}</option>)}
          </select>
        </label>
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-success" role="status">{notice}</p>}
      {loading ? <p role="status">Loading hospitals…</p> : hospitals.length === 0 ? (
        <p className="admin-empty">No hospitals match this status.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th className="table-serial-heading">Sr. No.</th><th>Hospital</th><th>Owner</th><th>Location</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {hospitals.map((hospital, index) => (
                <tr key={hospital.id}>
                  <td className="table-serial-cell"><span className="table-serial-value">{index + 1}</span></td>
                  <td>
                    <strong>{hospital.name}</strong>
                    <span className="admin-cell-subtitle">{hospital.hospital_code} · {hospital.registration_number || 'No registration number'}</span>
                    <span className="admin-cell-subtitle">{hospital.phone} · {hospital.email}</span>
                  </td>
                  <td>{hospital.owner_name}<span className="admin-cell-subtitle">{hospital.owner_email}</span></td>
                  <td>{hospital.village}, {hospital.district}<span className="admin-cell-subtitle">{hospital.state} · {hospital.pincode}</span></td>
                  <td><span className={`static-status ${hospital.status === 'approved' ? 'is-active' : ['rejected', 'suspended'].includes(hospital.status) ? 'is-rejected' : 'is-pending'}`}>{hospital.status}</span></td>
                  <td>
                    <div className="admin-row-actions">
                      {hospital.status === 'pending' && <>
                        <button className="admin-action-button is-primary" disabled={busyHospital === hospital.id} onClick={() => takeAction(hospital, 'approve')}>Approve</button>
                        <button className="admin-action-button is-danger" disabled={busyHospital === hospital.id} onClick={() => takeAction(hospital, 'reject')}>Reject</button>
                      </>}
                      {hospital.status === 'approved' && <button className="admin-action-button is-danger" disabled={busyHospital === hospital.id} onClick={() => takeAction(hospital, 'suspend')}>Suspend</button>}
                      {hospital.status === 'suspended' && <button className="admin-action-button is-primary" disabled={busyHospital === hospital.id} onClick={() => takeAction(hospital, 'activate')}>Activate</button>}
                      {hospital.review_note && <span className="admin-cell-subtitle">{hospital.review_note}</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
