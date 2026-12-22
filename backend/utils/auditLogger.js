import AuditLog from '../models/AuditLog.js';
import SecurityEvent from '../models/SecurityEvent.js';

export const getClientIp = (req) => {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req?.ip || req?.socket?.remoteAddress || 'unknown';
};

export const parseDeviceInfo = (userAgent = '') => {
  const ua = String(userAgent || '');
  const lower = ua.toLowerCase();

  let deviceType = 'Desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua)) deviceType = 'Tablet';
  else if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    deviceType = 'Mobile';
  } else if (/android/i.test(ua)) {
    deviceType = 'Mobile / Tablet';
  } else if (!ua || /curl|postman|powershell|node|insomnia/i.test(lower)) {
    deviceType = 'API Client';
  }

  let os = 'Unknown OS';
  if (/windows nt/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Unknown Browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/curl|powershell|node/i.test(lower)) browser = 'CLI / Script';

  return { deviceType, os, browser, userAgent: ua.slice(0, 300) };
};

/**
 * Records an admin action in AuditLog without failing the caller request.
 */
export const logAudit = async ({
  req = null,
  admin = null,
  action,
  targetType = 'System',
  targetId = '',
  targetLabel = '',
  details = '',
}) => {
  try {
    const actor = admin || req?.admin || null;
    await AuditLog.create({
      admin: actor?._id || null,
      adminName: actor?.name || 'System',
      adminEmail: actor?.email || '',
      adminRole: actor?.role || 'admin',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      targetLabel,
      details,
      ipAddress: req ? getClientIp(req) : '',
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

/**
 * Records a security event in SecurityEvent without failing the caller request.
 */
export const logSecurityEvent = async ({
  req = null,
  type,
  severity = 'medium',
  username = '',
  message = '',
}) => {
  try {
    await SecurityEvent.create({
      type,
      severity,
      ipAddress: req ? getClientIp(req) : '',
      method: req?.method || '',
      path: req?.originalUrl || req?.url || '',
      username,
      message,
    });
  } catch (err) {
    console.error('Security event log error:', err.message);
  }
};
