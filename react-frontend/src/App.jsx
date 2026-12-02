import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AuthProvider, { useAuth } from './context/AuthProvider';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import DriverRegister from './pages/DriverRegister';
import Dashboard from './pages/Dashboard';
import CashierDashboard from './pages/CashierDashboard';
import DriverPortal from './pages/DriverPortal';
import Drivers from './pages/Drivers';
import AddDriver from './pages/AddDriver';
import EditDriver from './pages/EditDriver';
import DriverDetails from './pages/DriverDetails';
import Officers from './pages/Officers';
import Tickets from './pages/Tickets';
import Notifications from './pages/Notifications';
import Announcements from './pages/Announcements';
import Reports from './pages/Reports';
import MlInsights from './pages/MlInsights';
import Settings from './pages/Settings';

function HomeRedirect() {
  const { user } = useAuth();
  if (user?.role === 'cashier') return <Navigate to="/cashier" replace />;
  if (user?.role === 'driver' || user?.role === 'officer') return <Navigate to="/driver-portal" replace />;
  return <Dashboard />;
}

function CashierOnlyRoute() {
  const { user } = useAuth();
  if (user?.role !== 'cashier') return <Navigate to="/" replace />;
  return <CashierDashboard />;
}

function Layout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-shell">
        <Navbar />
        <main className="content"><Outlet /></main>
        <footer className="main-footer">TrafficGuard <span>Bongabong Municipal Traffic Management Office</span></footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<DriverRegister />} />
          <Route path="/mobile/*" element={<Navigate to="/login" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<HomeRedirect />} />
              <Route path="cashier" element={<CashierOnlyRoute />} />
              <Route path="driver-portal" element={<DriverPortal />} />
              <Route path="announcements" element={<Announcements />} />
              <Route path="drivers" element={<Drivers />} />
              <Route path="drivers/:id" element={<DriverDetails />} />
              <Route path="drivers/new" element={<AddDriver />} />
              <Route path="drivers/:id/edit" element={<EditDriver />} />
              <Route path="officers" element={<Officers />} />
              <Route path="tickets" element={<Tickets />} />
              <Route path="history" element={<Tickets history />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="reports" element={<Reports />} />
              <Route path="ml-insights" element={<MlInsights />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>
          <Route path="*" element={<div className="empty"><h1>Page not found</h1><Link to="/">Return to overview</Link></div>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
