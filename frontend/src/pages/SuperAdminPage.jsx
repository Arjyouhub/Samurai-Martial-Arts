import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SuperAdminPage() {
  const { admin: currentAdmin } = useAuth();
  const [tab, setTab] = useState('admins');

  // Admins state
  const [admins, setAdmins] = useState([]);
  const [loadingAdmins, setLoadingAdmins] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    role: 'admin',
  });

  // Password modal state
  const [pwTarget, setPwTarget] = useState(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  // Audit logs state
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [adminFilter, setAdminFilter] = useState('');
  const [targetFilter, setTargetFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [search, setSearch] = useState('');

  const fetchAdmins = useCallback(async () => {
    setLoadingAdmins(true);
    try {
      const { data } = await api.get('/admin-control/admins');
      setAdmins(data.admins || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load admins.');
    } finally {
      setLoadingAdmins(false);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const { data } = await api.get('/admin-control/audit-logs', {
        params: {
          adminId: adminFilter || undefined,
          targetType: targetFilter || undefined,
          action: actionFilter || undefined,
          search: search.trim() || undefined,
        },
      });
      setLogs(data.logs || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load audit logs.');
    } finally {
      setLoadingLogs(false);
    }
  }, [adminFilter, targetFilter, actionFilter, search]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  useEffect(() => {
    if (tab === 'audit') {
      fetchLogs();
    }
  }, [tab, fetchLogs]);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await api.post('/admin-control/admins', form);
      toast.success(data.message || 'Admin created.');
      setForm({ name: '', username: '', password: '', role: 'admin' });
      fetchAdmins();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create admin.');
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (target, role) => {
    try {
      const { data } = await api.put(`/admin-control/admins/${target._id}`, { role });
      toast.success(data.message);
      fetchAdmins();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update role.');
    }
  };

  const handleToggleBlock = async (target) => {
    const willBlock = !target.isBlocked;
    const blockedReason = willBlock
      ? window.prompt(`Reason for blocking ${target.name}:`, 'Suspended by Super Admin') ||
        'Suspended by Super Admin'
      : '';

    try {
      const { data } = await api.put(`/admin-control/admins/${target._id}`, {
        isBlocked: willBlock,
        blockedReason,
      });
      toast.success(data.message);
      fetchAdmins();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update admin status.');
    }
  };

  const handleDeleteAdmin = async (target) => {
    if (!window.confirm(`Delete admin "${target.name}" (${target.email})?`)) return;
    try {
      const { data } = await api.delete(`/admin-control/admins/${target._id}`);
      toast.success(data.message);
      fetchAdmins();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete admin.');
    }
  };

  const handleResetPassword = (target) => {
    setPwTarget(target);
    setNewPasswordInput('');
    setShowNewPw(false);
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!pwTarget) return;
    const trimmed = newPasswordInput.trim();
    if (trimmed.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    setSavingPw(true);
    try {
      await api.put(`/admin-control/admins/${pwTarget._id}`, {
        newPassword: trimmed,
      });
      toast.success(`Password updated for ${pwTarget.email}.`);
      setPwTarget(null);
      setNewPasswordInput('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Super Admin Control
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage admin accounts, roles, access blocks, and review every admin action.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-obsidian-900 p-1 sm:inline-flex sm:w-auto">
          <button
            onClick={() => setTab('admins')}
            className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === 'admins' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <UserCog className="h-4 w-4" />
            Admin Control ({admins.length})
          </button>
          <button
            onClick={() => setTab('audit')}
            className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === 'audit' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Activity className="h-4 w-4" />
            Activity Audit Log
          </button>
        </div>
      </div>

      {tab === 'admins' && (
        <div className="space-y-6">
          {/* Create Admin Form */}
          <div className="samurai-card p-4 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-zinc-100">
              <Plus className="h-4 w-4 text-gold-400" />
              Create New Admin Account
            </h2>
            <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="samurai-input"
              />
              <input
                type="text"
                required
                placeholder="Username"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                className="samurai-input"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6)"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="samurai-input"
              />
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                className="samurai-input"
              >
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
                <option value="superadmin">Super Admin</option>
                <option value="developer">Developer</option>
              </select>
              <button type="submit" disabled={creating} className="samurai-btn-primary">
                <Plus className="h-4 w-4" />
                {creating ? 'Creating...' : 'Add Admin'}
              </button>
            </form>
          </div>

          {/* Admin List */}
          <div className="samurai-card overflow-hidden">
            {/* Mobile Cards */}
            <div className="divide-y divide-zinc-800/70 md:hidden">
              {loadingAdmins ? (
                <div className="p-6 text-center text-xs text-zinc-500">Loading admins...</div>
              ) : (
                admins.map((a) => {
                  const isSelf = String(a._id) === String(currentAdmin?.id);
                  return (
                    <div key={a._id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-zinc-100">
                            {a.name} {isSelf && <span className="text-xs text-gold-400">(You)</span>}
                          </p>
                          <p className="font-mono text-xs text-zinc-400">{a.email}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            a.isBlocked
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {a.isBlocked ? 'Blocked' : 'Active'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          disabled={isSelf}
                          value={a.role}
                          onChange={(e) => handleRoleChange(a, e.target.value)}
                          className="samurai-input py-1.5 text-xs"
                        >
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                          <option value="superadmin">Super Admin</option>
                          <option value="developer">Developer</option>
                        </select>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleResetPassword(a)}
                              className="rounded-xl border border-zinc-800 bg-obsidian-950 p-2 text-gold-300 hover:border-gold-500/40"
                              title="Reset Password"
                            >
                              <KeyRound className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(a)}
                              className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold ${
                                a.isBlocked
                                  ? 'samurai-btn-secondary'
                                  : 'samurai-btn-danger'
                              }`}
                            >
                              {a.isBlocked ? 'Unblock' : 'Block'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmin(a)}
                              className="rounded-xl border border-zinc-800 bg-obsidian-950 p-2 text-rose-400 hover:bg-rose-500/10"
                              title="Delete Admin"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Admin</th>
                    <th className="px-4 py-3.5">Role</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Last Login</th>
                    <th className="px-5 py-3.5 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingAdmins ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-10 text-center text-xs text-zinc-500">
                        Loading admin accounts...
                      </td>
                    </tr>
                  ) : (
                    admins.map((a) => {
                      const isSelf = String(a._id) === String(currentAdmin?.id);
                      return (
                        <tr key={a._id} className="hover:bg-obsidian-800/40">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-zinc-100">
                              {a.name}{' '}
                              {isSelf && (
                                <span className="ml-1 rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px] text-gold-300">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-xs text-zinc-400">{a.email}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <select
                              disabled={isSelf}
                              value={a.role}
                              onChange={(e) => handleRoleChange(a, e.target.value)}
                              className="samurai-input w-36 py-1.5 text-xs disabled:opacity-60"
                            >
                              <option value="staff">Staff</option>
                              <option value="admin">Admin</option>
                              <option value="superadmin">Super Admin</option>
                              <option value="developer">Developer</option>
                            </select>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                                a.isBlocked
                                  ? 'bg-rose-500/15 text-rose-400'
                                  : 'bg-emerald-500/15 text-emerald-400'
                              }`}
                            >
                              {a.isBlocked ? (
                                <ShieldAlert className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {a.isBlocked ? 'Blocked' : 'Active'}
                            </span>
                            {a.isBlocked && a.blockedReason && (
                              <p className="mt-1 text-[11px] text-rose-400">{a.blockedReason}</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-zinc-400">
                            {a.lastLoginAt
                              ? new Date(a.lastLoginAt).toLocaleString()
                              : 'Never'}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {!isSelf ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleResetPassword(a)}
                                  className="samurai-btn-secondary py-1.5 text-xs"
                                  title="Change / Reset Admin Password"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                  Password
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleBlock(a)}
                                  className={`py-1.5 text-xs ${
                                    a.isBlocked ? 'samurai-btn-secondary' : 'samurai-btn-danger'
                                  }`}
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                  {a.isBlocked ? 'Unblock' : 'Block'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAdmin(a)}
                                  className="rounded-xl border border-zinc-800 bg-obsidian-950 p-2 text-rose-400 hover:bg-rose-500/10"
                                  title="Delete Admin"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-zinc-500">Current Session</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="samurai-card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search action, student, receipt..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="samurai-input pl-10"
                />
              </div>
              <select
                value={adminFilter}
                onChange={(e) => setAdminFilter(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Admins</option>
                {admins.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} ({a.email})
                  </option>
                ))}
              </select>
              <select
                value={targetFilter}
                onChange={(e) => setTargetFilter(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Sections</option>
                <option value="Attendance">Attendance</option>
                <option value="Student">Students</option>
                <option value="Payment">Fees & Receipts</option>
                <option value="Accounts">Staff Salary & Expenses</option>
                <option value="Auth">Logins & Passwords</option>
                <option value="Admin">Admin Accounts</option>
              </select>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Actions</option>
                <option value="ADMIN_LOGIN">Login Activity</option>
                <option value="CHANGE_PASSWORD">Password Changes</option>
                <option value="CREATE_STUDENT">Student Admitted</option>
                <option value="UPDATE_STUDENT">Student Updated</option>
                <option value="DELETE_STUDENT">Student Deleted</option>
                <option value="MARK_ATTENDANCE">Attendance Marked</option>
                <option value="BULK_ATTENDANCE">Bulk Attendance</option>
                <option value="EDIT_ATTENDANCE">Attendance Edited</option>
                <option value="DELETE_ATTENDANCE">Attendance Deleted</option>
                <option value="COLLECT_FEE">Fee Collected</option>
                <option value="MARK_UNPAID">Fee Marked Unpaid</option>
                <option value="CREATE_SALARY">Salary Added</option>
                <option value="UPDATE_SALARY">Salary Updated</option>
                <option value="CREATE_ACCOUNT_ENTRY">Expense / Ledger Added</option>
              </select>
            </div>
          </div>

          <div className="samurai-card overflow-hidden">
            {/* Mobile Cards */}
            <div className="divide-y divide-zinc-800/70 md:hidden">
              {loadingLogs ? (
                <div className="p-6 text-center text-xs text-zinc-500">Loading audit logs...</div>
              ) : logs.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">No activity recorded yet.</div>
              ) : (
                logs.map((log) => (
                  <div key={log._id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-gold-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-gold-300">
                        {log.action}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-100">
                      {log.adminName}{' '}
                      <span className="font-mono text-zinc-400">({log.adminEmail})</span>
                    </p>
                    {log.targetLabel && (
                      <p className="text-xs text-zinc-300">{log.targetLabel}</p>
                    )}
                    {log.details && <p className="text-[11px] text-zinc-400">{log.details}</p>}
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Time</th>
                    <th className="px-4 py-3.5">Admin</th>
                    <th className="px-4 py-3.5">Action</th>
                    <th className="px-4 py-3.5">Target & Details</th>
                    <th className="px-5 py-3.5">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingLogs ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-10 text-center text-xs text-zinc-500">
                        Loading audit logs...
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-10 text-center text-xs text-zinc-500">
                        No admin activity recorded yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log._id} className="hover:bg-obsidian-800/40">
                        <td className="px-5 py-3.5 whitespace-nowrap text-xs text-zinc-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-semibold text-zinc-100">{log.adminName}</p>
                          <p className="font-mono text-[11px] text-zinc-400">
                            {log.adminEmail} • {log.adminRole}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-gold-300">
                            <Shield className="h-3 w-3" />
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-zinc-200">{log.targetLabel || log.targetType}</p>
                          {log.details && <p className="text-zinc-400">{log.details}</p>}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-500">
                          {log.ipAddress || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {pwTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-4">
            <div className="samurai-card my-auto w-full max-w-md p-5 sm:p-6 animate-fade-up">
              <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-500/15 text-gold-400">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-zinc-100 sm:text-lg">
                      Change Admin Password
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {pwTarget.name} (<span className="font-mono text-gold-400">{pwTarget.email}</span>)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPwTarget(null)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="mt-4 space-y-4">
                <div>
                  <label className="samurai-label">New Password (min 6 chars)</label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoFocus
                      placeholder="Enter new password"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      className="samurai-input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((prev) => !prev)}
                      aria-label={showNewPw ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors hover:text-zinc-300"
                    >
                      {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setPwTarget(null)}
                    className="samurai-btn-secondary w-full py-2 text-xs sm:w-auto sm:text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPw}
                    className="samurai-btn-primary w-full py-2 text-xs sm:w-auto sm:text-sm"
                  >
                    {savingPw ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
