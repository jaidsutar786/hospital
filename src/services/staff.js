import api from './api';

export async function getStaff(params = {}) {
  const { data } = await api.get('/staff/', { params });
  return data;
}

export async function inviteStaff(values) {
  const { data } = await api.post('/staff/invitations/', values);
  return data;
}

export async function updateStaff(membershipId, values) {
  const { data } = await api.patch(`/staff/${membershipId}/`, values);
  return data;
}

export async function getStaffInvitations() {
  const { data } = await api.get('/staff/invitations/');
  return data;
}

export async function updateStaffInvitation(invitationId, action) {
  const { data } = await api.post('/staff/invitations/action/', {
    invitation_id: invitationId,
    action,
  });
  return data;
}

export async function acceptStaffInvitation(values) {
  const { data } = await api.post('/staff/invitations/accept/', values);
  return data;
}
