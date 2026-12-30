import { Fragment, useCallback, useEffect, useState } from 'react';
import { ChevronRight, Pencil, UsersRound } from 'lucide-react';
import { getApiError } from '../services/auth';
import {
  getPlatformHospitals,
  getPlatformUsers,
  updatePlatformUser,
} from '../services/platform';

const roleLabels = {
  hospital_admin: 'Hospital Admin',
  doctor: 'Doctor',
  receptionist: 'Receptionist',
};

const accessLabels = {
  pending_review: 'Pending review',
  invited: 'Invited',
  active: 'Active',
  suspended: 'Suspended',
  declined: 'Declined',
};

export default function PlatformUsers() {
  const [profiles, setProfiles] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [profileDrafts, setProfileDrafts] = useState({});
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editingProfileId, setEditingProfileId] = useState('');
  const [expandedProfileIds, setExpandedProfileIds] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchData = useCallback(() => getPlatformUsers(search, {
    hospital_id: hospitalFilter || undefined,
    role: roleFilter || undefined,
    membership_status: statusFilter || undefined,
  }), [hospitalFilter, roleFilter, search, statusFilter]);

  const applyData = useCallback((profileRows) => {
    setProfiles(profileRows);
    setProfileDrafts(Object.fromEntries(profileRows.map((profile) => [
      profile.id,
      {
        full_name: profile.full_name,
        mobile: profile.mobile,
      },
    ])));
  }, []);

  useEffect(() => {
    let active = true;
    getPlatformHospitals('all')
      .then((rows) => { if (active) setHospitals(rows); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => { if (active) applyData(data); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applyData, fetchData]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      applyData(await fetchData());
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async (profile) => {
    setBusyKey(profile.id);
    setError('');
    setNotice('');
    try {
      await updatePlatformUser(profile.id, {
        full_name: profileDrafts[profile.id].full_name,
        mobile: profileDrafts[profile.id].mobile,
      });
      setNotice(`Saved account profile for ${profileDrafts[profile.id].full_name}.`);
      setEditingProfileId('');
      await loadData();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusyKey('');
    }
  };

  const clearFilters = () => {
    setSearchDraft('');
    setSearch('');
    setHospitalFilter('');
    setRoleFilter('');
    setStatusFilter('');
  };

  const hasFilters = Boolean(search || hospitalFilter || roleFilter || statusFilter);

  return (
    <div className="admin-page platform-users-page">
      <header className="platform-users-heading">
        <span className="platform-users-icon" aria-hidden="true">
          <UsersRound size={19} />
        </span>
        <div>
          <h1>Account profiles</h1>
          <p>Find accounts across hospitals and manage platform-wide profile status.</p>
        </div>
      </header>

      <section className="admin-section platform-users-section">
        <form className="platform-user-filters" onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft.trim()); }}>
          <label className="admin-field platform-user-search">
            <span>Search account or hospital</span>
            <input
              aria-label="Search account or hospital"
              placeholder="Name, username, email, mobile, hospital"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>Hospital</span>
            <select value={hospitalFilter} onChange={(event) => setHospitalFilter(event.target.value)}>
              <option value="">All hospitals</option>
              {hospitals.map((hospital) => (
                <option value={hospital.id} key={hospital.id}>{hospital.name}</option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>Role</span>
            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option value="">All roles</option>
              {Object.entries(roleLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="admin-field">
            <span>Membership status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All membership statuses</option>
              {Object.entries(accessLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <div className="platform-user-filter-actions">
            <button className="admin-action-button is-primary" type="submit">Search</button>
            {hasFilters && <button className="admin-action-button" type="button" onClick={clearFilters}>Clear</button>}
          </div>
        </form>
        <div className="platform-users-table-toolbar">
          <span>{profiles.length} account{profiles.length === 1 ? '' : 's'} match the current filters.</span>
          <span>Hospital roles and invitations remain managed by each hospital's Hospital Admin.</span>
        </div>
        {loading ? <p role="status">Loading user profiles…</p> : profiles.length === 0 ? (
          <p className="admin-empty">No accounts match these filters. Try clearing one or more filters.</p>
        ) : (
          <div className="admin-table-wrap platform-users-table-wrap">
            <table className="admin-table platform-users-table">
              <thead>
                <tr>
                  <th className="platform-membership-expand-heading">
                    <span className="list-control-sr-only">Expand hospital access</span>
                  </th>
                  <th className="table-serial-heading">Sr. No.</th>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Mobile</th>
                  <th>Hospital</th>
                  <th>Hospital code</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((profile, index) => {
                  const draft = profileDrafts[profile.id] || {};
                  const memberships = profile.memberships || [];
                  const primaryMembership = memberships[0];
                  const hasMultipleMemberships = memberships.length > 1;
                  const isMembershipsExpanded = Boolean(expandedProfileIds[profile.id]);
                  const isEditing = editingProfileId === profile.id;
                  const hasChanges = (
                    draft.full_name !== profile.full_name
                    || draft.mobile !== profile.mobile
                  );
                  return (
                    <Fragment key={profile.id}>
                    <tr>
                      <td className="platform-membership-expand-cell">
                        {hasMultipleMemberships ? (
                          <button
                            className={`platform-membership-toggle${isMembershipsExpanded ? ' is-expanded' : ''}`}
                            type="button"
                            aria-label={`${isMembershipsExpanded ? 'Hide' : 'Show'} additional hospital access for ${profile.full_name || profile.username}`}
                            aria-expanded={isMembershipsExpanded}
                            aria-controls={`platform-memberships-${profile.id}`}
                            onClick={() => setExpandedProfileIds((current) => ({
                              ...current,
                              [profile.id]: !current[profile.id],
                            }))}
                          >
                            <ChevronRight aria-hidden="true" size={15} />
                          </button>
                        ) : <span className="platform-membership-toggle-spacer" aria-hidden="true" />}
                      </td>
                      <td className="table-serial-cell"><span className="table-serial-value">{index + 1}</span></td>
                      <td>
                        <div className="platform-profile-identity">
                        {isEditing ? (
                          <input
                            className="platform-profile-input"
                            aria-label={`Full name for ${profile.email}`}
                            value={draft.full_name || ''}
                            onChange={(event) => setProfileDrafts((current) => ({
                              ...current,
                              [profile.id]: { ...current[profile.id], full_name: event.target.value },
                            }))}
                          />
                        ) : (
                          <strong className="platform-profile-name">{profile.full_name || '—'}</strong>
                        )}
                        </div>
                      </td>
                      <td><strong className="platform-profile-username">{profile.username}</strong></td>
                      <td>
                        {isEditing ? (
                          <input
                            className="platform-profile-input"
                            aria-label={`Mobile for ${profile.email}`}
                            value={draft.mobile || ''}
                            onChange={(event) => setProfileDrafts((current) => ({
                              ...current,
                              [profile.id]: { ...current[profile.id], mobile: event.target.value },
                            }))}
                          />
                        ) : (
                          <span className="platform-profile-value">{profile.mobile || '—'}</span>
                        )}
                      </td>
                      <td>
                        {primaryMembership ? (
                          <div className="platform-hospital-summary">
                            <span className="platform-hospital-name">{primaryMembership.hospital_name}</span>
                            {hasMultipleMemberships && (
                              <span className="platform-membership-count">
                                +{memberships.length - 1} more
                              </span>
                            )}
                          </div>
                        ) : <span className="admin-cell-subtitle">—</span>}
                      </td>
                      <td>
                        {primaryMembership
                          ? <span className="platform-hospital-code">{primaryMembership.hospital_code}</span>
                          : <span className="admin-cell-subtitle">—</span>}
                      </td>
                      <td>
                        {primaryMembership?.roles.length ? (
                          <div className="platform-membership-roles">
                            {primaryMembership.roles.map((role) => (
                              <span className="platform-membership-tag" key={role}>
                                {roleLabels[role] || role}
                              </span>
                            ))}
                          </div>
                        ) : <span className="admin-cell-subtitle">—</span>}
                      </td>
                      <td>
                        <span className={`static-status ${profile.is_active ? 'is-active' : 'is-rejected'}`}>
                          {profile.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        {isEditing ? (
                          <div className="platform-user-row-actions">
                            <button
                              className="admin-action-button is-primary"
                              type="button"
                              disabled={busyKey === profile.id || !hasChanges}
                              onClick={() => saveProfile(profile)}
                            >
                              {busyKey === profile.id ? 'Saving…' : 'Save'}
                            </button>
                            <button
                              className="admin-action-button platform-user-cancel-button"
                              type="button"
                              disabled={busyKey === profile.id}
                              onClick={() => {
                                setProfileDrafts((current) => ({
                                  ...current,
                                  [profile.id]: {
                                    full_name: profile.full_name,
                                    mobile: profile.mobile,
                                  },
                                }));
                                setEditingProfileId('');
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            className="admin-action-button platform-user-edit-button"
                            type="button"
                            aria-label={`Edit ${profile.full_name || profile.username}`}
                            disabled={Boolean(editingProfileId)}
                            onClick={() => setEditingProfileId(profile.id)}
                          >
                            <Pencil aria-hidden="true" size={13} />
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                    <tr hidden={!isMembershipsExpanded} className="platform-expanded-membership-row">
                      <td colSpan={10}>
                        <div
                          id={`platform-memberships-${profile.id}`}
                          className="platform-expanded-memberships"
                        >
                          <div className="platform-expanded-heading">
                            Additional hospital access
                            <span>{memberships.length - 1}</span>
                          </div>
                          <div className="platform-expanded-grid is-heading">
                            <span>Hospital</span>
                            <span>Hospital code</span>
                            <span>Role</span>
                          </div>
                          {memberships.slice(1).map((membership) => (
                            <div className="platform-expanded-grid" key={membership.hospital_id}>
                              <strong>{membership.hospital_name}</strong>
                              <span>{membership.hospital_code}</span>
                              <div className="platform-membership-roles">
                                {membership.roles.length ? membership.roles.map((role) => (
                                  <span className="platform-membership-tag" key={role}>
                                    {roleLabels[role] || role}
                                  </span>
                                )) : <span className="admin-cell-subtitle">—</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-success" role="status">{notice}</p>}
    </div>
  );
}
