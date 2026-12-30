import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/useHospital';
import {
  getLastSync,
  getOfflineOperations,
} from '../services/offlineStore';
import {
  resolveConflictWithServer,
  syncOfflineOperations,
} from '../services/offlineSync';

function operationLabel(type) {
  return ({
    create_patient: 'Patient registration',
    update_patient: 'Patient update',
    create_visit: 'Visit creation',
    update_visit: 'Visit update',
  })[type] || 'Record update';
}

function formattedSyncTime(value) {
  if (!value) return 'Not synced yet';
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export default function OfflineSyncBar() {
  const { user } = useAuth();
  const { selectedMembership } = useHospital();
  const [online, setOnline] = useState(window.navigator.onLine);
  const [operations, setOperations] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const syncing = useRef(false);
  const hospitalId = selectedMembership?.hospital_id;
  const userId = user?.id;

  const refresh = useCallback(async () => {
    if (!userId || !hospitalId) {
      setOperations([]);
      setLastSync(null);
      return;
    }
    try {
      const [queue, timestamp] = await Promise.all([
        getOfflineOperations(userId, hospitalId),
        getLastSync(userId, hospitalId),
      ]);
      setOperations(queue);
      setLastSync(timestamp);
      setError('');
    } catch (storageError) {
      setError(storageError.message || 'Offline status could not be loaded.');
    }
  }, [hospitalId, userId]);

  const runSync = useCallback(async (retryFailed) => {
    if (!userId || !hospitalId || syncing.current) return;
    if (!window.navigator.onLine) {
      setError('There is no internet connection.');
      return;
    }
    syncing.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await syncOfflineOperations({
        userId,
        hospitalId,
        retryFailed,
        onProgress: setProgress,
      });
      if (result.completed || result.failed) {
        setNotice(`Sync finished: ${result.completed} saved, ${result.failed} need attention.`);
      } else {
        setNotice('Everything is up to date.');
      }
    } catch (syncError) {
      setError(syncError.message || 'Synchronization could not be completed.');
    } finally {
      syncing.current = false;
      setBusy(false);
      setProgress(null);
      await refresh();
    }
  }, [hospitalId, refresh, userId]);

  useEffect(() => {
    const updateConnection = () => setOnline(window.navigator.onLine);
    const onDataChange = () => { refresh(); };
    const onOfflineError = (event) => setError(event.detail || 'Protected offline storage is unavailable.');
    const onAccessRevoked = () => {
      setError('Hospital access changed. Protected offline data was cleared; reconnect and sign in again.');
      window.sessionStorage.removeItem('medirecord-hospital-id');
    };
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    window.addEventListener('medirecord-offline-change', onDataChange);
    window.addEventListener('medirecord-offline-error', onOfflineError);
    window.addEventListener('medirecord-access-revoked', onAccessRevoked);
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
      window.removeEventListener('medirecord-offline-change', onDataChange);
      window.removeEventListener('medirecord-offline-error', onOfflineError);
      window.removeEventListener('medirecord-access-revoked', onAccessRevoked);
    };
  }, [refresh]);

  useEffect(() => {
    const timer = window.setTimeout(() => refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    if (!online || busy || !operations.some((operation) => operation.status === 'pending')) return;
    const timer = window.setTimeout(() => runSync(false), 0);
    return () => window.clearTimeout(timer);
  }, [busy, online, operations, runSync]);

  const pendingCount = operations.filter(
    (operation) => ['pending', 'syncing'].includes(operation.status),
  ).length;
  const failedOperations = operations.filter((operation) => operation.status === 'failed');
  const currentRoles = selectedMembership?.roles || [];
  const hasOfflinePermission = currentRoles.some((role) => (
    ['hospital_admin', 'doctor', 'receptionist'].includes(role)
  ));
  if (!user || !selectedMembership || !hasOfflinePermission) return null;

  const resolveConflict = async (operation) => {
    try {
      await resolveConflictWithServer(operation, {
        userId: String(user.id),
        hospitalId,
      });
      setNotice('The latest server version is now on this device. Your pending edit was discarded.');
      await refresh();
    } catch (resolutionError) {
      setError(resolutionError.message || 'The conflict could not be resolved.');
    }
  };

  return (
    <section className="offline-sync-bar" aria-label="Connection and synchronization status">
      <div className="offline-sync-summary" aria-live="polite">
        <span className={`offline-connection ${online ? 'is-online' : 'is-offline'}`}>
          {online ? <Cloud size={15} aria-hidden="true" /> : <CloudOff size={15} aria-hidden="true" />}
          {online ? 'Online: Connected' : 'Offline: No Internet Connection'}
        </span>
        <span>Pending Sync: {pendingCount} {pendingCount === 1 ? 'record' : 'records'}</span>
        <span>Last Sync: {formattedSyncTime(lastSync)}</span>
        <button
          className="offline-sync-button"
          type="button"
          onClick={() => runSync(true)}
          disabled={!online || busy || (pendingCount === 0 && failedOperations.length === 0)}
        >
          <RefreshCw size={14} aria-hidden="true" className={busy ? 'is-spinning' : ''} />
          {busy ? 'Syncing…' : 'Sync Now'}
        </button>
      </div>
      {busy && progress && (
        <div className="offline-sync-progress">
          <progress value={progress.current} max={Math.max(progress.total, 1)} />
          <span>
            Syncing {progress.current} of {progress.total}
            {progress.operationType ? ` · ${operationLabel(progress.operationType)}` : ''}
          </span>
        </div>
      )}
      {failedOperations.length > 0 && (
        <div className="offline-sync-alert" role="status">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{failedOperations.length} synchronization {failedOperations.length === 1 ? 'operation needs' : 'operations need'} attention.</span>
          <ul>
            {failedOperations.slice(0, 3).map((operation) => (
              <li key={operation.operationId}>
                {operationLabel(operation.operationType)}: {operation.lastError || 'Not synchronized.'}
                {operation.hasConflict && (
                  <button type="button" onClick={() => resolveConflict(operation)}>
                    Use server version
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {(notice || error) && (
        <p className={error ? 'offline-sync-message is-error' : 'offline-sync-message'} role="status">
          {error ? <AlertTriangle size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
          {error || notice}
        </p>
      )}
    </section>
  );
}
