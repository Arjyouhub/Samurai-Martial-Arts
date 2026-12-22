import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import ActiveSession from '../models/ActiveSession.js';
import SecurityConfig from '../models/SecurityConfig.js';
import { logSecurityEvent } from '../utils/auditLogger.js';

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized. Missing authentication token.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.id).select('-password');
    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Admin account no longer exists.',
      });
    }
    if (admin.isBlocked || admin.isActive === false) {
      return res.status(403).json({
        success: false,
        message: admin.blockedReason
          ? `Account blocked: ${admin.blockedReason}`
          : 'Your admin account has been suspended or blocked.',
      });
    }

    if (process.env.NODE_ENV !== 'test') {
      const config = await SecurityConfig.findOne({ key: 'global' }).lean();
      if (config && admin.role !== 'developer') {
        if (config.lockdownMode) {
          return res.status(503).json({
            success: false,
            message:
              config.lockdownReason ||
              'System is currently in emergency security lockdown mode.',
          });
        }
        if (config.disableAdmins && admin.role === 'admin') {
          return res.status(503).json({
            success: false,
            message:
              config.lockdownReason ||
              'Admin access is currently disabled by Developer Security.',
          });
        }
        if (config.disableSuperAdmins && admin.role === 'superadmin') {
          return res.status(503).json({
            success: false,
            message:
              config.lockdownReason ||
              'Super Admin access is currently disabled by Developer Security.',
          });
        }
      }
    }

    if (decoded.sid) {
      const session = await ActiveSession.findById(decoded.sid).lean();
      if (session?.isRevoked) {
        return res.status(401).json({
          success: false,
          message: 'Your session has been terminated by security administrator.',
        });
      }
      if (session) {
        ActiveSession.updateOne(
          { _id: decoded.sid },
          { $set: { lastActiveAt: new Date() } }
        ).catch(() => {});
      }
    }

    req.admin = admin;
    req.sessionId = decoded.sid || null;
    next();
  } catch (error) {
    await logSecurityEvent({
      req,
      type: 'INVALID_TOKEN',
      severity: 'low',
      message: 'Invalid or expired JWT token presented.',
    });
    return res.status(401).json({
      success: false,
      message: 'Not authorized. Invalid or expired token.',
    });
  }
};

export const optionalProtect = async (req, res, next) => {
  if (!req.headers.authorization || !req.headers.authorization.startsWith('Bearer ')) {
    return next();
  }
  return protect(req, res, next);
};

export const requireRoles = (...roles) => (req, res, next) => {
  if (!req.admin || !roles.includes(req.admin.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Insufficient privileges for this section.',
    });
  }
  next();
};
