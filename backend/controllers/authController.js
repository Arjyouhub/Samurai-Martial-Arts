import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import ActiveSession from '../models/ActiveSession.js';
import Notification from '../models/Notification.js';
import SecurityConfig from '../models/SecurityConfig.js';
import { getClientIp, logAudit, logSecurityEvent, parseDeviceInfo } from '../utils/auditLogger.js';

const signToken = (id, sid = null) => {
  const payload = sid ? { id, sid } : { id };
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

/**
 * POST /api/auth/login
 * Authenticate admin and return JWT.
 */
export const loginAdmin = async (req, res, next) => {
  try {
    const { email, username, password, portal } = req.body;
    const identifier = (username || email || '').toLowerCase().trim();

    const admin = await Admin.findOne({ email: identifier }).select('+password');
    if (!admin || !(await admin.matchPassword(password))) {
      await logSecurityEvent({
        req,
        type: 'FAILED_LOGIN',
        severity: 'medium',
        username: identifier,
        message: 'Failed login attempt (invalid credentials).',
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
      });
    }

    if (portal === 'admin' && !['admin', 'staff'].includes(admin.role)) {
      await logSecurityEvent({
        req,
        type: 'UNAUTHORIZED_PORTAL_LOGIN',
        severity: 'high',
        username: identifier,
        message: `Role "${admin.role}" attempted login on standard Admin portal.`,
      });
      return res.status(403).json({
        success: false,
        message: 'Access denied. Please use your dedicated portal login.',
      });
    }

    if (portal === 'superadmin' && admin.role !== 'superadmin') {
      await logSecurityEvent({
        req,
        type: 'UNAUTHORIZED_PORTAL_LOGIN',
        severity: 'high',
        username: identifier,
        message: `Role "${admin.role}" attempted Super Admin login.`,
      });
      return res.status(403).json({
        success: false,
        message: 'Access denied. Super Admin privileges required.',
      });
    }

    if (portal === 'developer' && admin.role !== 'developer') {
      await logSecurityEvent({
        req,
        type: 'UNAUTHORIZED_DEV_LOGIN',
        severity: 'critical',
        username: identifier,
        message: `Non-developer (${admin.role}) attempted hidden Developer login.`,
      });
      return res.status(403).json({
        success: false,
        message: 'Access denied. Developer credentials required.',
      });
    }

    if (admin.isBlocked || admin.isActive === false) {
      await logSecurityEvent({
        req,
        type: 'BLOCKED_LOGIN_ATTEMPT',
        severity: 'high',
        username: identifier,
        message: admin.blockedReason || 'Blocked admin attempted login.',
      });
      return res.status(403).json({
        success: false,
        message: admin.blockedReason
          ? `Account blocked: ${admin.blockedReason}`
          : 'Your admin account has been suspended or blocked.',
      });
    }

    if (process.env.NODE_ENV !== 'test' && admin.role !== 'developer') {
      const secConfig = await SecurityConfig.findOne({ key: 'global' }).lean();
      if (secConfig?.lockdownMode) {
        return res.status(503).json({
          success: false,
          message:
            secConfig.lockdownReason ||
            'System is currently in emergency security lockdown mode.',
        });
      }
      if (secConfig?.disableAdmins && admin.role === 'admin') {
        return res.status(503).json({
          success: false,
          message:
            secConfig.lockdownReason ||
            'Admin access is currently disabled by Developer Security.',
        });
      }
      if (secConfig?.disableSuperAdmins && admin.role === 'superadmin') {
        return res.status(503).json({
          success: false,
          message:
            secConfig.lockdownReason ||
            'Super Admin access is currently disabled by Developer Security.',
        });
      }
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const ua = req.headers['user-agent'] || '';
    const device = parseDeviceInfo(ua);
    const session = await ActiveSession.create({
      admin: admin._id,
      adminName: admin.name,
      adminEmail: admin.email,
      adminRole: admin.role,
      ipAddress: getClientIp(req),
      ...device,
      loginAt: new Date(),
      lastActiveAt: new Date(),
    });

    await logAudit({
      req,
      admin,
      action: 'ADMIN_LOGIN',
      targetType: 'Auth',
      targetId: admin._id,
      targetLabel: `${admin.name} (${admin.email})`,
      details: `Signed in (${device.deviceType} • ${device.os} • ${device.browser})`,
    });

    const token = signToken(admin._id, session._id);
    res.json({
      success: true,
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        dojoLocation: admin.dojoLocation,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/registration-status
 * Public endpoint returning whether public registration or initial setup is enabled.
 */
export const getRegistrationStatus = async (req, res, next) => {
  try {
    const count = await Admin.countDocuments();
    res.json({
      success: true,
      hasInitialAdmin: count > 0,
      publicRegistrationEnabled: process.env.PUBLIC_REGISTRATION_ENABLED === 'true',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/register
 * - When 0 accounts exist: provisions the initial Super Admin (one-time only).
 * - When authenticated as Super Admin / Developer: creates any role (including Developer/Super Admin).
 * - When unauthenticated and PUBLIC_REGISTRATION_ENABLED=true: allows non-privileged roles only (Staff/Admin).
 */
export const registerAdmin = async (req, res, next) => {
  try {
    const existingCount = await Admin.countDocuments();
    const { name, email, username, password, role, dojoLocation } = req.body;
    const identifier = (email || username || '').toString().trim().toLowerCase();

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: 'Email / username is required.',
      });
    }

    let assignedRole = 'staff';

    if (existingCount === 0) {
      // Initial Super Admin can only be provisioned once
      assignedRole = 'superadmin';
    } else if (req.admin) {
      if (!['superadmin', 'developer'].includes(req.admin.role)) {
        return res.status(403).json({
          success: false,
          message: 'Only Super Admin or Developer can register new accounts.',
        });
      }
      const allowedAll = ['superadmin', 'developer', 'admin', 'staff'];
      assignedRole = allowedAll.includes(role) ? role : 'admin';
    } else {
      if (process.env.PUBLIC_REGISTRATION_ENABLED !== 'true') {
        return res.status(403).json({
          success: false,
          message: 'Public registration is currently disabled. Please contact your Super Admin.',
        });
      }
      const allowedPublicRoles = ['admin', 'superadmin', 'developer', 'staff'];
      assignedRole = allowedPublicRoles.includes(role) ? role : 'admin';
    }

    const duplicate = await Admin.findOne({ email: identifier });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const admin = await Admin.create({
      name: name.trim(),
      email: identifier,
      password,
      role: assignedRole,
      dojoLocation: dojoLocation || 'Abu Dhabi, UAE',
    });

    await logAudit({
      req,
      admin: req.admin || admin,
      action: 'REGISTER_ACCOUNT',
      targetType: 'Admin',
      targetId: admin._id,
      targetLabel: `${admin.name} (${admin.email})`,
      details: `Registered with role: ${admin.role}`,
    });

    const token = signToken(admin._id);
    res.status(201).json({
      success: true,
      message: `${admin.role} account created successfully.`,
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        dojoLocation: admin.dojoLocation,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Get logged-in admin profile.
 */
export const getMe = async (req, res) => {
  res.json({
    success: true,
    admin: {
      id: req.admin._id,
      name: req.admin.name,
      email: req.admin.email,
      role: req.admin.role,
      dojoLocation: req.admin.dojoLocation,
    },
  });
};

/**
 * PUT /api/auth/password
 * Update logged-in admin password.
 */
export const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const admin = await Admin.findById(req.admin._id).select('+password');

    if (!(await admin.matchPassword(currentPassword))) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    admin.password = newPassword;
    await admin.save();

    await logAudit({
      req,
      action: 'CHANGE_PASSWORD',
      targetType: 'Auth',
      targetId: admin._id,
      targetLabel: `${admin.name} (${admin.email})`,
      details: 'Updated own password',
    });

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/notifications
 * Returns notifications targeted to the logged-in user's role.
 */
export const getMyNotifications = async (req, res, next) => {
  try {
    const role = req.admin.role;
    const filter = role === 'developer' ? {} : { targetRole: { $in: ['all', role] } };

    const items = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const myId = String(req.admin._id);
    const notifications = items.map((n) => {
      const myReceipt = (n.readBy || []).find((r) => String(r.admin) === myId);
      return {
        _id: n._id,
        title: n.title,
        message: n.message,
        priority: n.priority,
        targetRole: n.targetRole,
        createdByName: n.createdByName,
        createdAt: n.createdAt,
        isRead: Boolean(myReceipt),
        readAt: myReceipt?.readAt || null,
      };
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, unreadCount, notifications });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/notifications/:id/read
 * Marks a notification as read by the logged-in user with timestamp.
 */
export const markNotificationRead = async (req, res, next) => {
  try {
    const notif = await Notification.findById(req.params.id);
    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    const myId = String(req.admin._id);
    const alreadyRead = notif.readBy.some((r) => String(r.admin) === myId);
    if (!alreadyRead) {
      notif.readBy.push({
        admin: req.admin._id,
        adminName: req.admin.name,
        adminEmail: req.admin.email,
        adminRole: req.admin.role,
        readAt: new Date(),
      });
      await notif.save();
    }

    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (error) {
    next(error);
  }
};
