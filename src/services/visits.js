import api from './api';
import {
  cacheOfflineRecords,
  createOfflineId,
  enqueueOfflineOperation,
  getOfflineRecords,
  getOfflineSession,
  removeOfflineRecord,
} from './offlineStore';

const WRITER_ROLES = ['hospital_admin', 'receptionist'];
const CLINICAL_FIELDS = ['chief_complaint', 'symptoms', 'diagnosis', 'consultation_notes'];

async function offlineContext() {
  const session = await getOfflineSession();
  const hospitalId = window.sessionStorage.getItem('medirecord-hospital-id');
  if (!session?.user?.id || !hospitalId) return null;
  const membership = (session.memberships || []).find(
    (item) => item.hospital_id === hospitalId && item.active,
  );
  return {
    userId: String(session.user.id),
    hospitalId,
    roles: membership?.roles || [],
  };
}

function reportOfflineError(error) {
  window.dispatchEvent(new CustomEvent('medirecord-offline-error', {
    detail: error instanceof Error ? error.message : 'Offline data could not be saved securely.',
  }));
}

async function cacheRecords(kind, records) {
  const context = await offlineContext();
  if (!context) return;
  try {
    await cacheOfflineRecords(context.userId, context.hospitalId, kind, records.map((record) => (
      kind === 'patient' || kind === 'visit'
        ? { ...record, server_id: record.id, server_updated_at: record.updated_at }
        : record
    )));
  } catch (error) {
    reportOfflineError(error);
  }
}

async function cachedVisits(context) {
  return getOfflineRecords(context.userId, context.hospitalId, 'visit');
}

async function findCachedVisit(context, visitId) {
  const records = await cachedVisits(context);
  const direct = records.find((item) => item.id === visitId || item.server_id === visitId);
  if (direct) return direct;
  const aliases = await getOfflineRecords(context.userId, context.hospitalId, 'visit-alias');
  const alias = aliases.find((item) => item.id === visitId);
  return alias
    ? records.find((item) => item.id === alias.server_id || item.server_id === alias.server_id) || null
    : null;
}

function offlineList(records, params) {
  const filtered = records
    .filter((visit) => !params.status || visit.status === params.status)
    .sort((left, right) => String(right.visit_datetime).localeCompare(String(left.visit_datetime)));
  const pageSize = Math.max(1, Number(params.page_size) || 20);
  const page = Math.max(1, Number(params.page) || 1);
  const start = (page - 1) * pageSize;
  return {
    count: filtered.length,
    results: filtered.slice(start, start + pageSize),
    next: start + pageSize < filtered.length ? `offline-page-${page + 1}` : null,
    previous: page > 1 ? `offline-page-${page - 1}` : null,
    offline: true,
  };
}

export async function getVisits(params = {}) {
  try {
    const { data } = await api.get('/visits/', { params });
    await cacheRecords('visit', data.results || []);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context) throw error;
    return offlineList(await cachedVisits(context), params);
  }
}

export async function getVisit(visitId) {
  const context = await offlineContext();
  const cached = context ? await findCachedVisit(context, visitId) : null;
  try {
    const { data } = await api.get(`/visits/${cached?.server_id || visitId}/`);
    await cacheRecords('visit', [data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    if (cached) return cached;
    throw error;
  }
}

export async function createVisit(values) {
  try {
    const { data } = await api.post('/visits/', values);
    await cacheRecords('visit', [data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context || !context.roles.some((role) => WRITER_ROLES.includes(role))) throw error;
    const patients = await getOfflineRecords(context.userId, context.hospitalId, 'patient');
    const doctors = await getOfflineRecords(context.userId, context.hospitalId, 'doctor');
    const patient = patients.find((item) => item.id === values.patient_id || item.server_id === values.patient_id);
    const doctor = doctors.find((item) => String(item.id) === String(values.assigned_doctor_id));
    if (!patient || patient.is_active === false || patient.offline_status === 'pending') {
      throw new Error('Choose a previously synchronized active patient while offline.', { cause: error });
    }
    if (!doctor) {
      throw new Error('The selected Doctor is not in this hospital’s synchronized staff list.', { cause: error });
    }

    const now = new Date().toISOString();
    const id = createOfflineId();
    const record = {
      id,
      visit_number: `PENDING-${id.slice(0, 8).toUpperCase()}`,
      patient: patient.server_id || patient.id,
      patient_name: patient.full_name,
      patient_number: patient.patient_number,
      assigned_doctor: Number(values.assigned_doctor_id),
      doctor_name: doctor.full_name,
      visit_datetime: values.visit_datetime || now,
      status: 'in_progress',
      can_view_clinical: context.roles.includes('doctor'),
      can_edit_clinical: false,
      created_at: now,
      updated_at: now,
      offline_status: 'pending',
      server_id: null,
      server_updated_at: null,
    };
    const operationId = await enqueueOfflineOperation(
      context.userId,
      context.hospitalId,
      'create_visit',
      { local_record_id: id, values: { ...values, patient_id: patient.id } },
      [{ kind: 'visit', record }],
    );
    return { ...record, offline_operation_id: operationId };
  }
}

export async function updateVisit(visitId, values) {
  const context = await offlineContext();
  const cached = context ? await findCachedVisit(context, visitId) : null;
  try {
    const { data } = await api.patch(`/visits/${cached?.server_id || visitId}/`, values);
    await cacheRecords('visit', [data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    if (!context || !cached) throw error;
    const fields = Object.keys(values);
    const isDoctorOnly = context.roles.includes('doctor') && !context.roles.some(
      (role) => WRITER_ROLES.includes(role),
    );
    if (fields.some((field) => CLINICAL_FIELDS.includes(field)) && !cached.can_edit_clinical) {
      throw new Error('Only the assigned Doctor can save clinical details for this visit.', { cause: error });
    }
    if (
      fields.some((field) => ['assigned_doctor_id', 'visit_datetime'].includes(field))
      && !context.roles.some((role) => WRITER_ROLES.includes(role))
    ) {
      throw new Error('Only Hospital Admins and Receptionists can change visit assignment or time.', { cause: error });
    }
    if (
      isDoctorOnly
      && fields.some((field) => !CLINICAL_FIELDS.includes(field) && field !== 'status')
    ) {
      throw new Error('Doctors can only save clinical details and visit status while offline.', { cause: error });
    }
    const now = new Date().toISOString();
    const updated = { ...cached, ...values, updated_at: now, offline_status: 'pending' };
    await enqueueOfflineOperation(
      context.userId,
      context.hospitalId,
      'update_visit',
      {
        record_id: cached.server_id || cached.id,
        base_updated_at: cached.server_updated_at || cached.updated_at,
        ...values,
      },
      [{ kind: 'visit', record: updated }],
    );
    return updated;
  }
}

export async function getHospitalDoctors() {
  try {
    const { data } = await api.get('/visits/doctors/');
    await cacheRecords('doctor', data);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context) throw error;
    return getOfflineRecords(context.userId, context.hospitalId, 'doctor');
  }
}

export async function storeSyncedVisit(localRecord, serverRecord, context) {
  const previousId = localRecord.id;
  await cacheOfflineRecords(context.userId, context.hospitalId, 'visit', [{
    ...serverRecord,
    id: serverRecord.id,
    server_id: serverRecord.id,
    server_updated_at: serverRecord.updated_at,
  }]);
  if (previousId !== serverRecord.id) {
    await removeOfflineRecord(context.userId, context.hospitalId, 'visit', previousId);
    await cacheOfflineRecords(context.userId, context.hospitalId, 'visit-alias', [{
      id: previousId,
      server_id: serverRecord.id,
      kind: 'visit-alias',
    }]);
  }
}

export { reportOfflineError };
