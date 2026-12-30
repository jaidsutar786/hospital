import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { HospitalContext } from './HospitalContext';

export function HospitalProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [memberships, setMemberships] = useState([]);
  const [selectedMembership, setSelectedMembership] = useState(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [loadError, setLoadError] = useState('');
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
    const { data } = await api.post('/hospitals/select/', { hospital_id: hospitalId });
    window.sessionStorage.setItem('medirecord-hospital-id', data.hospital_id);
    const selected = { ...membership, ...data, active: true };
    setSelectedMembership(selected);
    return selected;
  }, [visibleMemberships]);

  const clearHospital = useCallback(() => {
    window.sessionStorage.removeItem('medirecord-hospital-id');
    setSelectedMembership(null);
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
        const activeMemberships = data.filter((item) => item.active);
        setMemberships(data);
        setLoadError('');
        const storedId = window.sessionStorage.getItem('medirecord-hospital-id');
        const preferred = activeMemberships.length === 1
          ? activeMemberships[0]
          : activeMemberships.find((item) => item.hospital_id === storedId);
        if (preferred) {
          const { data: selected } = await api.post('/hospitals/select/', {
            hospital_id: preferred.hospital_id,
          });
          window.sessionStorage.setItem('medirecord-hospital-id', selected.hospital_id);
          if (active) setSelectedMembership({ ...preferred, ...selected, active: true });
        } else {
          window.sessionStorage.removeItem('medirecord-hospital-id');
          if (active && activeMemberships.length > 1) {
            navigate('/select-hospital', { replace: true });
          }
        }
      })
      .catch(() => {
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
  }, [user, navigate]);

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
