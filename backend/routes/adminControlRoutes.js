import express from 'express';
import {
  blockIPAddress,
  createManagedAdmin,
  deleteDeveloperNotification,
  deleteManagedAdmin,
  getActiveSessions,
  getAuditLogs,
  getBlockedIPs,
  getDeveloperDatabaseActivity,
  getDeveloperNotifications,
  getDeveloperStatus,
  getSecurityEvents,
  listAdmins,
  revokeSession,
  sendDeveloperNotification,
  toggleLockdownMode,
  unblockIPAddress,
  updateManagedAdmin,
} from '../controllers/adminControlController.js';
import { protect, requireRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

// Super Admin: Admin Management & Audit Logs
router.get('/admins', requireRoles('superadmin', 'developer'), listAdmins);
router.post('/admins', requireRoles('superadmin', 'developer'), createManagedAdmin);
router.put('/admins/:id', requireRoles('superadmin', 'developer'), updateManagedAdmin);
router.delete('/admins/:id', requireRoles('superadmin', 'developer'), deleteManagedAdmin);
router.get('/audit-logs', requireRoles('superadmin', 'developer'), getAuditLogs);

// Developer ONLY: System Monitoring, Security Events, IP Blocklist, Lockdown
router.get('/developer/status', requireRoles('developer'), getDeveloperStatus);
router.get('/developer/database', requireRoles('developer'), getDeveloperDatabaseActivity);
router.get('/developer/sessions', requireRoles('developer'), getActiveSessions);
router.delete('/developer/sessions/:id', requireRoles('developer'), revokeSession);
router.get('/developer/security-events', requireRoles('developer'), getSecurityEvents);
router.get('/developer/blocked-ips', requireRoles('developer'), getBlockedIPs);
router.post('/developer/block-ip', requireRoles('developer'), blockIPAddress);
router.delete('/developer/block-ip/:id', requireRoles('developer'), unblockIPAddress);
router.put('/developer/lockdown', requireRoles('developer'), toggleLockdownMode);
router.get('/developer/notifications', requireRoles('developer'), getDeveloperNotifications);
router.post('/developer/notifications', requireRoles('developer'), sendDeveloperNotification);
router.delete('/developer/notifications/:id', requireRoles('developer'), deleteDeveloperNotification);

export default router;
