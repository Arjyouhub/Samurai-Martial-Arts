import BlockedIP from '../models/BlockedIP.js';
import { getClientIp, logSecurityEvent } from '../utils/auditLogger.js';

export const runtimeMetrics = {
  startedAt: Date.now(),
  totalRequests: 0,
  errorResponses: 0,
  blockedRequests: 0,
};

/**
 * Recursively strips keys starting with '$' or containing '.' to prevent
 * NoSQL operator injection in req.body, req.query, and req.params.
 */
const sanitizeObject = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizeObject);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizeObject(val);
    }
    return clean;
  }
  return value;
};

export const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }
  next();
};

/**
 * Tracks runtime metrics and blocks requests from IPs listed in BlockedIP.
 */
export const securityMonitorAndBlockGuard = async (req, res, next) => {
  runtimeMetrics.totalRequests += 1;
  res.on('finish', () => {
    if (res.statusCode >= 400) {
      runtimeMetrics.errorResponses += 1;
    }
  });

  if (process.env.NODE_ENV === 'test') return next();

  try {
    const ip = getClientIp(req);
    const blocked = await BlockedIP.findOne({ ipAddress: ip }).lean();
    if (blocked) {
      runtimeMetrics.blockedRequests += 1;
      await logSecurityEvent({
        req,
        type: 'BLOCKED_IP_ATTEMPT',
        severity: 'high',
        message: `Blocked IP attempted access (${blocked.reason || 'Security block'})`,
      });
      return res.status(403).json({
        success: false,
        message: 'Access denied. Your IP address has been blocked by security policy.',
      });
    }
  } catch {
    // Do not block legitimate traffic if DB check fails transiently
  }

  return next();
};

const loginAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 20;

/**
 * Lightweight per-IP rate limiter for authentication endpoints.
 */
export const authRateLimiter = async (req, res, next) => {
  if (process.env.NODE_ENV === 'test') return next();

  const key = getClientIp(req);
  const now = Date.now();

  // Prune expired entries to keep memory bounded
  if (loginAttempts.size > 500) {
    for (const [k, v] of loginAttempts.entries()) {
      if (now > v.resetAt) loginAttempts.delete(k);
    }
  }

  const entry = loginAttempts.get(key);

  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return next();
  }

  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    await logSecurityEvent({
      req,
      type: 'RATE_LIMIT_EXCEEDED',
      severity: 'high',
      username: req.body?.username || req.body?.email || '',
      message: `Exceeded ${MAX_ATTEMPTS} auth attempts within 15 minutes.`,
    });
    return res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
    });
  }

  return next();
};
