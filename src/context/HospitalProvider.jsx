import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { HospitalContext } from './HospitalContext';
import {
  clearHospitalOfflineData,
  clearOfflineData,
  getOfflineMemberships,
  saveHospitalMemberships,
} from '../services/offlineStore';

function reportOfflineStorageError(error) {
  window.dispatchEvent(new CustomEvent('medirecord-offline-error', {
    detail: error.message || 'Protected offline access is unavailable on this device.',
  }));
}

export function HospitalProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [memberships, setMemberships] = useState([]);
  const [selectedMembership, setSelectedMembership] = useState(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [connectionVersion, setConnectionVersion] = useState(0);
  const loading = Boolean(user && !user.is_superuser && loadedUserId !== user.id);
  const currentUserLoaded = Boolean(user && !user.is_superuser && loadedUserId === user.id);
  const visibleMemberships = useMemo(
    () => (currentUserLoaded ? memberships : []),
    [currentUserLoaded, memberships],
  );
  const visibleSelection = currentUserLoaded ? selectedMembership : null;

  const selectHospital = useCallback(async (hospitalId) => {
    const membership = visibleMemberships.find((item) => item.hospital_id === hospitalId && item.active);
    if (!membership) {
      throw new Error('You do not have active access to that hospital.');
    }
    let data;
    if (window.navigator.onLine) {
      try {
        ({ data } = await api.post('/hospitals/select/', { hospital_id: hospitalId }));
      } catch (error) {
        if (error.response) throw error;
        data = { hospital_id: hospitalId };
      }
    } else {
      data = { hospital_id: hospitalId };
    }
    window.sessionStorage.setItem('medirecord-hospital-id', data.hospital_id);
    const selected = { ...membership, ...data, active: true };
    setSelectedMembership(selected);
    try {
      await saveHospitalMemberships(user, visibleMemberships, selected.hospital_id);
    } catch (error) {
      reportOfflineStorageError(error);
    }
    return selected;
  }, [user, visibleMemberships]);

  const clearHospital = useCallback(() => {
    window.sessionStorage.removeItem('medirecord-hospital-id');
    setSelectedMembership(null);
  }, []);

  useEffect(() => {
    const refreshAccess = () => setConnectionVersion((version) => version + 1);
    window.addEventListener('online', refreshAccess);
    return () => window.removeEventListener('online', refreshAccess);
  }, []);

  useEffect(() => {
    let active = true;
    if (!user || user.is_superuser) {
      window.sessionStorage.removeItem('medirecord-hospital-id');
      return () => { active = false; };
    }

    api.get('/hospitals/my-memberships/')
      .then(async ({ data }) => {
        if (!active) return;
        let previous = null;
        try {
          previous = await getOfflineMemberships(user.id);
        } catch (error) {
          reportOfflineStorageError(error);
        }
        for (const oldMembership of previous?.memberships || []) {
          const currentMembership = data.find(
            (item) => item.hospital_id === oldMembership.hospital_id && item.active,
          );
          const previousRoles = [...(oldMembership.roles || [])].sort().join('|');
          const currentRoles = [...(currentMembership?.roles || [])].sort().join('|');
          if (
            oldMembership.active
            && (!currentMembership || previousRoles !== currentRoles)
          ) {
            await clearHospitalOfflineData(oldMembership.hospital_id);
          }
        }
        const activeMemberships = data.filter((item) => item.active);
        setMemberships(data);
        setLoadError('');
        const storedId = window.sessionStorage.getItem('medirecord-hospital-id');
        const preferred = activeMemberships.length === 1
          ? activeMemberships[0]
          : activeMemberships.find((item) => item.hospital_id === storedId);
        try {
          await saveHospitalMemberships(user, data, preferred?.hospital_id || null);
        } catch (error) {
          reportOfflineStorageError(error);
        }
        if (preferred) {
          let selected;
          try {
            ({ data: selected } = await api.post('/hospitals/select/', {
              hospital_id: preferred.hospital_id,
            }));
          } catch (error) {
            if (error.response) throw error;
            selected = { hospital_id: preferred.hospital_id };
          }
          window.sessionStorage.setItem('medirecord-hospital-id', selected.hospital_id);
          if (active) setSelectedMembership({ ...preferred, ...selected, active: true });
        } else {
          window.sessionStorage.removeItem('medirecord-hospital-id');
          if (active && activeMemberships.length > 1) {
            navigate('/select-hospital', { replace: true });
          }
        }
      })
      .catch(async (error) => {
        if (!error.response) {
          try {
            const cached = await getOfflineMemberships(user.id);
            if (active && cached) {
              const activeMemberships = cached.memberships.filter((item) => item.active);
              setMemberships(cached.memberships);
              setLoadError('');
              const selectedId = window.sessionStorage.getItem('medirecord-hospital-id')
                || cached.selectedHospitalId;
              const selected = activeMemberships.find((item) => item.hospital_id === selectedId);
              if (selected) {
                window.sessionStorage.setItem('medirecord-hospital-id', selected.hospital_id);
                setSelectedMembership(selected);
              } else {
                window.sessionStorage.removeItem('medirecord-hospital-id');
                setSelectedMembership(null);
              }
              return;
            }
          } catch {
            if (active) {
              setMemberships([]);
              setSelectedMembership(null);
              setLoadError('Protected offline access could not be opened on this device.');
            }
            return;
          }
        }
        if (error.response?.status === 401 || error.response?.status === 403) {
          await clearOfflineData();
          window.dispatchEvent(new Event('medirecord-access-revoked'));
        }
        if (active) {
          setMemberships([]);
          setSelectedMembership(null);
          window.sessionStorage.removeItem('medirecord-hospital-id');
          setLoadError('Unable to load hospital access. Please refresh and try again.');
        }
      })
      .finally(() => {
        if (active) setLoadedUserId(user.id);
      });

    return () => { active = false; };
  }, [user, navigate, connectionVersion]);

  const value = useMemo(() => ({
    memberships: visibleMemberships,
    activeMemberships: visibleMemberships.filter((item) => item.active),
    selectedMembership: visibleSelection,
    loading,
    loadError: currentUserLoaded ? loadError : '',
    selectHospital,
    clearHospital,
  }), [
    visibleMemberships,
    visibleSelection,
    loading,
    currentUserLoaded,
    loadError,
    selectHospital,
    clearHospital,
  ]);

  return <HospitalContext.Provider value={value}>{children}</HospitalContext.Provider>;
}
