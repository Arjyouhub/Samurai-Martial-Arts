import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  CalendarCheck2,
  CreditCard,
  Bell,
  BellRing,
  CheckCheck,
  FileBarChart2,
  TableProperties,
  Wallet,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  KeyRound,
  UserCog,
  Terminal,
  Cpu,
  Database,
  Smartphone,
  Ban,
  ShieldAlert,
} from 'lucide-react';
import api from '../api/client';
import SamuraiEmblem from './SamuraiEmblem';
import PasswordModal from './PasswordModal';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, hideFor: ['developer'] },
  { to: '/admission', label: 'Student Admission', icon: UserPlus, hideFor: ['developer'] },
  { to: '/students', label: 'Students', icon: Users, hideFor: ['developer'] },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck2, hideFor: ['developer'] },
  { to: '/fees', label: 'Fee Collection', icon: CreditCard, hideFor: ['developer'] },
  { to: '/fees?tab=reminders', label: 'Fee Reminders', icon: BellRing, isSubItem: true, hideFor: ['developer'] },
  { to: '/reports', label: 'Reports & Export', icon: FileBarChart2, hideFor: ['developer'] },
  { to: '/reports?tab=staff-salary', label: 'Staff Salary Sheet', icon: TableProperties, isSubItem: true, hideFor: ['developer'] },
  { to: '/reports?tab=ledger', label: 'Expenses & Petty Cash', icon: Wallet, isSubItem: true, hideFor: ['developer'] },
  { to: '/super-admin', label: 'Super Admin', icon: UserCog, roles: ['superadmin'] },
  { to: '/developer', label: 'Developer Console', icon: Terminal, roles: ['developer'] },
  { to: '/developer?section=telemetry', label: 'RAM & Server', icon: Cpu, isSubItem: true, roles: ['developer'] },
  { to: '/developer?section=database', label: 'Database Activity', icon: Database, isSubItem: true, roles: ['developer'] },
  { to: '/developer?section=sessions', label: 'Logged-In Devices', icon: Smartphone, isSubItem: true, roles: ['developer'] },
  { to: '/developer?section=lockdown', label: 'IP Block & Lockdown', icon: Ban, isSubItem: true, roles: ['developer'] },
  { to: '/developer?section=events', label: 'Security Events', icon: ShieldAlert, isSubItem: true, roles: ['developer'] },
  { to: '/developer?section=notifications', label: 'Notifications', icon: Bell, isSubItem: true, roles: ['developer'] },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fetchNotifications = useCallback(async () => {
    if (!admin || admin.role === 'developer') return;
    try {
      const { data } = await api.get('/auth/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent
    }
  }, [admin]);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  const handleOpenNotifications = async () => {
    setNotifOpen(true);
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length > 0) {
      await Promise.all(
        unread.map((n) => api.post(`/auth/notifications/${n._id}/read`).catch(() => {}))
      );
      fetchNotifications();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-obsidian-950 text-zinc-100">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 flex-col border-r border-zinc-800/80 bg-obsidian-900/95 backdrop-blur-xl transition-transform duration-300 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-4">
          <div className="flex min-w-0 flex-1 items-center">
            <SamuraiEmblem className="h-auto w-52 max-w-full" />
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
          {navItems
            .filter(
              (item) =>
                (!item.roles || item.roles.includes(admin?.role)) &&
                (!item.hideFor || !item.hideFor.includes(admin?.role))
            )
            .map((item) => {
            const Icon = item.icon;
            const isRemindersRoute =
              location.pathname === '/fees' && location.search.includes('tab=reminders');
            const isSalaryRoute =
              location.pathname === '/reports' && location.search.includes('tab=staff-salary');
            const isLedgerRoute =
              location.pathname === '/reports' && location.search.includes('tab=ledger');
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => {
                  const active =
                    item.to === '/fees?tab=reminders'
                      ? isRemindersRoute
                      : item.to === '/fees'
                      ? isActive && !isRemindersRoute
                      : item.to === '/reports?tab=staff-salary'
                      ? isSalaryRoute
                      : item.to === '/reports?tab=ledger'
                      ? isLedgerRoute
                      : item.to === '/reports'
                      ? isActive && !isSalaryRoute && !isLedgerRoute
                      : isActive;
                  return `group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                    item.isSubItem ? 'ml-4 py-2.5 text-xs' : ''
                  } ${
                    active
                      ? 'border border-gold-500/35 bg-gradient-to-r from-gold-500/15 via-gold-500/5 to-transparent text-gold-300 shadow-gold-sm'
                      : 'border border-transparent text-zinc-400 hover:border-zinc-800 hover:bg-obsidian-800/70 hover:text-zinc-100'
                  }`;
                }}
              >
                <Icon className={`${item.isSubItem ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 transition-transform duration-200 group-hover:scale-105`} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Admin Footer */}
        <div className="border-t border-zinc-800/80 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-obsidian-800/80 px-3 py-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-500/15 text-gold-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-100">
                {admin?.name || 'Sensei Admin'}
              </p>
              <p className="truncate text-xs text-zinc-400">{admin?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {admin?.role !== 'developer' && (
              <button
                onClick={handleOpenNotifications}
                className="relative rounded-xl border border-zinc-800 bg-obsidian-900 p-2 text-zinc-300 transition hover:border-gold-500/40 hover:text-gold-300"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={() => setPwOpen(true)}
              className="flex items-center justify-center rounded-xl border border-zinc-800 bg-obsidian-950 px-3 py-2.5 text-zinc-300 transition hover:border-gold-500/40 hover:text-gold-300"
              title="Change Password"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-obsidian-950 px-3 py-2.5 text-sm font-semibold text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
        {/* Top Mobile/Desktop Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-zinc-800/80 bg-obsidian-950/85 px-3 py-3 backdrop-blur-md sm:px-4 sm:py-3.5 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 rounded-xl border border-zinc-800 bg-obsidian-800 p-2 text-zinc-200 hover:border-gold-500/40 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-medium uppercase tracking-wider text-gold-500/90 sm:text-xs sm:tracking-widest">
                Samurai Martial Arts Academy
              </p>
              <p className="truncate text-[11px] text-zinc-400 sm:text-xs">Abu Dhabi Management Portal</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-300 sm:inline-flex">
              {new Date().toLocaleDateString('en-AE', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            {admin?.role !== 'developer' && (
              <button
                onClick={handleOpenNotifications}
                className="relative rounded-xl border border-zinc-800 bg-obsidian-900 p-2 text-zinc-300 transition hover:border-gold-500/40 hover:text-gold-300"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={() => setPwOpen(true)}
              className="rounded-xl border border-zinc-800 bg-obsidian-900 p-2 text-zinc-300 transition hover:border-gold-500/40 hover:text-gold-300 lg:hidden"
              title="Change Password"
              aria-label="Change Password"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-obsidian-900 px-2.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 sm:px-3"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden xs:inline sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-3 py-4 sm:px-4 sm:py-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
      <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />

      {notifOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-4">
            <div className="samurai-card my-auto w-full max-w-lg p-5 sm:p-6 animate-fade-up">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-gold-400" />
                  <h3 className="font-display text-base font-bold text-zinc-100 sm:text-lg">
                    Developer Notifications
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {notifications.length === 0 ? (
                  <p className="py-8 text-center text-xs text-zinc-500">
                    No notifications at this time.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n._id}
                      className={`rounded-xl border p-3.5 text-xs ${
                        n.priority === 'urgent'
                          ? 'border-rose-500/40 bg-rose-500/10'
                          : 'border-zinc-800 bg-obsidian-950/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-zinc-100">{n.title}</p>
                        {n.priority === 'urgent' && (
                          <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                            Urgent
                          </span>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-zinc-300">{n.message}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-500">
                        <span>From: {n.createdByName}</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCheck className="h-3 w-3" />
                          {new Date(n.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
