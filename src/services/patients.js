import api from './api';
import {
  cacheOfflineRecords,
  createOfflineId,
  enqueueOfflineOperation,
  getOfflineRecords,
  getOfflineSession,
  removeOfflineRecord,
} from './offlineStore';

function reportOfflineError(error) {
  window.dispatchEvent(new CustomEvent('medirecord-offline-error', {
    detail: error instanceof Error ? error.message : 'Offline data could not be saved securely.',
  }));
}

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

async function cachedPatients(context) {
  return getOfflineRecords(context.userId, context.hospitalId, 'patient');
}

async function findCachedPatient(context, patientId) {
  const records = await cachedPatients(context);
  const direct = records.find((item) => item.id === patientId || item.server_id === patientId);
  if (direct) return direct;
  const aliases = await getOfflineRecords(context.userId, context.hospitalId, 'patient-alias');
  const alias = aliases.find((item) => item.id === patientId);
  return alias
    ? records.find((item) => item.id === alias.server_id || item.server_id === alias.server_id) || null
    : null;
}

async function cachePatients(records) {
  const context = await offlineContext();
  if (!context) return;
  try {
    await cacheOfflineRecords(context.userId, context.hospitalId, 'patient', records.map((record) => ({
      ...record,
      server_id: record.id,
      server_updated_at: record.updated_at,
    })));
  } catch (error) {
    reportOfflineError(error);
  }
}

function filterCachedPatients(records, params) {
  const active = params.active || 'active';
  const search = (params.search || '').trim().toLocaleLowerCase();
  const searchBy = params.search_by || 'all';
  const filtered = records.filter((patient) => {
    if (active === 'active' && patient.is_active === false) return false;
    if (active === 'inactive' && patient.is_active !== false) return false;
    if (!search) return true;
    const fields = searchBy === 'name'
      ? [patient.full_name]
      : searchBy === 'mobile'
        ? [patient.mobile]
        : searchBy === 'patient_number'
          ? [patient.patient_number]
          : [patient.full_name, patient.mobile, patient.patient_number];
    return fields.some((value) => String(value || '').toLocaleLowerCase().includes(search));
  }).sort((left, right) => String(right.created_at).localeCompare(String(left.created_at)));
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

export async function getPatients(params = {}) {
  try {
    const { data } = await api.get('/patients/', { params });
    await cachePatients(data.results || []);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (
      !context
      || !context.roles.some((role) => ['hospital_admin', 'receptionist', 'doctor'].includes(role))
    ) {
      throw error;
    }
    return filterCachedPatients(await cachedPatients(context), params);
  }
}

export async function getPatient(patientId) {
  const context = await offlineContext();
  const cached = context ? await findCachedPatient(context, patientId) : null;
  try {
    const { data } = await api.get(`/patients/${cached?.server_id || patientId}/`);
    await cachePatients([data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    if (cached) return cached;
    throw error;
  }
}

export async function createPatient(values) {
  try {
    const { data } = await api.post('/patients/', values);
    await cachePatients([data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context) throw error;
    const now = new Date().toISOString();
    const id = createOfflineId();
    const record = {
      ...values,
      id,
      patient_number: `PENDING-${id.slice(0, 8).toUpperCase()}`,
      is_active: true,
      created_at: now,
      updated_at: now,
      offline_status: 'pending',
      server_id: null,
      server_updated_at: null,
    };
    const operationId = await enqueueOfflineOperation(
      context.userId,
      context.hospitalId,
      'create_patient',
      { local_record_id: id, values },
      [{ kind: 'patient', record }],
    );
    return { ...record, offline_operation_id: operationId };
  }
}

export async function updatePatient(patientId, values) {
  const context = await offlineContext();
  const cached = context ? await findCachedPatient(context, patientId) : null;
  try {
    const { data } = await api.patch(`/patients/${cached?.server_id || patientId}/`, values);
    await cachePatients([data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    if (
      !context
      || !cached
      || !context.roles.some((role) => ['hospital_admin', 'receptionist'].includes(role))
    ) {
      throw error;
    }
    const now = new Date().toISOString();
    const updated = {
      ...cached,
      ...values,
      updated_at: now,
      offline_status: 'pending',
    };
    await enqueueOfflineOperation(
      context.userId,
      context.hospitalId,
      'update_patient',
      {
        record_id: cached.server_id || cached.id,
        base_updated_at: cached.server_updated_at || cached.updated_at,
        ...values,
      },
      [{ kind: 'patient', record: updated }],
    );
    return updated;
  }
}

export async function getPatientHistory(patientId, params = {}) {
  try {
    const { data } = await api.get(`/patients/${patientId}/history/`, { params });
    await cacheVisitHistory(data.results || []);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context) throw error;
    const visits = await getOfflineRecords(context.userId, context.hospitalId, 'visit');
    const filtered = visits
      .filter((visit) => visit.patient === patientId || visit.patient_id === patientId)
      .sort((left, right) => String(right.visit_datetime).localeCompare(String(left.visit_datetime)));
    const pageSize = Math.max(1, Number(params.page_size) || 10);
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
}

async function cacheVisitHistory(records) {
  const context = await offlineContext();
  if (!context) return;
  try {
    await cacheOfflineRecords(context.userId, context.hospitalId, 'visit', records.map((record) => ({
      ...record,
      server_id: record.id,
      server_updated_at: record.updated_at,
    })));
  } catch (error) {
    reportOfflineError(error);
  }
}

export async function storeSyncedPatient(localRecord, serverRecord, context) {
  const previousId = localRecord.id;
  await cacheOfflineRecords(context.userId, context.hospitalId, 'patient', [{
    ...serverRecord,
    id: serverRecord.id,
    server_id: serverRecord.id,
    server_updated_at: serverRecord.updated_at,
  }]);
  if (previousId !== serverRecord.id) {
    await removeOfflineRecord(context.userId, context.hospitalId, 'patient', previousId);
    await cacheOfflineRecords(context.userId, context.hospitalId, 'patient-alias', [{
      id: previousId,
      server_id: serverRecord.id,
      kind: 'patient-alias',
    }]);
  }
}
