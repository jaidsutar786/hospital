import { useCallback, useEffect, useState } from 'react';
import CreateStaffPanel from '../components/staff/CreateStaffPanel';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import {
  getStaffInvitations,
  inviteStaff,
  updateStaffInvitation,
} from '../services/staff';

const emptyForm = {
  full_name: '',
  username: '',
  email: '',
  mobile: '',
  roles: ['doctor'],
};

export default function CreateStaff() {
  const { selectedMembership } = useHospital();
  const [form, setForm] = useState(emptyForm);
  const [invitations, setInvitations] = useState([]);
  const [loadingInvitations, setLoadingInvitations] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadInvitations = useCallback(async () => {
    setLoadingInvitations(true);
    try {
      setInvitations(await getStaffInvitations());
      setError('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoadingInvitations(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getStaffInvitations()
      .then((rows) => {
        if (active) {
          setInvitations(rows);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setLoadingInvitations(false);
      });
    return () => { active = false; };
  }, []);

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const toggleRole = (role) => {
    setForm((current) => ({
      ...current,
      roles: current.roles.includes(role)
        ? current.roles.filter((item) => item !== role)
        : [...current.roles, role],
    }));
  };

  const sendInvitation = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy('invite');
    try {
      await inviteStaff(form);
      setForm(emptyForm);
      setNotice('Invitation sent. The staff member can activate their account using the email link.');
      await loadInvitations();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy('');
    }
  };

  const takeInvitationAction = async (invitation, action) => {
    setError('');
    setNotice('');
    setBusy(invitation.id);
    try {
      await updateStaffInvitation(invitation.id, action);
      setNotice(action === 'resend' ? 'Invitation resent.' : 'Invitation revoked.');
      await loadInvitations();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="static-eyebrow">HOSPITAL ADMINISTRATION · {selectedMembership?.hospital_name}</p>
          <h1>Create user</h1>
          <p>Invite a Doctor or Receptionist to this hospital.</p>
        </div>
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-success" role="status">{notice}</p>}
      <CreateStaffPanel
        form={form}
        busy={busy}
        invitations={invitations}
        loadingInvitations={loadingInvitations}
        onFormChange={updateForm}
        onToggleRole={toggleRole}
        onSubmit={sendInvitation}
        onInvitationAction={takeInvitationAction}
      />
    </div>
  );
}
