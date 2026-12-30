import api from './api';
import {
  cacheOfflineRecords,
  clearOfflineData,
  getOfflineOperations,
  getOfflineRecords,
  removeOfflineRecord,
  removeOfflineOperation,
  saveLastSync,
  updateOfflineOperation,
} from './offlineStore';
import { storeSyncedPatient } from './patients';
import { storeSyncedVisit } from './visits';
import { storeSyncedPrescription } from './prescriptions';

const MAX_ATTEMPTS = 5;

function emitChange() {
  window.dispatchEvent(new Event('medirecord-offline-change'));
}

function notifyAccessRevoked() {
  window.dispatchEvent(new Event('medirecord-access-revoked'));
}

function safeFailureMessage(error, hasConflict) {
  if (hasConflict) {
    return 'Conflict detected. Review the current server version before resolving.';
  }
  if (error.response?.status === 401 || error.response?.status === 403) {
    return 'Access must be revalidated before this change can sync.';
  }
  if (error.response?.status === 400) {
    return 'The server rejected this change. Review the saved information before retrying.';
  }
  if (error.response?.status >= 500) {
    return 'The server is temporarily unavailable. Retry synchronization later.';
  }
  return 'Synchronization failed. Check access and connection, then retry.';
}

async function validateMembership(hospitalId) {
  let data;
  try {
    ({ data } = await api.get('/hospitals/my-memberships/'));
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      await clearOfflineData();
      notifyAccessRevoked();
    }
    throw error;
  }
  const membership = data.find((item) => item.hospital_id === hospitalId && item.active);
  if (!membership) {
    await clearOfflineData();
    notifyAccessRevoked();
    throw new Error('Hospital access is no longer active. Protected offline data was cleared.');
  }
}

async function findCachedRecord(userId, hospitalId, kind, recordId) {
  const records = await getOfflineRecords(userId, hospitalId, kind);
  const direct = records.find((record) => record.id === recordId || record.server_id === recordId);
  if (direct) return direct;
  const aliases = await getOfflineRecords(userId, hospitalId, `${kind}-alias`);
  const alias = aliases.find((record) => record.id === recordId);
  return alias
    ? records.find((record) => record.id === alias.server_id || record.server_id === alias.server_id) || null
    : null;
}

async function prepareOperation(operation, userId, hospitalId) {
  const data = { ...operation.data };
  let localRecord;
  if (operation.operationType === 'create_patient') {
    localRecord = (await getOfflineRecords(userId, hospitalId, 'patient'))
      .find((record) => record.id === data.local_record_id);
    if (!localRecord) throw new Error('The pending patient registration is missing from this device.');
    return { operationData: data.values, localRecord };
  }
  if (operation.operationType === 'create_visit') {
    localRecord = (await getOfflineRecords(userId, hospitalId, 'visit'))
      .find((record) => record.id === data.local_record_id);
    if (!localRecord) throw new Error('The pending visit is missing from this device.');
    const visitData = { ...data.values };
    const patient = await findCachedRecord(userId, hospitalId, 'patient', visitData.patient_id);
    if (!patient?.server_id) {
      throw new Error('This visit is waiting for its patient registration to synchronize.');
    }
    visitData.patient_id = patient.server_id;
    return { operationData: visitData, localRecord };
  }
  if (operation.operationType === 'create_prescription') {
    localRecord = (await getOfflineRecords(userId, hospitalId, 'prescription'))
      .find((record) => record.id === data.local_record_id);
    if (!localRecord) throw new Error('The pending prescription is missing from this device.');
    const prescriptionData = { ...data.values };
    const visit = await findCachedRecord(userId, hospitalId, 'visit', prescriptionData.visit_id);
    if (!visit?.server_id) {
      throw new Error('This prescription is waiting for its visit to synchronize.');
    }
    prescriptionData.visit_id = visit.server_id;
    return { operationData: prescriptionData, localRecord };
  }
  if (operation.operationType === 'update_prescription') {
    localRecord = await findCachedRecord(userId, hospitalId, 'prescription', data.record_id);
    if (!localRecord?.server_id) {
      throw new Error('The prescription update is waiting for its original record to synchronize.');
    }
    return {
      operationData: {
        ...data,
        record_id: localRecord.server_id,
        base_updated_at: localRecord.server_updated_at || data.base_updated_at,
      },
      localRecord,
    };
  }
  const recordId = data.record_id;
  const kind = operation.operationType === 'update_patient' ? 'patient' : 'visit';
  localRecord = await findCachedRecord(userId, hospitalId, kind, recordId);
  if (!localRecord?.server_id) {
    throw new Error('The offline update is waiting for its original record to synchronize.');
  }
  return {
    operationData: {
      ...data,
      record_id: localRecord.server_id,
      base_updated_at: localRecord.server_updated_at || data.base_updated_at,
    },
    localRecord,
  };
}

async function saveSyncedResult(operation, result, localRecord, context) {
  if (operation.operationType.endsWith('patient')) {
    await storeSyncedPatient(localRecord, result, context);
  } else if (operation.operationType.includes('prescription')) {
    await storeSyncedPrescription(localRecord, result, context);
  } else {
    await storeSyncedVisit(localRecord, result, context);
  }
}

async function storeConflict(operation, response, context) {
  const serverRecord = response.data?.server_record;
  if (!serverRecord) return false;
  const recordType = operation.operationType.includes('patient')
    ? 'patient'
    : operation.operationType.includes('prescription')
      ? 'prescription'
      : 'visit';
  const kind = `${recordType}-conflict`;
  await cacheOfflineRecords(context.userId, context.hospitalId, kind, [{
    id: operation.operationId,
    record: serverRecord,
  }]);
  return true;
}

export async function syncOfflineOperations({
  userId,
  hospitalId,
  retryFailed = false,
  onProgress = () => {},
}) {
  if (!window.navigator.onLine) throw new Error('There is no internet connection.');
  const context = { userId: String(userId), hospitalId: String(hospitalId) };
  await validateMembership(context.hospitalId);

  const operations = await getOfflineOperations(context.userId, context.hospitalId);
  const selected = operations.filter((operation) => (
    operation.status === 'pending'
    || (retryFailed && operation.status === 'failed' && operation.attempts < MAX_ATTEMPTS)
  ));
  for (const operation of operations.filter((item) => item.status === 'syncing')) {
    await updateOfflineOperation(operation.operationId, { status: 'pending' });
  }

  let completed = 0;
  let failed = 0;
  for (const [index, operation] of selected.entries()) {
    if (operation.attempts >= MAX_ATTEMPTS) {
      failed += 1;
      continue;
    }
    const attempt = operation.attempts + 1;
    await updateOfflineOperation(operation.operationId, {
      status: 'syncing',
      attempts: attempt,
      lastError: '',
      hasConflict: false,
    });
    onProgress({ current: index + 1, total: selected.length, operationType: operation.operationType });
    emitChange();

    try {
      const { operationData, localRecord } = await prepareOperation(
        operation,
        context.userId,
        context.hospitalId,
      );
      const { data } = await api.post('/offline/sync/', {
        operation_id: operation.operationId,
        operation_type: operation.operationType,
        data: operationData,
      });
      await saveSyncedResult(operation, data.record, localRecord, context);
      await updateOfflineOperation(operation.operationId, {
        status: 'synced',
        resultId: data.record.id,
        syncedAt: new Date().toISOString(),
        lastError: '',
      });
      completed += 1;
      emitChange();
    } catch (error) {
      const hasConflict = error.response?.status === 409
        ? await storeConflict(operation, error.response, context)
        : false;
      await updateOfflineOperation(operation.operationId, {
        status: 'failed',
        lastError: safeFailureMessage(error, hasConflict),
        hasConflict,
      });
      failed += 1;
      emitChange();
      if (!error.response) break;
    }
  }

  if (completed) await saveLastSync(context.userId, context.hospitalId, new Date().toISOString());
  if (completed) window.dispatchEvent(new Event('medirecord-data-synced'));
  onProgress({ current: selected.length, total: selected.length, operationType: '' });
  emitChange();
  return { completed, failed, total: selected.length };
}

export async function resolveConflictWithServer(operation, context) {
  const kind = operation.operationType.includes('patient')
    ? 'patient'
    : operation.operationType.includes('prescription')
      ? 'prescription'
      : 'visit';
  const conflictKind = `${kind}-conflict`;
  const conflicts = await getOfflineRecords(context.userId, context.hospitalId, conflictKind);
  const conflict = conflicts.find((item) => item.id === operation.operationId);
  if (!conflict?.record) throw new Error('The server version for this conflict is no longer available.');
  const localRecords = await getOfflineRecords(context.userId, context.hospitalId, kind);
  const localId = operation.data.record_id;
  const local = localRecords.find((item) => item.id === localId || item.server_id === localId);
  const serverRecord = {
    ...conflict.record,
    server_id: conflict.record.id,
    server_updated_at: conflict.record.updated_at,
  };
  await cacheOfflineRecords(context.userId, context.hospitalId, kind, [serverRecord]);
  if (local && local.id !== serverRecord.id) {
    await removeOfflineRecord(context.userId, context.hospitalId, kind, local.id);
  }
  await removeOfflineRecord(context.userId, context.hospitalId, conflictKind, operation.operationId);
  await removeOfflineOperation(operation.operationId);
  emitChange();
}

export function publishOfflineChange() {
  emitChange();
}
