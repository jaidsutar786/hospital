import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  UsersRound,
  X,
} from 'lucide-react';

const roleLabels = {
  hospital_admin: 'Hospital Admin',
  doctor: 'Doctor',
  receptionist: 'Receptionist',
};

function hasDraftChanges(member, draft) {
  const memberRoles = member.roles.filter((role) => role !== 'hospital_admin').sort();
  const draftRoles = [...(draft.roles || [])].sort();
  const accessChanged = (
    (member.status === 'active' || member.status === 'suspended')
    && draft.status !== member.status
  );
  return (
    draft.full_name !== member.full_name
    || draft.mobile !== member.mobile
    || draftRoles.join('|') !== memberRoles.join('|')
    || accessChanged
  );
}

export default function StaffManagement({
  staff,
  drafts,
  page,
  pageSize,
  pageInfo,
  loading,
  busy,
  search,
  searchDraft,
  roleFilter,
  statusFilter,
  onSearchDraftChange,
  onSearchSubmit,
  onClearFilters,
  onRoleFilterChange,
  onStatusFilterChange,
  onDraftChange,
  onRoleToggle,
  onSave,
  onCancelEdit,
  onPageChange,
  onPageSizeChange,
}) {
  const [editingMemberId, setEditingMemberId] = useState(null);
  const totalPages = Math.max(1, Math.ceil(pageInfo.count / pageInfo.page_size));
  const hasFilters = Boolean(search || roleFilter || statusFilter);
  const assignableRoles = Object.entries(roleLabels).filter(([role]) => role !== 'hospital_admin');
  const editingMember = staff.find((member) => member.id === editingMemberId);
  const firstResult = pageInfo.count === 0 ? 0 : (page - 1) * pageInfo.page_size + 1;
  const lastResult = Math.min(page * pageInfo.page_size, pageInfo.count);

  const exportCurrentPage = () => {
    const columns = ['Name', 'Email', 'Username', 'Mobile', 'Roles', 'Access status', 'Invitation status', 'Added'];
    const protectCell = (value) => {
      const text = String(value ?? '');
      const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replaceAll('"', '""')}"`;
    };
    const rows = staff.map((member) => [
      member.full_name || member.username,
      member.email,
      member.username,
      member.mobile,
      member.roles.map((role) => roleLabels[role] || role).join(', '),
      member.status.replaceAll('_', ' '),
      member.invitation_status || '',
      new Date(member.created_at).toLocaleDateString(),
    ]);
    const csv = [columns, ...rows].map((row) => row.map(protectCell).join(',')).join('\r\n');
    const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'hospital-staff-current-page.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const saveEditedMember = async (member) => {
    const saved = await onSave(member);
    if (saved) setEditingMemberId(null);
  };

  const cancelEditing = (member) => {
    onCancelEdit(member);
    setEditingMemberId(null);
  };

  return (
    <section className="admin-section staff-management-content">
      <header className="staff-management-header">
        <div className="staff-management-title">
          <span className="staff-management-icon" aria-hidden="true">
            <UsersRound size={20} />
          </span>
          <div>
            <h1>Staff management</h1>
            <p>Manage hospital staff, roles, and access.</p>
          </div>
        </div>
        <div className="staff-management-header-actions">
          <button
            className="admin-action-button staff-export-button"
            type="button"
            onClick={exportCurrentPage}
            disabled={!staff.length}
            title="Export the staff on this page as CSV"
          >
            <Download aria-hidden="true" size={15} />
            Export current page
          </button>
          <Link className="admin-link-button staff-add-button" to="/staff/create">
            <Plus aria-hidden="true" size={16} />
            Add staff
          </Link>
        </div>
      </header>

      <form className="staff-filter-toolbar" onSubmit={onSearchSubmit}>
        <label className="staff-filter-field staff-search-field">
          <span>Search staff</span>
          <span className="staff-filter-control staff-search-control">
            <Search aria-hidden="true" size={15} />
            <input
              placeholder="Name, username, email, or mobile"
              value={searchDraft}
              onChange={(event) => onSearchDraftChange(event.target.value)}
            />
          </span>
        </label>
        <label className="staff-filter-field">
          <span>Role</span>
          <select value={roleFilter} onChange={(event) => onRoleFilterChange(event.target.value)}>
            <option value="">All roles</option>
            {Object.entries(roleLabels).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="staff-filter-field">
          <span>Status</span>
          <select value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value)}>
            <option value="">All statuses</option>
            {['pending_review', 'invited', 'active', 'suspended', 'declined'].map((value) => (
              <option value={value} key={value}>{value.replaceAll('_', ' ')}</option>
            ))}
          </select>
        </label>
        <div className="staff-filter-actions">
          <button className="admin-action-button is-primary" type="submit">
            <Search aria-hidden="true" size={14} />
            Search
          </button>
          <button
            className="admin-action-button"
            type="button"
            onClick={onClearFilters}
            disabled={!hasFilters && !searchDraft}
          >
            <RotateCcw aria-hidden="true" size={14} />
            Reset
          </button>
        </div>
      </form>

      <div className="staff-table-panel">
        <div className="staff-table-toolbar">
          <strong>
            {hasFilters ? 'Matching staff' : 'Total staff'}
            <span>{pageInfo.count}</span>
          </strong>
          <span>
            {pageInfo.count === 0
              ? 'No staff members'
              : `Showing ${firstResult}–${lastResult} of ${pageInfo.count}`}
          </span>
        </div>
        {loading ? <p className="admin-empty" role="status">Loading hospital staff…</p> : staff.length === 0 ? (
          <div className="admin-empty staff-empty-state">
            <strong>No staff members found</strong>
            <span>{hasFilters ? 'Try another search or reset the filters.' : 'Add staff to this hospital to get started.'}</span>
          </div>
        ) : (
          <div className="admin-table-wrap staff-table-wrap">
            <table className="admin-table staff-management-table">
              <thead>
                <tr>
                  <th className="table-serial-heading" scope="col">Sr. No.</th>
                  <th scope="col">Staff member</th>
                  <th scope="col">Mobile</th>
                  <th scope="col">Role</th>
                  <th scope="col">Access</th>
                  <th scope="col">Added</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((member, index) => {
                  const invitationStatusClass = member.invitation_status === 'accepted'
                    ? 'is-accepted'
                    : ['declined', 'failed'].includes(member.invitation_status)
                      ? 'is-rejected'
                      : 'is-pending';
                  return (
                    <tr key={member.id}>
                      <td className="table-serial-cell"><span className="table-serial-value">{firstResult + index}</span></td>
                      <td>
                        <div className="staff-person-cell">
                          <span className="staff-person-copy">
                            <strong className="staff-member-name">{member.full_name || member.username}</strong>
                            <span className="staff-person-meta">
                              {member.email}
                              {member.username && member.username !== member.email ? ` · @${member.username}` : ''}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td>{member.mobile || '—'}</td>
                      <td>
                        <div className="staff-role-list">
                          {member.roles.map((role) => (
                            <span className={`staff-role-badge is-${role}`} key={role}>
                              {roleLabels[role] || role}
                            </span>
                          ))}
                          {member.roles.length === 0 && <span className="staff-no-roles">No roles</span>}
                        </div>
                      </td>
                      <td>
                        <div className="staff-access-copy">
                          <span className={`staff-access-state is-${member.status}`}>
                            <span aria-hidden="true" />
                            {member.status.replaceAll('_', ' ')}
                          </span>
                          {member.invitation_status && (
                            <span className={`staff-invitation-state ${invitationStatusClass}`}>
                              <Mail aria-hidden="true" size={12} />
                              Invite {member.invitation_status}
                            </span>
                          )}
                          {!member.user_is_active && <span className="admin-cell-subtitle">Activation required</span>}
                        </div>
                      </td>
                      <td>{new Date(member.created_at).toLocaleDateString()}</td>
                      <td>
                        <button
                          className="staff-edit-button"
                          type="button"
                          aria-label={`Edit ${member.full_name || member.username}`}
                          title={`Edit ${member.full_name || member.username}`}
                          onClick={() => setEditingMemberId(member.id)}
                        >
                          <Pencil aria-hidden="true" size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editingMember && (
        <div
          className="staff-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) cancelEditing(editingMember);
          }}
        >
          <section
            className="staff-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Edit staff member"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === 'Escape') cancelEditing(editingMember);
            }}
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                saveEditedMember(editingMember);
              }}
            >
              <div className="staff-edit-modal-topbar">
              <button className="staff-modal-close" type="button" aria-label="Close edit dialog" onClick={() => cancelEditing(editingMember)}>
                <X aria-hidden="true" size={18} />
              </button>
              </div>
              <div className="staff-edit-fields">
                <label className="admin-field">
                  <span>Full name</span>
                  <input
                    autoFocus
                    value={drafts[editingMember.id]?.full_name || ''}
                    onChange={(event) => onDraftChange(editingMember.id, 'full_name', event.target.value)}
                  />
                </label>
                <label className="admin-field">
                  <span>Mobile</span>
                  <input
                    value={drafts[editingMember.id]?.mobile || ''}
                    onChange={(event) => onDraftChange(editingMember.id, 'mobile', event.target.value)}
                  />
                </label>
                <fieldset className="staff-edit-roles">
                  <legend>Roles</legend>
                  <div className="staff-role-list">
                    {editingMember.roles.includes('hospital_admin') && <span className="static-status is-active">Hospital Admin</span>}
                    {(drafts[editingMember.id]?.roles || []).map((role) => (
                      <span className="staff-role-chip" key={role}>
                        {roleLabels[role] || role}
                        <button
                          className="staff-role-remove"
                          type="button"
                          aria-label={`Remove ${roleLabels[role] || role} role`}
                          onClick={() => onRoleToggle(editingMember.id, role, false)}
                        >
                          <X aria-hidden="true" size={13} />
                        </button>
                      </span>
                    ))}
                    <div className="staff-access-select staff-add-role-wrap">
                      <select
                        aria-label="Add role"
                        value=""
                        onChange={(event) => {
                          if (event.target.value) onRoleToggle(editingMember.id, event.target.value, true);
                        }}
                      >
                        <option value="">Add role…</option>
                        {assignableRoles
                          .filter(([role]) => !(drafts[editingMember.id]?.roles || []).includes(role))
                          .map(([role, label]) => <option value={role} key={role}>{label}</option>)}
                      </select>
                      <ChevronDown aria-hidden="true" size={15} />
                    </div>
                  </div>
                </fieldset>
                <label className="admin-field">
                  <span>Access</span>
                  {editingMember.status === 'active' || editingMember.status === 'suspended' ? (
                    <div className="staff-access-select">
                      <select
                        value={drafts[editingMember.id]?.status || editingMember.status}
                        disabled={editingMember.roles.includes('hospital_admin')}
                        onChange={(event) => onDraftChange(editingMember.id, 'status', event.target.value)}
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                      <ChevronDown aria-hidden="true" size={15} />
                    </div>
                  ) : (
                    <span className="staff-edit-access-note">
                      {editingMember.status.replace('_', ' ')} — access changes after invitation acceptance
                    </span>
                  )}
                </label>
              </div>
              <footer className="staff-edit-modal-actions">
                <button className="admin-action-button" type="button" onClick={() => cancelEditing(editingMember)}>
                  Cancel
                </button>
                <button className="admin-action-button is-primary" type="submit" disabled={busy === editingMember.id || !hasDraftChanges(editingMember, drafts[editingMember.id] || {})}>
                  {busy === editingMember.id ? 'Saving…' : 'Save changes'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      <div className="staff-management-pagination">
        <label>
          <span>Rows per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {[10, 25, 50, 100].map((size) => <option value={size} key={size}>{size}</option>)}
          </select>
        </label>
        <span className="staff-page-summary">
          {pageInfo.count === 0 ? '0 staff' : `${firstResult}–${lastResult} of ${pageInfo.count} staff`}
        </span>
        <div className="staff-page-controls">
          <button
            className="patient-page-button"
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            title="Previous page"
          >
            <ChevronLeft aria-hidden="true" size={16} />
          </button>
          <span className="patient-current-page" aria-current="page">{page}</span>
          <button
            className="patient-page-button"
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            title="Next page"
          >
            <ChevronRight aria-hidden="true" size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
