import api from './api';
import {
  cacheOfflineRecords,
  createOfflineId,
  enqueueOfflineOperation,
  getOfflineRecords,
  getOfflineSession,
  removeOfflineRecord,
} from './offlineStore';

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

async function cachedPrescription(context, prescriptionId) {
  const records = await getOfflineRecords(context.userId, context.hospitalId, 'prescription');
  const direct = records.find((item) => item.id === prescriptionId || item.server_id === prescriptionId);
  if (direct) return direct;
  const aliases = await getOfflineRecords(context.userId, context.hospitalId, 'prescription-alias');
  const alias = aliases.find((item) => item.id === prescriptionId);
  return alias
    ? records.find((item) => item.id === alias.server_id || item.server_id === alias.server_id) || null
    : null;
}

async function cachePrescriptions(records) {
  const context = await offlineContext();
  if (!context) return;
  await cacheOfflineRecords(
    context.userId,
    context.hospitalId,
    'prescription',
    records.map((record) => ({ ...record, server_id: record.id, server_updated_at: record.updated_at })),
  );
}

export async function getPrescriptions(params = {}) {
  try {
    const { data } = await api.get('/prescriptions/', { params });
    await cachePrescriptions(data.results || []);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context) throw error;
    const records = await getOfflineRecords(context.userId, context.hospitalId, 'prescription');
    const filtered = records.filter((record) => (
      (!params.visit_id || record.visit === params.visit_id)
      && (!params.patient_id || record.patient === params.patient_id)
      && (!params.status || record.status === params.status)
    ));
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
}

export async function getMedicineSuggestions(search) {
  try {
    const { data } = await api.get('/prescriptions/medicines/', { params: { search } });
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context) throw error;
    const records = await getOfflineRecords(context.userId, context.hospitalId, 'prescription');
    const query = search.trim().toLocaleLowerCase();
    const medicines = new Map();
    records.flatMap((record) => record.medicine_items || []).forEach((medicine) => {
      const name = String(medicine.medicine_name || '');
      const generic = String(medicine.generic_name || '');
      if (`${name} ${generic}`.toLocaleLowerCase().includes(query)) {
        medicines.set(`${name}|${generic}`, { medicine_name: name, generic_name: generic });
      }
    });
    return [...medicines.values()].slice(0, 20);
  }
}

export async function getPrescription(prescriptionId) {
  const context = await offlineContext();
  const cached = context ? await cachedPrescription(context, prescriptionId) : null;
  try {
    const { data } = await api.get(`/prescriptions/${cached?.server_id || prescriptionId}/`);
    await cachePrescriptions([data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    if (cached) return cached;
    throw error;
  }
}

export async function createPrescription(values) {
  try {
    const { data } = await api.post('/prescriptions/', values);
    await cachePrescriptions([data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    const context = await offlineContext();
    if (!context || !context.roles.some((role) => ['doctor', 'receptionist'].includes(role))) throw error;
    const visits = await getOfflineRecords(context.userId, context.hospitalId, 'visit');
    const visit = visits.find((record) => record.id === values.visit_id || record.server_id === values.visit_id);
    if (!visit || visit.status !== 'in_progress') {
      throw new Error(
        'An In Progress visit already available on this device is required to save a prescription offline.',
        { cause: error },
      );
    }
    if (
      context.roles.includes('doctor')
      && !context.roles.includes('receptionist')
      && !visit.can_edit_clinical
    ) {
      throw new Error('Only the assigned Doctor can save clinical information for this visit.', { cause: error });
    }

    const id = createOfflineId();
    const now = new Date().toISOString();
    const record = {
      ...values,
      id,
      visit: visit.server_id || visit.id,
      patient: visit.patient,
      prescription_number: `PENDING-${id.slice(0, 8).toUpperCase()}`,
      prescription_date: now,
      status: 'issued',
      medicine_items: values.medicine_items,
      can_edit: false,
      can_cancel: false,
      created_at: now,
      updated_at: now,
      offline_status: 'pending',
      server_id: null,
      server_updated_at: null,
    };
    const operationId = await enqueueOfflineOperation(
      context.userId,
      context.hospitalId,
      'create_prescription',
      { local_record_id: id, values },
      [{ kind: 'prescription', record }],
    );
    return { ...record, offline_operation_id: operationId };
  }
}

export async function updatePrescription(prescriptionId, values) {
  const context = await offlineContext();
  const cached = context ? await cachedPrescription(context, prescriptionId) : null;
  try {
    const { data } = await api.patch(`/prescriptions/${cached?.server_id || prescriptionId}/`, values);
    await cachePrescriptions([data]);
    return data;
  } catch (error) {
    if (error.response) throw error;
    if (!context || !cached || values.status !== 'cancelled' || !cached.can_cancel) throw error;
    const updated = { ...cached, status: 'cancelled', updated_at: new Date().toISOString() };
    await enqueueOfflineOperation(
      context.userId,
      context.hospitalId,
      'update_prescription',
      {
        record_id: cached.server_id || cached.id,
        base_updated_at: cached.server_updated_at || cached.updated_at,
        ...values,
      },
      [{ kind: 'prescription', record: updated }],
    );
    return updated;
  }
}

export async function storeSyncedPrescription(localRecord, serverRecord, context) {
  await cacheOfflineRecords(context.userId, context.hospitalId, 'prescription', [{
    ...serverRecord,
    id: serverRecord.id,
    server_id: serverRecord.id,
    server_updated_at: serverRecord.updated_at,
  }]);
  if (localRecord.id !== serverRecord.id) {
    await removeOfflineRecord(context.userId, context.hospitalId, 'prescription', localRecord.id);
    await cacheOfflineRecords(context.userId, context.hospitalId, 'prescription-alias', [{
      id: localRecord.id,
      server_id: serverRecord.id,
      kind: 'prescription-alias',
    }]);
  }
}
