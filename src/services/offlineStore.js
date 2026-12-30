const DATABASE_NAME = 'medirecord-offline';
const DATABASE_VERSION = 1;
const ENTRIES = 'entries';
const KEYS = 'keys';
const OPERATIONS = 'operations';
const SESSION_POINTERS = 'sessionPointers';

let databasePromise;
const encryptionKeys = new Map();

function announceChange() {
  window.dispatchEvent(new Event('medirecord-offline-change'));
}

function openDatabase() {
  if (!('indexedDB' in window)) {
    return Promise.reject(new Error('This browser does not support secure offline storage.'));
  }
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        const entries = database.createObjectStore(ENTRIES, { keyPath: 'id' });
        entries.createIndex('scope', 'scope', { unique: false });
        database.createObjectStore(KEYS, { keyPath: 'userId' });
        const operations = database.createObjectStore(OPERATIONS, { keyPath: 'operationId' });
        operations.createIndex('scope', 'scope', { unique: false });
        database.createObjectStore(SESSION_POINTERS, { keyPath: 'id' });
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          databasePromise = null;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error || new Error('Offline storage could not be opened.'));
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function requestValue(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Offline storage request failed.'));
  });
}

function transactionComplete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error || new Error('Offline storage transaction failed.'));
    transaction.onerror = () => reject(transaction.error || new Error('Offline storage transaction failed.'));
  });
}

function encryptionKey(userId) {
  if (encryptionKeys.has(userId)) return encryptionKeys.get(userId);
  const pendingKey = (async () => {
    if (!window.isSecureContext || !window.crypto?.subtle) {
      throw new Error('Offline storage requires HTTPS or localhost with Web Crypto support.');
    }
    const database = await openDatabase();
    const readTransaction = database.transaction(KEYS, 'readonly');
    const existing = await requestValue(readTransaction.objectStore(KEYS).get(userId));
    if (existing) return existing.key;

    const key = await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    const writeTransaction = database.transaction(KEYS, 'readwrite');
    writeTransaction.objectStore(KEYS).put({ userId, key });
    await transactionComplete(writeTransaction);
    return key;
  })();
  encryptionKeys.set(userId, pendingKey);
  pendingKey.catch(() => encryptionKeys.delete(userId));
  return pendingKey;
}

async function seal(userId, scope, value) {
  const key = await encryptionKey(userId);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const additionalData = new TextEncoder().encode(`${userId}|${scope}`);
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData },
    key,
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return { iv, ciphertext };
}

async function unseal(userId, scope, encrypted) {
  const key = await encryptionKey(userId);
  const plaintext = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: encrypted.iv,
      additionalData: new TextEncoder().encode(`${userId}|${scope}`),
    },
    key,
    encrypted.ciphertext,
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}

async function putEncryptedEntry(userId, hospitalId, kind, key, value) {
  const scope = `${userId}|${hospitalId}|${kind}`;
  const encrypted = await seal(userId, `${scope}|${key}`, value);
  const database = await openDatabase();
  const transaction = database.transaction(ENTRIES, 'readwrite');
  transaction.objectStore(ENTRIES).put({
    id: `${scope}|${key}`,
    scope,
    hospitalId,
    kind,
    ...encrypted,
  });
  await transactionComplete(transaction);
}

async function readEncryptedEntry(userId, entry) {
  return unseal(userId, `${entry.scope}|${entry.id.slice(entry.scope.length + 1)}`, entry);
}

export function createOfflineId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function saveOfflineSession(session) {
  const userId = String(session.user.id);
  await putEncryptedEntry(userId, '_session', 'session', 'active', session);
  const database = await openDatabase();
  const transaction = database.transaction(SESSION_POINTERS, 'readwrite');
  transaction.objectStore(SESSION_POINTERS).put({ id: 'active', userId });
  await transactionComplete(transaction);
}

export async function getOfflineSession() {
  const database = await openDatabase();
  const readTransaction = database.transaction(SESSION_POINTERS, 'readonly');
  const pointer = await requestValue(readTransaction.objectStore(SESSION_POINTERS).get('active'));
  if (!pointer) return null;
  const entryTransaction = database.transaction(ENTRIES, 'readonly');
  const entry = await requestValue(
    entryTransaction.objectStore(ENTRIES).get(`${pointer.userId}|_session|session|active`),
  );
  return entry ? readEncryptedEntry(pointer.userId, entry) : null;
}

export async function saveHospitalMemberships(user, memberships, selectedHospitalId) {
  const userId = String(user.id);
  const session = await getOfflineSession();
  const currentSession = session && String(session.user.id) === userId ? session : { user };
  await saveOfflineSession({ ...currentSession, user, memberships, selectedHospitalId });
}

export async function getOfflineMemberships(userId) {
  const session = await getOfflineSession();
  return session && String(session.user.id) === String(userId)
    ? { memberships: session.memberships || [], selectedHospitalId: session.selectedHospitalId || null }
    : null;
}

export async function cacheOfflineRecords(userId, hospitalId, kind, records) {
  await Promise.all(records.map((record) => putEncryptedEntry(
    String(userId),
    String(hospitalId),
    kind,
    String(record.id),
    record,
  )));
}

export async function getOfflineRecords(userId, hospitalId, kind) {
  const scope = `${userId}|${hospitalId}|${kind}`;
  const database = await openDatabase();
  const transaction = database.transaction(ENTRIES, 'readonly');
  const entries = await requestValue(transaction.objectStore(ENTRIES).index('scope').getAll(scope));
  return Promise.all(entries.map((entry) => readEncryptedEntry(String(userId), entry)));
}

export async function removeOfflineRecord(userId, hospitalId, kind, recordId) {
  const database = await openDatabase();
  const transaction = database.transaction(ENTRIES, 'readwrite');
  transaction.objectStore(ENTRIES).delete(`${userId}|${hospitalId}|${kind}|${recordId}`);
  await transactionComplete(transaction);
}

export async function enqueueOfflineOperation(userId, hospitalId, operationType, data, records = []) {
  const operationId = createOfflineId();
  const resolvedUserId = String(userId);
  const resolvedHospitalId = String(hospitalId);
  const scope = `${userId}|${hospitalId}`;
  const encrypted = await seal(resolvedUserId, `${scope}|${operationId}`, data);
  const encryptedRecords = await Promise.all(records.map(async ({ kind, record }) => {
    const recordScope = `${resolvedUserId}|${resolvedHospitalId}|${kind}`;
    return {
      id: `${recordScope}|${record.id}`,
      scope: recordScope,
      hospitalId: resolvedHospitalId,
      kind,
      ...await seal(resolvedUserId, `${recordScope}|${record.id}`, record),
    };
  }));
  const database = await openDatabase();
  const transaction = database.transaction([ENTRIES, OPERATIONS], 'readwrite');
  encryptedRecords.forEach((record) => transaction.objectStore(ENTRIES).put(record));
  transaction.objectStore(OPERATIONS).put({
    operationId,
    userId: resolvedUserId,
    hospitalId: resolvedHospitalId,
    scope,
    operationType,
    status: 'pending',
    attempts: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...encrypted,
  });
  await transactionComplete(transaction);
  announceChange();
  return operationId;
}

export async function getOfflineOperations(userId, hospitalId) {
  const scope = `${userId}|${hospitalId}`;
  const database = await openDatabase();
  const transaction = database.transaction(OPERATIONS, 'readwrite');
  const store = transaction.objectStore(OPERATIONS);
  const operations = await requestValue(store.index('scope').getAll(scope));
  const sanitized = operations.map((operation) => {
    const lastError = operation.status !== 'failed'
      ? ''
      : operation.hasConflict
        ? 'Conflict detected. Review the current server version before resolving.'
        : 'Synchronization failed. Check access and connection, then retry.';
    if (operation.lastError !== lastError) store.put({ ...operation, lastError });
    return { ...operation, lastError };
  });
  await transactionComplete(transaction);
  const resolved = await Promise.all(sanitized.map(async (operation) => ({
    ...operation,
    data: operation.status === 'synced'
      ? null
      : await unseal(String(userId), `${scope}|${operation.operationId}`, operation),
  })));
  return resolved.sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export async function updateOfflineOperation(operationId, changes) {
  const database = await openDatabase();
  const transaction = database.transaction(OPERATIONS, 'readwrite');
  const store = transaction.objectStore(OPERATIONS);
  const operation = await requestValue(store.get(operationId));
  if (!operation) {
    transaction.abort();
    throw new Error('The pending offline operation no longer exists.');
  }
  const updated = { ...operation, ...changes, updatedAt: new Date().toISOString() };
  if (updated.status === 'synced') {
    delete updated.ciphertext;
    delete updated.iv;
  }
  store.put(updated);
  await transactionComplete(transaction);
  announceChange();
}

export async function removeOfflineOperation(operationId) {
  const database = await openDatabase();
  const transaction = database.transaction(OPERATIONS, 'readwrite');
  transaction.objectStore(OPERATIONS).delete(operationId);
  await transactionComplete(transaction);
  announceChange();
}

export async function saveLastSync(userId, hospitalId, timestamp) {
  await putEncryptedEntry(String(userId), String(hospitalId), 'meta', 'last-sync', timestamp);
}

export async function getLastSync(userId, hospitalId) {
  const scope = `${userId}|${hospitalId}|meta`;
  const database = await openDatabase();
  const transaction = database.transaction(ENTRIES, 'readonly');
  const entry = await requestValue(transaction.objectStore(ENTRIES).get(`${scope}|last-sync`));
  return entry ? readEncryptedEntry(String(userId), entry) : null;
}

export async function clearOfflineData() {
  if (!('indexedDB' in window)) return;
  if (databasePromise) {
    const database = await databasePromise;
    database.close();
    databasePromise = null;
  }
  const database = await openDatabase();
  const transaction = database.transaction(
    [ENTRIES, KEYS, OPERATIONS, SESSION_POINTERS],
    'readwrite',
  );
  transaction.objectStore(ENTRIES).clear();
  transaction.objectStore(KEYS).clear();
  transaction.objectStore(OPERATIONS).clear();
  transaction.objectStore(SESSION_POINTERS).clear();
  await transactionComplete(transaction);
  encryptionKeys.clear();
  announceChange();
}

export async function clearHospitalOfflineData(hospitalId) {
  const database = await openDatabase();
  const transaction = database.transaction([ENTRIES, OPERATIONS], 'readwrite');
  const entries = transaction.objectStore(ENTRIES);
  const operations = transaction.objectStore(OPERATIONS);
  const [storedEntries, storedOperations] = await Promise.all([
    requestValue(entries.getAll()),
    requestValue(operations.getAll()),
  ]);
  storedEntries
    .filter((entry) => entry.hospitalId === String(hospitalId))
    .forEach((entry) => entries.delete(entry.id));
  storedOperations
    .filter((operation) => operation.hospitalId === String(hospitalId))
    .forEach((operation) => operations.delete(operation.operationId));
  await transactionComplete(transaction);
  announceChange();
}
