import { ReactNode, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LucideIcon } from 'lucide-react';
import { Role, useAuth } from './auth';
import {
  IconOverview, IconOrders, IconInventory, IconBookings,
  IconReports, IconStaff, IconBar, IconLogout,
  IconKitchen, IconExpenses, IconFinance, IconPremises, IconMenu, IconBell,
} from './Icons';
import { api } from './api';

type NavItem = { to: string; label: string; Icon: LucideIcon };

function useUnreadCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    async function load() {
      try {
        const notifs = await api<{ read_at: string | null }[]>('/notifications');
        setCount(notifs.filter(n => !n.read_at).length);
      } catch {}
    }
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);
  return count;
}

function SalesNotifLink() {
  const unread = useUnreadCount();
  return (
    <NavLink to="/notifications"
      className={({ isActive }) =>
        `flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm transition ${isActive ? 'bg-white font-medium text-neutral-900' : 'hover:bg-white/10'}`}
    >
      <IconBell size={16} />
      Notifications
      {unread > 0 && (
        <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </NavLink>
  );
}

const NAV: Record<Role, NavItem[]> = {
  SYSTEM_ADMIN: [
    { to: '/', label: 'Overview', Icon: IconOverview },
    { to: '/staff', label: 'Managers', Icon: IconStaff },
  ],
  MANAGER: [
    { to: '/', label: 'Overview', Icon: IconOverview },
    { to: '/reservations', label: 'Reservations', Icon: IconOrders },
    { to: '/inventory', label: 'Inventory', Icon: IconInventory },
    { to: '/premises', label: 'Premises', Icon: IconPremises },
    { to: '/menu', label: 'Menu', Icon: IconMenu },
    { to: '/bookings', label: 'Bookings', Icon: IconBookings },
    { to: '/expenses', label: 'Expenses', Icon: IconExpenses },
    { to: '/requisitions', label: 'Requisitions', Icon: IconExpenses },
    { to: '/financial-reports', label: 'Finance', Icon: IconFinance },
    { to: '/reports', label: 'Reports', Icon: IconReports },
    { to: '/staff', label: 'Staff', Icon: IconStaff },
  ],
  RECEPTION: [
    { to: '/', label: 'Overview', Icon: IconOverview },
    { to: '/reservations', label: 'Reservations', Icon: IconOrders },
    { to: '/bookings', label: 'Booking', Icon: IconBookings },
    { to: '/reports', label: 'My Reports', Icon: IconReports },
    { to: '/expenses', label: 'Expenses', Icon: IconExpenses },
    { to: '/requisitions', label: 'Requisitions', Icon: IconExpenses },
  ],
  SALES: [
    { to: '/', label: 'Overview', Icon: IconOverview },
    { to: '/orders', label: 'Bar & Restaurant', Icon: IconBar },
    { to: '/reports', label: 'My Reports', Icon: IconReports },
    { to: '/expenses', label: 'Requisitions', Icon: IconExpenses },
  ],
  KITCHEN: [
    { to: '/', label: 'Overview', Icon: IconOverview },
    { to: '/kitchen', label: 'Kitchen', Icon: IconKitchen },
    { to: '/inventory', label: 'Inventory', Icon: IconInventory },
    { to: '/expenses', label: 'Requisitions', Icon: IconExpenses },
  ],
  STORE_MANAGER: [
    { to: '/', label: 'Overview', Icon: IconOverview },
    { to: '/inventory', label: 'Inventory', Icon: IconInventory },
    { to: '/expenses', label: 'Requisitions', Icon: IconExpenses },
  ],
};

const ROLE_NAME: Record<Role, string> = {
  SYSTEM_ADMIN: 'System Admin', MANAGER: 'Manager', RECEPTION: 'Reception', SALES: 'Sales', KITCHEN: 'Kitchen', STORE_MANAGER: 'Store Manager',
};

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="no-print flex shrink-0 flex-col bg-[#14171c] p-4 text-neutral-300 md:sticky md:top-0 md:h-screen md:w-60">
        <div className="mb-2 px-2 md:mb-8">
          <p className="truncate text-lg font-semibold text-white">{user.businessName || 'Business System'}</p>
          <p className="text-xs text-neutral-400">{ROLE_NAME[user.role]}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {NAV[user.role].map((n) => (
            <NavLink
              key={n.to} to={n.to} end={n.to === '/'}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm transition ${isActive ? 'bg-white font-medium text-neutral-900' : 'hover:bg-white/10'}`}
            >
              <n.Icon size={16} />{n.label}
            </NavLink>
          ))}
          {user.role === 'SALES' && <SalesNotifLink />}
          {user.role === 'KITCHEN' && <SalesNotifLink />}
          {user.role === 'STORE_MANAGER' && <SalesNotifLink />}
        </nav>
        <div className="mt-3 border-t border-white/10 pt-3 md:mt-auto">
          <p className="truncate px-2 text-sm text-white">{user.name}</p>
          <button onClick={logout} className="mt-1 flex items-center gap-2 rounded-full px-2 py-1 text-sm text-neutral-400 hover:text-white">
            <IconLogout size={14} /> Log out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
