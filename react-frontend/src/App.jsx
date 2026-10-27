import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router-dom';
import AuthProvider from './context/AuthProvider';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Drivers from './pages/Drivers';
import AddDriver from './pages/AddDriver';
import EditDriver from './pages/EditDriver';
import DriverDetails from './pages/DriverDetails';
import Officers from './pages/Officers';
import Tickets from './pages/Tickets';
import Notifications from './pages/Notifications';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import OfficerApp from './mobile/OfficerApp';

function Layout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-shell">
        <Navbar />
        <main className="content">
          <Outlet />
        </main>
        <footer className="main-footer">
          TrafficGuard • Bongabong Municipal Traffic Management Office
          <span>Official Enforcement Portal • Republic of the Philippines</span>
        </footer>
      </div>
    </div>
  );
}

function AdminApp() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="drivers" element={<Drivers />} />
            <Route path="drivers/:id" element={<DriverDetails />} />
            <Route path="drivers/new" element={<AddDriver />} />
            <Route path="drivers/:id/edit" element={<EditDriver />} />
            <Route path="officers" element={<Officers />} />
            <Route path="tickets" element={<Tickets />} />
            <Route path="history" element={<Tickets history />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Route>
        <Route
          path="*"
          element={
            <div className="empty" style={{ margin: '80px auto', maxWidth: '480px' }}>
              <h1>Page Not Found</h1>
              <p className="muted">The requested page does not exist or has been relocated.</p>
              <Link className="button primary" to="/">
                Return to Operations Dashboard
              </Link>
            </div>
          }
        />
      </Routes>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/mobile/*" element={<OfficerApp />} />
        <Route path="*" element={<AdminApp />} />
      </Routes>
    </BrowserRouter>
  );
}
