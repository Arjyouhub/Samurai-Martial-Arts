import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Ban,
  Bell,
  CheckCheck,
  Cpu,
  Database,
  Lock,
  Monitor,
  PowerOff,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Trash2,
  Unlock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';

export default function DeveloperPage() {
  const [searchParams] = useSearchParams();
  const activeSection = searchParams.get('section') || 'all';
  const [status, setStatus] = useState(null);
  const [dbData, setDbData] = useState({ collections: [], recentActivities: [] });
  const [sessions, setSessions] = useState([]);
  const [events, setEvents] = useState([]);
  const [blockedIPs, setBlockedIPs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [ipInput, setIpInput] = useState('');
  const [ipReason, setIpReason] = useState('');
  const [lockdownReason, setLockdownReason] = useState('');
  const [blocking, setBlocking] = useState(false);

  const [notifForm, setNotifForm] = useState({
    title: '',
    message: '',
    targetRole: 'all',
    priority: 'normal',
  });
  const [sendingNotif, setSendingNotif] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statusRes, dbRes, sessionsRes, eventsRes, ipRes, notifRes] = await Promise.all([
        api.get('/admin-control/developer/status'),
        api.get('/admin-control/developer/database'),
        api.get('/admin-control/developer/sessions'),
        api.get('/admin-control/developer/security-events'),
        api.get('/admin-control/developer/blocked-ips'),
        api.get('/admin-control/developer/notifications'),
      ]);
      setStatus(statusRes.data);
      setDbData({
        collections: dbRes.data.collections || [],
        recentActivities: dbRes.data.recentActivities || [],
      });
      setSessions(sessionsRes.data.sessions || []);
      setEvents(eventsRes.data.events || []);
      setBlockedIPs(ipRes.data.blockedIPs || []);
      setNotifications(notifRes.data.notifications || []);
      setLockdownReason(statusRes.data?.security?.lockdownReason || '');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load developer console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleBlockIP = async (ip, reasonText) => {
    const targetIp = (ip ?? ipInput).trim();
    const targetReason = (reasonText ?? ipReason).trim() || 'Suspicious activity detected';
    if (!targetIp) {
      toast.error('Enter an IP address to block.');
      return;
    }
    setBlocking(true);
    try {
      const { data } = await api.post('/admin-control/developer/block-ip', {
        ipAddress: targetIp,
        reason: targetReason,
      });
      toast.success(data.message);
      setIpInput('');
      setIpReason('');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to block IP.');
    } finally {
      setBlocking(false);
    }
  };

  const handleUnblockIP = async (id) => {
    try {
      const { data } = await api.delete(`/admin-control/developer/block-ip/${id}`);
      toast.success(data.message);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to unblock IP.');
    }
  };

  const handleKickSession = async (session) => {
    try {
      const { data } = await api.delete(`/admin-control/developer/sessions/${session._id}`);
      toast.success(data.message);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to terminate session.');
    }
  };

  const handleUpdateAccess = async (patch) => {
    try {
      const { data } = await api.put('/admin-control/developer/lockdown', {
        ...patch,
        lockdownReason: lockdownReason.trim() || 'Access restricted by Developer Security.',
      });
      toast.success(data.message);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update security access.');
    }
  };

  const handleSendNotification = async (e) => {
    e.preventDefault();
    setSendingNotif(true);
    try {
      const { data } = await api.post('/admin-control/developer/notifications', notifForm);
      toast.success(data.message || 'Notification sent.');
      setNotifForm({ title: '', message: '', targetRole: 'all', priority: 'normal' });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send notification.');
    } finally {
      setSendingNotif(false);
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      const { data } = await api.delete(`/admin-control/developer/notifications/${id}`);
      toast.success(data.message);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete notification.');
    }
  };

  const srv = status?.server || {};
  const sec = status?.security || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Developer & Security Console
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Live server RAM/CPU telemetry, logged-in devices & IPs, security alerts, and emergency blocking.
          </p>
        </div>
        <button onClick={loadAll} className="samurai-btn-secondary w-full py-2 text-xs sm:w-auto">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      {/* Telemetry Cards */}
      {(activeSection === 'all' || activeSection === 'telemetry') && (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="samurai-card p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>System RAM Usage</span>
            <Cpu className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold text-zinc-100">
            {srv.systemUsedMemMB || 0} / {srv.systemTotalMemMB || 0} MB ({srv.systemMemPercent || 0}%)
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-obsidian-950">
            <div
              className={`h-full rounded-full ${
                (srv.systemMemPercent || 0) > 85 ? 'bg-rose-500' : 'bg-sky-400'
              }`}
              style={{ width: `${Math.min(srv.systemMemPercent || 0, 100)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Node RSS: {srv.memoryRssMB || 0} MB • Heap: {srv.heapUsedMB || 0}/{srv.heapTotalMB || 0} MB
          </p>
        </div>

        <div className="samurai-card p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Server & Database</span>
            <Database className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold text-emerald-400">
            {srv.dbStatus || 'Checking...'}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            Uptime: {Math.floor((srv.uptimeSeconds || 0) / 60)}m {(srv.uptimeSeconds || 0) % 60}s •{' '}
            {srv.cpuCores || 0} CPUs
          </p>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500">
            {srv.nodeVersion} • {srv.platform}
          </p>
        </div>

        <div className="samurai-card p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>API Traffic</span>
            <Activity className="h-4 w-4 text-gold-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold text-gold-300">
            {srv.totalRequests || 0} reqs
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            Errors: {srv.errorResponses || 0} • Blocked: {srv.blockedRequests || 0}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Active Sessions: {sec.activeSessionsCount || 0}
          </p>
        </div>

        <div className="samurai-card p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Security Posture</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold text-rose-400">
            {sec.recentHighEvents || 0} alerts
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            {sec.blockedIPsCount || 0} IPs • {sec.blockedAdminsCount || 0} admins blocked
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Lockdown: {sec.lockdownMode ? 'ACTIVE' : 'OFF'}
          </p>
        </div>
      </div>
      )}

      {/* Database Collections & Live Activities */}
      {(activeSection === 'all' || activeSection === 'database') && (
      <div className="samurai-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-bold text-zinc-100">
              Database Collections & Live Activity
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 border-b border-zinc-800/80 p-4 sm:grid-cols-5">
          {dbData.collections.map((col) => (
            <div
              key={col.name}
              className="rounded-xl border border-zinc-800/80 bg-obsidian-950/70 px-3 py-2"
            >
              <p className="truncate text-[11px] text-zinc-400">{col.name}</p>
              <p className="mt-0.5 font-mono text-base font-bold text-gold-300">{col.count}</p>
            </div>
          ))}
        </div>

        {dbData.recentActivities.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No database activities recorded yet.
          </div>
        ) : (
          <div className="max-h-96 divide-y divide-zinc-800/70 overflow-y-auto">
            {dbData.recentActivities.map((act) => (
              <div
                key={act._id}
                className="flex flex-col justify-between gap-1.5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:px-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-gold-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold-300">
                      {act.action}
                    </span>
                    <span className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[10px] text-zinc-400">
                      {act.targetType}
                    </span>
                    <span className="font-semibold text-zinc-100">{act.adminName}</span>
                    <span className="font-mono text-[11px] text-zinc-400">({act.adminEmail})</span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-zinc-300">
                    {act.targetLabel}
                    {act.details ? ` — ${act.details}` : ''}
                  </p>
                </div>
                <div className="shrink-0 text-left font-mono text-[10px] text-zinc-500 sm:text-right">
                  <p>{new Date(act.createdAt).toLocaleString()}</p>
                  <p>{act.ipAddress || '—'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Active Logged-In Accounts, IPs & Devices */}
      {(activeSection === 'all' || activeSection === 'sessions') && (
      <div className="samurai-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-gold-400" />
            <h2 className="font-display text-base font-bold text-zinc-100">
              Logged-In Accounts, IPs & Devices ({sessions.length})
            </h2>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">No active sessions recorded yet.</div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-zinc-800/70 md:hidden">
              {sessions.map((s) => (
                <div key={s._id} className="space-y-2.5 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-zinc-100">
                        {s.adminName}{' '}
                        <span className="rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px] text-gold-300">
                          {s.adminRole}
                        </span>
                      </p>
                      <p className="font-mono text-zinc-400">{s.adminEmail}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-sky-300">
                      {s.ipAddress}
                    </span>
                  </div>

                  <p className="text-[11px] text-zinc-300">
                    {s.deviceType} • {s.os} • {s.browser}
                  </p>
                  <p className="text-[10px] text-zinc-500">
                    Login: {new Date(s.loginAt).toLocaleString()} • Active:{' '}
                    {new Date(s.lastActiveAt).toLocaleString()}
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleKickSession(s)}
                      className="samurai-btn-secondary flex-1 py-1.5 text-[11px]"
                    >
                      <PowerOff className="h-3.5 w-3.5" />
                      Kick Session
                    </button>
                    {s.ipAddress && s.ipAddress !== 'unknown' && (
                      <button
                        type="button"
                        onClick={() => handleBlockIP(s.ipAddress, `Blocked session for ${s.adminEmail}`)}
                        className="samurai-btn-danger flex-1 py-1.5 text-[11px]"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Block IP
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-5 py-3">Account</th>
                    <th className="px-4 py-3">IP Address</th>
                    <th className="px-4 py-3">Phone / Device</th>
                    <th className="px-4 py-3">Last Active</th>
                    <th className="px-5 py-3 text-right">Security Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {sessions.map((s) => (
                    <tr key={s._id} className="hover:bg-obsidian-800/40">
                      <td className="px-5 py-3 text-xs">
                        <p className="font-semibold text-zinc-100">
                          {s.adminName}{' '}
                          <span className="ml-1 rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px] text-gold-300">
                            {s.adminRole}
                          </span>
                        </p>
                        <p className="font-mono text-zinc-400">{s.adminEmail}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-sky-300">{s.ipAddress}</td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex items-center gap-1.5 text-zinc-200">
                          {s.deviceType === 'Mobile' || s.deviceType === 'Tablet' ? (
                            <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Monitor className="h-3.5 w-3.5 text-sky-400" />
                          )}
                          <span>
                            {s.deviceType} • {s.os} • {s.browser}
                          </span>
                        </div>
                        <p className="mt-0.5 max-w-xs truncate text-[10px] text-zinc-500">
                          {s.userAgent}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-400">
                        <p>{new Date(s.lastActiveAt).toLocaleString()}</p>
                        <p className="text-[10px] text-zinc-500">
                          Login: {new Date(s.loginAt).toLocaleString()}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleKickSession(s)}
                            className="samurai-btn-secondary py-1.5 text-xs"
                          >
                            <PowerOff className="h-3.5 w-3.5" />
                            Kick
                          </button>
                          {s.ipAddress && s.ipAddress !== 'unknown' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleBlockIP(s.ipAddress, `Blocked session for ${s.adminEmail}`)
                              }
                              className="samurai-btn-danger py-1.5 text-xs"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Block IP
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      )}

      {/* Emergency Lockdown & Role Access Panel */}
      {(activeSection === 'all' || activeSection === 'lockdown') && (
      <div
        className={`samurai-card p-4 sm:p-6 ${
          sec.lockdownMode || sec.disableAdmins || sec.disableSuperAdmins
            ? 'border-rose-500/50 bg-rose-500/10'
            : ''
        }`}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                sec.lockdownMode || sec.disableAdmins || sec.disableSuperAdmins
                  ? 'bg-rose-500/20 text-rose-400'
                  : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              {sec.lockdownMode ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-zinc-100">
                Lockdown & Role Access Controls
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Full Lockdown disables all Admins & Super Admins (Developer only). You can also
                disable Admins or Super Admins individually.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleUpdateAccess({ lockdownMode: !sec.lockdownMode })}
              className={sec.lockdownMode ? 'samurai-btn-secondary text-xs' : 'samurai-btn-danger text-xs'}
            >
              {sec.lockdownMode ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {sec.lockdownMode ? 'Disable Full Lockdown' : 'Full Lockdown (No Admin/SuperAdmin)'}
            </button>
            <button
              type="button"
              onClick={() => handleUpdateAccess({ disableAdmins: !sec.disableAdmins })}
              className={sec.disableAdmins ? 'samurai-btn-secondary text-xs' : 'samurai-btn-danger text-xs'}
            >
              <Ban className="h-4 w-4" />
              {sec.disableAdmins ? 'Enable Admins' : 'Disable Admins Only'}
            </button>
            <button
              type="button"
              onClick={() => handleUpdateAccess({ disableSuperAdmins: !sec.disableSuperAdmins })}
              className={
                sec.disableSuperAdmins ? 'samurai-btn-secondary text-xs' : 'samurai-btn-danger text-xs'
              }
            >
              <Ban className="h-4 w-4" />
              {sec.disableSuperAdmins ? 'Enable Super Admins' : 'Disable Super Admins Only'}
            </button>
          </div>
        </div>

        <div className="mt-3">
          <input
            type="text"
            placeholder="Notice shown to disabled Admins / Super Admins (optional)"
            value={lockdownReason}
            onChange={(e) => setLockdownReason(e.target.value)}
            className="samurai-input text-xs"
          />
        </div>
      </div>
      )}

      {/* Block IP Manager + Security Events */}
      {(activeSection === 'all' || activeSection === 'lockdown' || activeSection === 'events') && (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* IP Blocklist */}
        {(activeSection === 'all' || activeSection === 'lockdown') && (
        <div className="samurai-card p-4 sm:p-6">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-zinc-100">
            <Ban className="h-4 w-4 text-rose-400" />
            IP Blocklist ({blockedIPs.length})
          </h2>

          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              placeholder="IP (e.g. 203.0.113.5)"
              value={ipInput}
              onChange={(e) => setIpInput(e.target.value)}
              className="samurai-input text-xs"
            />
            <input
              type="text"
              placeholder="Reason"
              value={ipReason}
              onChange={(e) => setIpReason(e.target.value)}
              className="samurai-input text-xs"
            />
            <button
              type="button"
              disabled={blocking}
              onClick={() => handleBlockIP()}
              className="samurai-btn-danger py-2 text-xs"
            >
              <Ban className="h-3.5 w-3.5" />
              {blocking ? 'Blocking...' : 'Block IP'}
            </button>
          </div>

          {blockedIPs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
              No IPs currently blocked.
            </p>
          ) : (
            <div className="space-y-2">
              {blockedIPs.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-obsidian-950/70 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-rose-300">{item.ipAddress}</p>
                    <p className="truncate text-[11px] text-zinc-400">{item.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblockIP(item._id)}
                    className="samurai-btn-secondary shrink-0 py-1.5 text-[11px]"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Security Events */}
        {(activeSection === 'all' || activeSection === 'events') && (
        <div className="samurai-card p-4 sm:p-6">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-zinc-100">
            <Terminal className="h-4 w-4 text-gold-400" />
            Recent Security Events ({events.length})
          </h2>

          {events.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
              No security alerts recorded.
            </p>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {events.map((ev) => (
                <div
                  key={ev._id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-zinc-800 bg-obsidian-950/70 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          ev.severity === 'critical' || ev.severity === 'high'
                            ? 'bg-rose-500/15 text-rose-400'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {ev.type}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">{ev.ipAddress}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-300">{ev.message}</p>
                    <p className="mt-0.5 text-[10px] text-zinc-500">
                      {new Date(ev.createdAt).toLocaleString()}
                      {ev.username ? ` • User: ${ev.username}` : ''}
                    </p>
                  </div>
                  {ev.ipAddress && ev.ipAddress !== 'unknown' && (
                    <button
                      type="button"
                      onClick={() => handleBlockIP(ev.ipAddress, `Blocked from ${ev.type}`)}
                      className="shrink-0 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      Block IP
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </div>
      )}

      {/* Developer Notifications & Read Receipts */}
      {(activeSection === 'all' || activeSection === 'notifications') && (
      <div className="samurai-card p-4 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-zinc-100">
          <Bell className="h-4 w-4 text-gold-400" />
          Send Notification & Track Read Receipts
        </h2>

        <form onSubmit={handleSendNotification} className="mb-6 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Notification Title"
              value={notifForm.title}
              onChange={(e) => setNotifForm((f) => ({ ...f, title: e.target.value }))}
              className="samurai-input text-xs sm:col-span-2"
            />
            <select
              value={notifForm.targetRole}
              onChange={(e) => setNotifForm((f) => ({ ...f, targetRole: e.target.value }))}
              className="samurai-input text-xs"
            >
              <option value="all">All (Admins & Super Admins)</option>
              <option value="admin">Admins Only</option>
              <option value="superadmin">Super Admins Only</option>
            </select>
            <select
              value={notifForm.priority}
              onChange={(e) => setNotifForm((f) => ({ ...f, priority: e.target.value }))}
              className="samurai-input text-xs"
            >
              <option value="normal">Normal Priority</option>
              <option value="urgent">Urgent Alert</option>
            </select>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              required
              placeholder="Write message to Admins / Super Admins..."
              value={notifForm.message}
              onChange={(e) => setNotifForm((f) => ({ ...f, message: e.target.value }))}
              className="samurai-input flex-1 text-xs"
            />
            <button type="submit" disabled={sendingNotif} className="samurai-btn-primary text-xs">
              <Send className="h-3.5 w-3.5" />
              {sendingNotif ? 'Sending...' : 'Send Notification'}
            </button>
          </div>
        </form>

        {notifications.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
            No notifications sent yet.
          </p>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n._id}
                className="rounded-xl border border-zinc-800 bg-obsidian-950/70 p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-zinc-100">{n.title}</span>
                      <span className="rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-gold-300">
                        Target: {n.targetRole}
                      </span>
                      {n.priority === 'urgent' && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                          URGENT
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-zinc-300">{n.message}</p>
                    <p className="mt-1 text-[10px] text-zinc-500">
                      Sent: {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNotification(n._id)}
                    className="rounded-lg border border-zinc-800 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    title="Delete Notification"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 border-t border-zinc-800/80 pt-2.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                    <CheckCheck className="h-3.5 w-3.5" />
                    Read By ({(n.readBy || []).length}):
                  </p>
                  {(n.readBy || []).length === 0 ? (
                    <p className="text-[11px] text-zinc-500">No one has viewed this notification yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {n.readBy.map((r, idx) => (
                        <span
                          key={`${n._id}-${idx}`}
                          className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300"
                        >
                          <strong>{r.adminName}</strong> ({r.adminEmail} • {r.adminRole}) —{' '}
                          <span className="font-mono text-[10px] text-emerald-200">
                            {new Date(r.readAt).toLocaleString()}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
