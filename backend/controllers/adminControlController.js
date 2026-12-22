import os from 'os';
import mongoose from 'mongoose';
import Admin from '../models/Admin.js';
import ActiveSession from '../models/ActiveSession.js';
import AuditLog from '../models/AuditLog.js';
import Attendance from '../models/Attendance.js';
import BlockedIP from '../models/BlockedIP.js';
import Notification from '../models/Notification.js';
import Payment from '../models/Payment.js';
import SecurityConfig from '../models/SecurityConfig.js';
import SecurityEvent from '../models/SecurityEvent.js';
import StaffSalary from '../models/StaffSalary.js';
import Student from '../models/Student.js';
import AccountEntry from '../models/AccountEntry.js';
import { escapeRegex } from '../utils/helpers.js';
import { logAudit, logSecurityEvent } from '../utils/auditLogger.js';
import { runtimeMetrics } from '../middleware/securityMiddleware.js';

/**
 * GET /api/admin-control/admins
 */
export const listAdmins = async (req, res, next) => {
  try {
    const filter = req.admin.role === 'developer' ? {} : { role: { $ne: 'developer' } };
    const admins = await Admin.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, count: admins.length, admins });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin-control/admins
 */
export const createManagedAdmin = async (req, res, next) => {
  try {
    const { name, username, email, password, role, dojoLocation } = req.body;
    const identifier = (username || email || '').toString().trim().toLowerCase();

    if (!name?.trim() || !identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, username, and password are required.',
      });
    }

    const exists = await Admin.findOne({ email: identifier });
    if (exists) {
      return res.status(409).json({
        success: false,
        message: 'An admin with this username already exists.',
      });
    }

    const allowedRoles = ['admin', 'superadmin', 'developer', 'staff'];
    const targetRole = allowedRoles.includes(role) ? role : 'admin';

    const created = await Admin.create({
      name: name.trim(),
      email: identifier,
      password,
      role: targetRole,
      dojoLocation: dojoLocation || 'Abu Dhabi, UAE',
    });

    await logAudit({
      req,
      action: 'CREATE_ADMIN',
      targetType: 'Admin',
      targetId: created._id,
      targetLabel: `${created.name} (${created.email})`,
      details: `Created ${created.role} account`,
    });

    res.status(201).json({
      success: true,
      message: `Admin account "${created.email}" created.`,
      admin: {
        _id: created._id,
        name: created.name,
        email: created.email,
        role: created.role,
        isActive: created.isActive,
        isBlocked: created.isBlocked,
        dojoLocation: created.dojoLocation,
        createdAt: created.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/admin-control/admins/:id
 */
export const updateManagedAdmin = async (req, res, next) => {
  try {
    const target = await Admin.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Admin not found.' });
    }
    if (target.role === 'developer' && req.admin.role !== 'developer') {
      return res.status(403).json({
        success: false,
        message: 'Super Admin cannot modify Developer accounts.',
      });
    }

    const isSelf = String(target._id) === String(req.admin._id);
    const { name, role, isActive, isBlocked, blockedReason, newPassword } = req.body;

    if (isSelf && (isBlocked === true || isActive === false)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot block or deactivate your own active account.',
      });
    }

    const changes = [];
    if (name && name.trim() && name.trim() !== target.name) {
      changes.push(`name: "${target.name}" -> "${name.trim()}"`);
      target.name = name.trim();
    }
    const allowedRoles = ['admin', 'superadmin', 'developer', 'staff'];
    if (role && allowedRoles.includes(role) && role !== target.role) {
      if (isSelf) {
        return res.status(400).json({
          success: false,
          message: 'You cannot change your own role.',
        });
      }
      changes.push(`role: ${target.role} -> ${role}`);
      target.role = role;
    }
    if (typeof isActive === 'boolean' && isActive !== target.isActive) {
      changes.push(`isActive: ${target.isActive} -> ${isActive}`);
      target.isActive = isActive;
    }
    if (typeof isBlocked === 'boolean' && isBlocked !== target.isBlocked) {
      changes.push(`isBlocked: ${target.isBlocked} -> ${isBlocked}`);
      target.isBlocked = isBlocked;
      target.blockedReason = isBlocked ? (blockedReason || 'Blocked by Super Admin').trim() : '';
    } else if (typeof blockedReason === 'string' && target.isBlocked) {
      target.blockedReason = blockedReason.trim();
    }
    if (newPassword && newPassword.trim()) {
      target.password = newPassword.trim();
      changes.push('password reset');
    }

    await target.save();

    await logAudit({
      req,
      action: target.isBlocked ? 'BLOCK_ADMIN' : 'UPDATE_ADMIN',
      targetType: 'Admin',
      targetId: target._id,
      targetLabel: `${target.name} (${target.email})`,
      details: changes.join(', ') || 'Updated admin settings',
    });

    res.json({
      success: true,
      message: `Updated ${target.name} (${target.email}).`,
      admin: {
        _id: target._id,
        name: target.name,
        email: target.email,
        role: target.role,
        isActive: target.isActive,
        isBlocked: target.isBlocked,
        blockedReason: target.blockedReason,
        lastLoginAt: target.lastLoginAt,
        dojoLocation: target.dojoLocation,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin-control/admins/:id
 */
export const deleteManagedAdmin = async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.admin._id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account.',
      });
    }

    const target = await Admin.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Admin not found.' });
    }
    if (target.role === 'developer' && req.admin.role !== 'developer') {
      return res.status(403).json({
        success: false,
        message: 'Super Admin cannot delete Developer accounts.',
      });
    }
    await Admin.deleteOne({ _id: target._id });

    await logAudit({
      req,
      action: 'DELETE_ADMIN',
      targetType: 'Admin',
      targetId: target._id,
      targetLabel: `${target.name} (${target.email})`,
      details: `Deleted ${target.role} account`,
    });

    res.json({ success: true, message: `Deleted admin "${target.email}".` });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/audit-logs
 */
export const getAuditLogs = async (req, res, next) => {
  try {
    const { adminId, action, targetType, search, limit = 120 } = req.query;
    const filter = {};
    if (req.admin.role !== 'developer') filter.adminRole = { $ne: 'developer' };
    if (adminId) filter.admin = adminId;
    if (action) filter.action = action;
    if (targetType) filter.targetType = targetType;
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { adminName: regex },
        { adminEmail: regex },
        { targetLabel: regex },
        { details: regex },
        { action: regex },
      ];
    }

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 120, 500))
      .lean();

    res.json({ success: true, count: logs.length, logs });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/developer/status
 */
export const getDeveloperStatus = async (req, res, next) => {
  try {
    const [
      config,
      blockedIPsCount,
      blockedAdminsCount,
      securityEventsCount,
      recentHighEvents,
      activeSessionsCount,
    ] = await Promise.all([
      SecurityConfig.findOne({ key: 'global' }).lean(),
      BlockedIP.countDocuments(),
      Admin.countDocuments({ $or: [{ isBlocked: true }, { isActive: false }] }),
      SecurityEvent.countDocuments(),
      SecurityEvent.countDocuments({ severity: { $in: ['high', 'critical'] } }),
      ActiveSession.countDocuments({ isRevoked: false }),
    ]);

    const mem = process.memoryUsage();
    const totalMemMB = Math.round(os.totalmem() / 1024 / 1024);
    const freeMemMB = Math.round(os.freemem() / 1024 / 1024);
    const usedMemMB = totalMemMB - freeMemMB;
    const dbStates = ['Disconnected', 'Connected', 'Connecting', 'Disconnecting'];

    res.json({
      success: true,
      server: {
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'development',
        platform: `${os.platform()} (${os.arch()})`,
        hostname: os.hostname(),
        cpuCores: os.cpus().length,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMB: Math.round(mem.rss / 1024 / 1024),
        heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(mem.heapTotal / 1024 / 1024),
        systemTotalMemMB: totalMemMB,
        systemUsedMemMB: usedMemMB,
        systemFreeMemMB: freeMemMB,
        systemMemPercent: totalMemMB > 0 ? Math.round((usedMemMB / totalMemMB) * 100) : 0,
        dbStatus: dbStates[mongoose.connection.readyState] || 'Unknown',
        totalRequests: runtimeMetrics.totalRequests,
        errorResponses: runtimeMetrics.errorResponses,
        blockedRequests: runtimeMetrics.blockedRequests,
      },
      security: {
        lockdownMode: Boolean(config?.lockdownMode),
        disableAdmins: Boolean(config?.disableAdmins),
        disableSuperAdmins: Boolean(config?.disableSuperAdmins),
        lockdownReason: config?.lockdownReason || '',
        updatedByName: config?.updatedByName || '',
        blockedIPsCount,
        blockedAdminsCount,
        securityEventsCount,
        recentHighEvents,
        activeSessionsCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/developer/sessions
 */
export const getActiveSessions = async (req, res, next) => {
  try {
    const sessions = await ActiveSession.find({ isRevoked: false })
      .sort({ lastActiveAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, count: sessions.length, sessions });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin-control/developer/sessions/:id
 */
export const revokeSession = async (req, res, next) => {
  try {
    const session = await ActiveSession.findByIdAndUpdate(
      req.params.id,
      { $set: { isRevoked: true } },
      { new: true }
    );
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found.' });
    }

    await Promise.all([
      logAudit({
        req,
        action: 'REVOKE_SESSION',
        targetType: 'Security',
        targetId: session._id,
        targetLabel: `${session.adminName} (${session.adminEmail})`,
        details: `Kicked ${session.deviceType} (${session.os} • ${session.browser}) at ${session.ipAddress}`,
      }),
      logSecurityEvent({
        req,
        type: 'SESSION_REVOKED',
        severity: 'medium',
        username: session.adminEmail,
        message: `Developer terminated session from ${session.ipAddress} (${session.deviceType})`,
      }),
    ]);

    res.json({
      success: true,
      message: `Session terminated for ${session.adminEmail} (${session.ipAddress}).`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/developer/database
 * Returns live MongoDB collection counts and recent database write activities.
 */
export const getDeveloperDatabaseActivity = async (req, res, next) => {
  try {
    const [
      students,
      attendance,
      payments,
      staffSalaries,
      accountEntries,
      admins,
      activeSessions,
      auditLogs,
      securityEvents,
      blockedIPs,
      recentActivities,
    ] = await Promise.all([
      Student.countDocuments(),
      Attendance.countDocuments(),
      Payment.countDocuments(),
      StaffSalary.countDocuments(),
      AccountEntry.countDocuments(),
      Admin.countDocuments(),
      ActiveSession.countDocuments({ isRevoked: false }),
      AuditLog.countDocuments(),
      SecurityEvent.countDocuments(),
      BlockedIP.countDocuments(),
      AuditLog.find().sort({ createdAt: -1 }).limit(80).lean(),
    ]);

    res.json({
      success: true,
      collections: [
        { name: 'Students', count: students },
        { name: 'Attendance', count: attendance },
        { name: 'Payments', count: payments },
        { name: 'Staff Salaries', count: staffSalaries },
        { name: 'Account Entries', count: accountEntries },
        { name: 'Admins', count: admins },
        { name: 'Active Sessions', count: activeSessions },
        { name: 'Audit Logs', count: auditLogs },
        { name: 'Security Events', count: securityEvents },
        { name: 'Blocked IPs', count: blockedIPs },
      ],
      recentActivities,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/developer/security-events
 */
export const getSecurityEvents = async (req, res, next) => {
  try {
    const { severity, type, limit = 100 } = req.query;
    const filter = {};
    if (severity) filter.severity = severity;
    if (type) filter.type = type;

    const events = await SecurityEvent.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 100, 300))
      .lean();

    res.json({ success: true, count: events.length, events });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/developer/blocked-ips
 */
export const getBlockedIPs = async (req, res, next) => {
  try {
    const blockedIPs = await BlockedIP.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, count: blockedIPs.length, blockedIPs });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin-control/developer/block-ip
 */
export const blockIPAddress = async (req, res, next) => {
  try {
    const ipAddress = (req.body.ipAddress || '').toString().trim();
    const reason = (req.body.reason || 'Blocked by Developer Console').toString().trim();
    if (!ipAddress) {
      return res.status(400).json({ success: false, message: 'IP address is required.' });
    }

    const existing = await BlockedIP.findOne({ ipAddress });
    if (existing) {
      return res.status(409).json({ success: false, message: 'This IP is already blocked.' });
    }

    const record = await BlockedIP.create({
      ipAddress,
      reason,
      blockedBy: req.admin._id,
      blockedByName: req.admin.name,
    });

    await Promise.all([
      logAudit({
        req,
        action: 'BLOCK_IP',
        targetType: 'Security',
        targetId: record._id,
        targetLabel: ipAddress,
        details: reason,
      }),
      logSecurityEvent({
        req,
        type: 'IP_BLOCKED',
        severity: 'high',
        message: `Blocked IP ${ipAddress}: ${reason}`,
      }),
    ]);

    res.status(201).json({
      success: true,
      message: `IP ${ipAddress} blocked.`,
      blockedIP: record,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin-control/developer/block-ip/:id
 */
export const unblockIPAddress = async (req, res, next) => {
  try {
    const removed = await BlockedIP.findByIdAndDelete(req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Blocked IP record not found.' });
    }

    await logAudit({
      req,
      action: 'UNBLOCK_IP',
      targetType: 'Security',
      targetId: removed._id,
      targetLabel: removed.ipAddress,
      details: 'Removed IP from blocklist',
    });

    res.json({ success: true, message: `Unblocked IP ${removed.ipAddress}.` });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/admin-control/developer/lockdown
 */
export const toggleLockdownMode = async (req, res, next) => {
  try {
    const existing = await SecurityConfig.findOne({ key: 'global' }).lean();
    const lockdownMode =
      typeof req.body.lockdownMode === 'boolean'
        ? req.body.lockdownMode
        : Boolean(existing?.lockdownMode);
    const disableAdmins =
      typeof req.body.disableAdmins === 'boolean'
        ? req.body.disableAdmins
        : Boolean(existing?.disableAdmins);
    const disableSuperAdmins =
      typeof req.body.disableSuperAdmins === 'boolean'
        ? req.body.disableSuperAdmins
        : Boolean(existing?.disableSuperAdmins);
    const lockdownReason = (req.body.lockdownReason ?? existing?.lockdownReason ?? '').toString().trim();

    const anyBlocked = lockdownMode || disableAdmins || disableSuperAdmins;
    const config = await SecurityConfig.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          lockdownMode,
          disableAdmins,
          disableSuperAdmins,
          lockdownReason: anyBlocked
            ? lockdownReason || 'Access restricted by Developer Security.'
            : '',
          updatedByName: req.admin.name,
        },
      },
      { upsert: true, new: true }
    );

    await Promise.all([
      logAudit({
        req,
        action: anyBlocked ? 'ENABLE_LOCKDOWN' : 'DISABLE_LOCKDOWN',
        targetType: 'Security',
        targetLabel: 'Role Access Controls',
        details: `Lockdown: ${lockdownMode}, DisableAdmins: ${disableAdmins}, DisableSuperAdmins: ${disableSuperAdmins}`,
      }),
      logSecurityEvent({
        req,
        type: anyBlocked ? 'ACCESS_RESTRICTION_UPDATED' : 'ACCESS_RESTORED',
        severity: lockdownMode ? 'critical' : anyBlocked ? 'high' : 'medium',
        message: `Updated by ${req.admin.name} — FullLockdown=${lockdownMode}, DisableAdmins=${disableAdmins}, DisableSuperAdmins=${disableSuperAdmins}`,
      }),
    ]);

    res.json({
      success: true,
      message: 'Security access settings updated.',
      config,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin-control/developer/notifications
 */
export const getDeveloperNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, count: notifications.length, notifications });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin-control/developer/notifications
 */
export const sendDeveloperNotification = async (req, res, next) => {
  try {
    const title = (req.body.title || '').toString().trim();
    const message = (req.body.message || '').toString().trim();
    const priority = ['normal', 'urgent'].includes(req.body.priority) ? req.body.priority : 'normal';
    const targetRole = ['all', 'admin', 'superadmin'].includes(req.body.targetRole)
      ? req.body.targetRole
      : 'all';

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Title and message are required.',
      });
    }

    const notification = await Notification.create({
      title,
      message,
      priority,
      targetRole,
      createdBy: req.admin._id,
      createdByName: req.admin.name,
    });

    await logAudit({
      req,
      action: 'SEND_NOTIFICATION',
      targetType: 'Security',
      targetId: notification._id,
      targetLabel: `${title} (${targetRole})`,
      details: message.slice(0, 120),
    });

    res.status(201).json({
      success: true,
      message: 'Notification sent.',
      notification,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin-control/developer/notifications/:id
 */
export const deleteDeveloperNotification = async (req, res, next) => {
  try {
    const deleted = await Notification.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, message: 'Notification deleted.' });
  } catch (error) {
    next(error);
  }
};
