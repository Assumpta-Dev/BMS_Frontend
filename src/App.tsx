import { Component, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './Layout';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Staff from './pages/Staff';
import Inventory from './pages/Inventory';
import Orders from './pages/Orders';
import Bookings from './pages/Bookings';
import Reports from './pages/Reports';
import Kitchen from './pages/Kitchen';
import Expenses from './pages/Expenses';
import Requisitions from './pages/Requisitions';
import FinancialReports from './pages/FinancialReports';
import Premises from './pages/Premises';
import Menu from './pages/Menu';

import Notifications from './pages/Notifications';
import Reservations from './pages/Reservations';

class ErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="card max-w-md space-y-3 text-center">
            <h2 className="text-lg font-semibold text-red-700">Something went wrong</h2>
            <p className="text-xs text-neutral-500">{this.state.error.message}</p>
            <div className="flex justify-center gap-2 pt-2">
              <button className="btn-light" onClick={() => window.location.reload()}>Reload</button>
              <button className="btn" onClick={() => { this.props.onReset(); this.setState({ error: null }); }}>Log out</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const { user, loading, logout } = useAuth();
  if (loading) return <p className="p-10 text-center text-neutral-500">Loading…</p>;
  if (!user) return <Routes><Route path="*" element={<Landing />} /></Routes>;

  const r = user.role;
  return (
    <ErrorBoundary onReset={logout}>
      <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        {(r === 'SYSTEM_ADMIN' || r === 'MANAGER') && <Route path="/staff" element={<Staff />} />}
        {r === 'MANAGER' && <Route path="/inventory" element={<Inventory />} />}
        {r === 'MANAGER' && <Route path="/premises" element={<Premises />} />}
        {r === 'MANAGER' && <Route path="/menu" element={<Menu />} />}
        {(r === 'MANAGER' || r === 'RECEPTION' || r === 'SALES' || r === 'KITCHEN' || r === 'STORE_MANAGER') && <Route path="/expenses" element={<Expenses />} />}
        {(r === 'MANAGER' || r === 'RECEPTION') && <Route path="/requisitions" element={<Requisitions />} />}
        {r === 'MANAGER' && <Route path="/financial-reports" element={<FinancialReports />} />}
        {(r === 'MANAGER' || r === 'RECEPTION') && <Route path="/reservations" element={<Reservations />} />}
        {(r === 'RECEPTION' || r === 'SALES') && <Route path="/orders" element={<Orders />} />}
        {(r === 'MANAGER' || r === 'RECEPTION') && <Route path="/bookings" element={<Bookings />} />}
        {(r === 'MANAGER' || r === 'RECEPTION' || r === 'SALES') && <Route path="/reports" element={<Reports />} />}
        {(r === 'MANAGER' || r === 'KITCHEN') && <Route path="/kitchen" element={<Kitchen />} />}
        {(r === 'MANAGER' || r === 'SALES' || r === 'KITCHEN' || r === 'STORE_MANAGER') && <Route path="/inventory" element={<Inventory />} />}
        {r !== 'SYSTEM_ADMIN' && <Route path="/notifications" element={<Notifications />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Layout>
    </ErrorBoundary>
  );
}
