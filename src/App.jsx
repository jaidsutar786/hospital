import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import MainLayout from './components/MainLayout';
import GuestRoute from './components/GuestRoute';
import ProtectedRoute from './components/ProtectedRoute';
import RequireHospitalRole from './components/RequireHospitalRole';
import Dashboard from './pages/Dashboard';
import ForgotPassword from './pages/ForgotPassword';
import HospitalRegistration from './pages/HospitalRegistration';
import HospitalSelector from './pages/HospitalSelector';
import InvitationActivation from './pages/InvitationActivation';
import PlatformDashboard from './pages/PlatformDashboard';
import PlatformHospitals from './pages/PlatformHospitals';
import PlatformUsers from './pages/PlatformUsers';
import Login from './pages/Login';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import CreateStaff from './pages/CreateStaff';
import Staff from './pages/Staff';
import Patients from './pages/Patients';
import PatientDetails from './pages/PatientDetails';
import PatientForm from './pages/PatientForm';
import Visits from './pages/Visits';
import VisitForm from './pages/VisitForm';
import VisitDetails from './pages/VisitDetails';
import { AuthProvider } from './context/AuthProvider';
import { HospitalProvider } from './context/HospitalProvider';
import { ThemeProvider } from './context/ThemeProvider';

function ProtectedLayout() {
  return (
    <HospitalProvider>
      <MainLayout>
        <Outlet />
      </MainLayout>
    </HospitalProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
            <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/activate-invitation" element={<InvitationActivation />} />

            <Route element={<ProtectedRoute><ProtectedLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/hospital-registration" element={<HospitalRegistration />} />
              <Route path="/select-hospital" element={<HospitalSelector />} />
              <Route
                path="/staff"
                element={(
                  <RequireHospitalRole roles={['hospital_admin']}>
                    <Staff />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/staff/create"
                element={(
                  <RequireHospitalRole roles={['hospital_admin']}>
                    <CreateStaff />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/patients"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'doctor', 'receptionist']}>
                    <Patients />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/patients/new"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'receptionist']}>
                    <Patients />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/patients/:patientId/edit"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'receptionist']}>
                    <PatientForm />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/patients/:patientId"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'doctor', 'receptionist']}>
                    <PatientDetails />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/visits"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'doctor', 'receptionist']}>
                    <Visits />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/visits/new"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'receptionist']}>
                    <VisitForm />
                  </RequireHospitalRole>
                )}
              />
              <Route
                path="/visits/:visitId"
                element={(
                  <RequireHospitalRole roles={['hospital_admin', 'doctor', 'receptionist']}>
                    <VisitDetails />
                  </RequireHospitalRole>
                )}
              />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={['platform_admin']}><ProtectedLayout /></ProtectedRoute>}>
              <Route path="/platform-admin" element={<PlatformDashboard />} />
              <Route path="/platform-admin/hospitals" element={<PlatformHospitals />} />
              <Route path="/platform-admin/users" element={<PlatformUsers />} />
            </Route>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
