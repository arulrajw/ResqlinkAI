/**
 * Routing for the whole network.
 *
 * ONE frontend serves all three dashboards. The role decides which shell and
 * which routes are available:
 *
 *    http://<LAN-IP>:5173/citizen/dashboard
 *    http://<LAN-IP>:5173/driver/dashboard
 *    http://<LAN-IP>:5173/hospital/dashboard
 */

import type { ReactElement, ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import Toasts from './components/Toasts';
import CitizenShell from './components/shells/CitizenShell';
import DriverShell from './components/shells/DriverShell';
import HospitalShell from './components/shells/HospitalShell';
import useRealtime from './hooks/useRealtime';
import { useStore } from './store/useStore';

// Public
import Landing from './pages/Landing';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import AIAssistant from './components/AIAssistant';
import AnonymousRequest from './pages/anonymous/AnonymousRequest';
import AnonymousTracking from './pages/anonymous/AnonymousTracking';

// Citizen
import CitizenDashboard from './pages/citizen/Dashboard';
import CitizenNearbyAmbulances from './pages/citizen/NearbyAmbulances';
import CitizenHistory from './pages/citizen/History';
import CitizenLiveTracking from './pages/citizen/LiveTracking';
import CitizenPatientForm from './pages/citizen/PatientForm';
import CitizenProfile from './pages/citizen/Profile';
import CitizenSavedPatients from './pages/citizen/SavedPatients';

// Driver
import DriverActiveTrip from './pages/driver/ActiveTrip';
import DriverDashboard from './pages/driver/Dashboard';
import DriverHistory from './pages/driver/History';
import DriverLiveLocation from './pages/driver/LiveLocation';
import DriverProfile from './pages/driver/Profile';
import DriverRequests from './pages/driver/Requests';
import DriverNearbyHospitals from './pages/driver/NearbyHospitals';

// Hospital
import HospitalDashboard from './pages/hospital/Dashboard';
import HospitalEmergencyManagement from './pages/hospital/EmergencyManagement';
import HospitalHistory from './pages/hospital/History';
import HospitalIncoming from './pages/hospital/Incoming';
import HospitalPatients from './pages/hospital/Patients';
import HospitalTracking from './pages/hospital/Tracking';

// Shared
import Settings from './pages/shared/Settings';

type Role = 'citizen' | 'driver' | 'hospital';

const SHELLS: Record<Role, (props: { children: ReactNode }) => ReactElement> = {
  citizen: CitizenShell,
  driver: DriverShell,
  hospital: HospitalShell,
};

/**
 * Guards a route by role and wraps the page in that role's chrome. A user who
 * lands on the wrong role's URL is sent to their own dashboard rather than
 * being bounced to the landing page.
 */
function Protected({ role, children }: { role: Role; children: ReactNode }) {
  const user = useStore((s) => s.user);
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={`/${user.role}/dashboard`} replace />;

  const Shell = SHELLS[role];
  return <Shell>{children}</Shell>;
}

/** Sends a signed-in user to their dashboard, everyone else to the landing page. */
function RootRedirect() {
  const user = useStore((s) => s.user);
  if (user) return <Navigate to={`/${user.role}/dashboard`} replace />;
  return <Landing />;
}

/**
 * One WebSocket per browser tab, mounted above the routes so the connection
 * survives navigation between pages.
 */
function RealtimeProvider({ children }: { children: ReactNode }) {
  useRealtime();
  return <>{children}</>;
}

function AIAssistantWrapper() {
  const user = useStore((s) => s.user);
  if (!user) return null;
  return <AIAssistant />;
}

export default function App() {
  return (
    <BrowserRouter>
      <RealtimeProvider>
        <Toasts />
        <AIAssistantWrapper />

        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* ---------------- Anonymous Emergency System ---------------- */}
          <Route path="/anonymous-request" element={<AnonymousRequest />} />
          <Route path="/emergency-request" element={<AnonymousRequest />} />
          <Route path="/track" element={<AnonymousTracking />} />
          <Route path="/track/:trackingToken" element={<AnonymousTracking />} />

          {/* ---------------- Citizen ---------------- */}
          <Route path="/citizen/dashboard" element={<Protected role="citizen"><CitizenDashboard /></Protected>} />
          <Route path="/citizen/request" element={<Protected role="citizen"><CitizenPatientForm /></Protected>} />
          <Route path="/citizen/track" element={<Protected role="citizen"><CitizenLiveTracking /></Protected>} />
          <Route path="/citizen/history" element={<Protected role="citizen"><CitizenHistory /></Protected>} />
          <Route path="/citizen/patients" element={<Protected role="citizen"><CitizenSavedPatients /></Protected>} />
          <Route path="/citizen/ambulances" element={<Protected role="citizen"><CitizenNearbyAmbulances /></Protected>} />
          <Route path="/citizen/profile" element={<Protected role="citizen"><CitizenProfile /></Protected>} />
          <Route path="/citizen/settings" element={<Protected role="citizen"><Settings /></Protected>} />

          {/* Aliases for the paths the original sidebars used. */}
          <Route path="/citizen" element={<Navigate to="/citizen/dashboard" replace />} />
          <Route path="/citizen/request-ambulance" element={<Navigate to="/citizen/request" replace />} />
          <Route path="/citizen/track-ambulance" element={<Navigate to="/citizen/track" replace />} />
          <Route path="/citizen/saved-patients" element={<Navigate to="/citizen/patients" replace />} />
          <Route path="/citizen/ambulances" element={<Navigate to="/citizen/ambulances" replace />} />

          {/* ---------------- Driver ---------------- */}
          <Route path="/driver/dashboard" element={<Protected role="driver"><DriverDashboard /></Protected>} />
          <Route path="/driver/requests" element={<Protected role="driver"><DriverRequests /></Protected>} />
          <Route path="/driver/active" element={<Protected role="driver"><DriverActiveTrip /></Protected>} />
          <Route path="/driver/location" element={<Protected role="driver"><DriverLiveLocation /></Protected>} />
          <Route path="/driver/history" element={<Protected role="driver"><DriverHistory /></Protected>} />
          <Route path="/driver/hospitals" element={<Protected role="driver"><DriverNearbyHospitals /></Protected>} />
          <Route path="/driver/profile" element={<Protected role="driver"><DriverProfile /></Protected>} />
          <Route path="/driver/settings" element={<Protected role="driver"><Settings /></Protected>} />

          <Route path="/driver" element={<Navigate to="/driver/dashboard" replace />} />
          <Route path="/driver/emergency-requests" element={<Navigate to="/driver/requests" replace />} />
          <Route path="/driver/active-emergency" element={<Navigate to="/driver/active" replace />} />
          <Route path="/driver/live-gps" element={<Navigate to="/driver/location" replace />} />
          <Route path="/driver/trip-history" element={<Navigate to="/driver/history" replace />} />
          <Route path="/driver/earnings" element={<Navigate to="/driver/history" replace />} />

          {/* ---------------- Hospital ---------------- */}
          <Route path="/hospital/dashboard" element={<Protected role="hospital"><HospitalDashboard /></Protected>} />
          <Route path="/hospital/incoming" element={<Protected role="hospital"><HospitalIncoming /></Protected>} />
          <Route path="/hospital/tracking" element={<Protected role="hospital"><HospitalTracking /></Protected>} />
          <Route path="/hospital/patients" element={<Protected role="hospital"><HospitalPatients /></Protected>} />
          <Route path="/hospital/emergency" element={<Protected role="hospital"><HospitalEmergencyManagement /></Protected>} />
          <Route path="/hospital/history" element={<Protected role="hospital"><HospitalHistory /></Protected>} />
          <Route path="/hospital/settings" element={<Protected role="hospital"><Settings /></Protected>} />

          <Route path="/hospital" element={<Navigate to="/hospital/dashboard" replace />} />
          <Route path="/hospital/book" element={<Navigate to="/hospital/incoming" replace />} />
          <Route path="/hospital/appointments" element={<Navigate to="/hospital/incoming" replace />} />
          <Route path="/hospital/my-appointments" element={<Navigate to="/hospital/incoming" replace />} />
          <Route path="/hospital/records" element={<Navigate to="/hospital/patients" replace />} />
          <Route path="/hospital/doctors" element={<Navigate to="/hospital/emergency" replace />} />
          <Route path="/hospital/departments" element={<Navigate to="/hospital/emergency" replace />} />
          <Route path="/hospital/profile" element={<Navigate to="/hospital/settings" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </RealtimeProvider>
    </BrowserRouter>
  );
}
