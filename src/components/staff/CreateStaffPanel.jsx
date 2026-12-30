const roleLabels = {
  doctor: 'Doctor',
  receptionist: 'Receptionist',
};

export default function CreateStaffPanel({
  form,
  busy,
  invitations,
  loadingInvitations,
  onFormChange,
  onToggleRole,
  onSubmit,
  onInvitationAction,
}) {
  const pendingInvitations = invitations.filter((invitation) => invitation.status === 'pending').length;

  return (
    <section className="admin-panel staff-actions-panel">
      <form className="staff-invite-form" onSubmit={onSubmit}>
        <label className="admin-field">
          <span>Full name</span>
          <input maxLength={200} required value={form.full_name} onChange={(event) => onFormChange('full_name', event.target.value)} />
        </label>
        <label className="admin-field">
          <span>Username</span>
          <input autoComplete="off" maxLength={150} required value={form.username} onChange={(event) => onFormChange('username', event.target.value)} />
        </label>
        <label className="admin-field">
          <span>Email</span>
          <input type="email" required value={form.email} onChange={(event) => onFormChange('email', event.target.value)} />
        </label>
        <label className="admin-field">
          <span>Mobile</span>
          <input type="tel" maxLength={20} required value={form.mobile} onChange={(event) => onFormChange('mobile', event.target.value)} />
        </label>
        <fieldset className="staff-role-options">
          <legend>Hospital role</legend>
          {Object.entries(roleLabels).map(([role, label]) => (
            <label key={role}>
              <input type="checkbox" checked={form.roles.includes(role)} onChange={() => onToggleRole(role)} />
              {label}
            </label>
          ))}
        </fieldset>
        <button className="admin-action-button is-primary" type="submit" disabled={busy === 'invite' || !form.roles.length}>
          {busy === 'invite' ? 'Sending invitation…' : 'Create user & send invite'}
        </button>
        <p className="admin-help-text">Activation link expires after 72 hours. The staff member sets their own password.</p>
      </form>

      <details className="staff-invitation-history">
        <summary>
          <span>
            <strong>Invitation history</strong>
            <small>{loadingInvitations ? 'Loading invitations…' : `${invitations.length} total · ${pendingInvitations} awaiting response`}</small>
          </span>
          <span className="admin-action-button">View history</span>
        </summary>
        {loadingInvitations ? <p role="status">Loading invitations…</p> : invitations.length === 0 ? (
          <p className="admin-empty">No staff invitations yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th className="table-serial-heading">Sr. No.</th><th>Invitee</th><th>Roles</th><th>Status</th><th>Expires</th><th>Actions</th></tr></thead>
              <tbody>
                {invitations.map((invitation, index) => (
                  <tr key={invitation.id}>
                    <td className="table-serial-cell"><span className="table-serial-value">{index + 1}</span></td>
                    <td><strong>{invitation.full_name}</strong><span className="admin-cell-subtitle">{invitation.email}</span></td>
                    <td>{invitation.roles.map((role) => roleLabels[role]).join(', ')}</td>
                    <td>{invitation.status}</td>
                    <td>{new Date(invitation.expires_at).toLocaleString()}</td>
                    <td>
                      {invitation.status !== 'accepted' && (
                        <div className="admin-row-actions">
                          <button className="admin-action-button" disabled={busy === invitation.id} onClick={() => onInvitationAction(invitation, 'resend')}>Resend</button>
                          {invitation.status === 'pending' && <button className="admin-action-button is-danger" disabled={busy === invitation.id} onClick={() => onInvitationAction(invitation, 'revoke')}>Revoke</button>}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </section>
  );
}
