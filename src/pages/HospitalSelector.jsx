import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Check } from 'lucide-react';
import { getApiError } from '../services/auth';
import { useHospital } from '../context/useHospital';

export default function HospitalSelector() {
  const { activeMemberships, loading, loadError, selectHospital } = useHospital();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const chooseHospital = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await selectHospital(selectedId);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-page">
      {loading ? <p role="status">Loading your hospital memberships…</p> : null}
      {(loadError || error) && <p className="auth-error" role="alert">{error || loadError}</p>}
      {!loading && !loadError && activeMemberships.length === 0 && (
        <section className="admin-panel">
          <h2>No active hospital access yet</h2>
          <p className="admin-help-text">
            A hospital owner can register a hospital, or a platform administrator can invite you.
            Pending hospital applications do not grant staff access.
          </p>
        </section>
      )}
      {!loading && activeMemberships.length > 0 && (
        <form className="admin-panel hospital-selector-form" onSubmit={chooseHospital}>
          <div className="hospital-selector-list">
            {activeMemberships.map((membership) => {
              const isSelected = selectedId === membership.hospital_id;
              return (
                <label className={`hospital-selector-option${isSelected ? ' is-selected' : ''}`} key={membership.hospital_id}>
                  <input
                    type="radio"
                    name="hospital"
                    value={membership.hospital_id}
                    checked={isSelected}
                    onChange={() => setSelectedId(membership.hospital_id)}
                    required
                  />
                  <span className="hospital-selector-option-icon" aria-hidden="true">
                    <Building2 size={20} />
                  </span>
                  <span className="hospital-selector-option-details">
                    <strong>{membership.hospital_name}</strong>
                    <small>{membership.hospital_code}</small>
                    <span className="hospital-selector-roles">
                      {membership.roles.map((role) => (
                        <span className="hospital-selector-role" key={role}>
                          {role.replaceAll('_', ' ')}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="hospital-selector-check" aria-hidden="true">
                    {isSelected && <Check size={15} strokeWidth={2.5} />}
                  </span>
                </label>
              );
            })}
          </div>
          <div className="hospital-selector-footer">
            <p>Select a hospital to continue to its workspace.</p>
            <button className="admin-action-button is-primary" type="submit" disabled={!selectedId || busy}>
              {busy ? 'Opening workspace…' : <>Continue <ArrowRight size={15} aria-hidden="true" /></>}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
