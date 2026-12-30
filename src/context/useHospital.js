import { useContext } from 'react';
import { HospitalContext } from './HospitalContext';

export function useHospital() {
  const context = useContext(HospitalContext);
  if (!context) {
    throw new Error('useHospital must be used within HospitalProvider');
  }
  return context;
}
