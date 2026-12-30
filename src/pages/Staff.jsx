import { useCallback, useEffect, useState } from 'react';
import StaffManagement from '../components/staff/StaffManagement';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import { getStaff, updateStaff } from '../services/staff';

export default function Staff() {
  const { selectedMembership } = useHospital();
  const [staff, setStaff] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [pageInfo, setPageInfo] = useState({ count: 0, page_size: 25 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchData = useCallback(() => {
    if (!selectedMembership) return Promise.resolve(null);
    return getStaff({ search, role: roleFilter, status: statusFilter, page, page_size: pageSize });
  }, [page, pageSize, roleFilter, search, selectedMembership, statusFilter]);

  const applyData = useCallback((staffData) => {
    setStaff(staffData.results);
    setPageInfo(staffData);
    setDrafts(Object.fromEntries(staffData.results.map((member) => [
      member.id,
      {
        full_name: member.full_name,
        mobile: member.mobile,
        roles: member.roles.filter((role) => role !== 'hospital_admin'),
        status: member.status,
      },
    ])));
  }, []);

  useEffect(() => {
    let active = true;
    fetchData()
      .then((data) => {
        if (active && data) {
          applyData(data);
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
  }, [applyData, fetchData]);

  const refreshData = async () => {
    setLoading(true);
    try {
      const data = await fetchData();
      if (data) applyData(data);
      setError('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  const updateMemberDraft = (membershipId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [membershipId]: { ...current[membershipId], [field]: value },
    }));
  };

  const toggleMemberRole = (membershipId, role, checked) => {
    setDrafts((current) => {
      const memberDraft = current[membershipId];
      return {
        ...current,
        [membershipId]: {
          ...memberDraft,
          roles: checked
            ? [...memberDraft.roles, role]
            : memberDraft.roles.filter((item) => item !== role),
        },
      };
    });
  };

  const cancelMemberEdit = (member) => {
    setDrafts((current) => ({
      ...current,
      [member.id]: {
        full_name: member.full_name,
        mobile: member.mobile,
        roles: member.roles.filter((role) => role !== 'hospital_admin'),
        status: member.status,
      },
    }));
  };

  const saveMember = async (member) => {
    setError('');
    setNotice('');
    setBusy(member.id);
    try {
      const draft = drafts[member.id];
      await updateStaff(member.id, {
        full_name: draft.full_name,
        mobile: draft.mobile,
        roles: draft.roles,
        ...(member.status === 'active' || member.status === 'suspended'
          ? { status: draft.status }
          : {}),
      });
      setNotice(`Saved access for ${draft.full_name}.`);
      await refreshData();
      return true;
    } catch (requestError) {
      setError(getApiError(requestError));
      return false;
    } finally {
      setBusy('');
    }
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const clearFilters = () => {
    setSearchDraft('');
    setSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
  };

  return (
    <div className="admin-page staff-management-page">
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-success" role="status">{notice}</p>}
      <StaffManagement
        staff={staff}
        drafts={drafts}
        page={page}
        pageSize={pageSize}
        pageInfo={pageInfo}
        loading={loading}
        busy={busy}
        search={search}
        searchDraft={searchDraft}
        roleFilter={roleFilter}
        statusFilter={statusFilter}
        onSearchDraftChange={setSearchDraft}
        onSearchSubmit={submitSearch}
        onClearFilters={clearFilters}
        onRoleFilterChange={(value) => { setPage(1); setRoleFilter(value); }}
        onStatusFilterChange={(value) => { setPage(1); setStatusFilter(value); }}
        onDraftChange={updateMemberDraft}
        onRoleToggle={toggleMemberRole}
        onSave={saveMember}
        onCancelEdit={cancelMemberEdit}
        onPageChange={setPage}
        onPageSizeChange={(value) => { setPage(1); setPageSize(value); }}
      />
    </div>
  );
}
