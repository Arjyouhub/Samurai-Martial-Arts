import express from 'express';
import { body } from 'express-validator';
import {
  getMe,
  getMyNotifications,
  getRegistrationStatus,
  loginAdmin,
  markNotificationRead,
  registerAdmin,
  updatePassword,
} from '../controllers/authController.js';
import { optionalProtect, protect } from '../middleware/authMiddleware.js';
import { handleValidation } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.post(
  '/login',
  [
    body().custom((_, { req }) => {
      const id = (req.body?.username ?? req.body?.email ?? '').toString().trim();
      if (!id) throw new Error('Username is required.');
      return true;
    }),
    body('password').notEmpty().withMessage('Password is required.'),
    handleValidation,
  ],
  loginAdmin
);

router.get('/registration-status', getRegistrationStatus);

router.post(
  '/register',
  optionalProtect,
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body().custom((_, { req }) => {
      const id = (req.body?.email ?? req.body?.username ?? '').toString().trim();
      if (!id) throw new Error('Email / username is required.');
      return true;
    }),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters.'),
    body('role')
      .optional()
      .isIn(['superadmin', 'developer', 'admin', 'staff'])
      .withMessage('Invalid role specified.'),
    handleValidation,
  ],
  registerAdmin
);

router.get('/me', protect, getMe);
router.get('/notifications', protect, getMyNotifications);
router.post('/notifications/:id/read', protect, markNotificationRead);

router.put(
  '/password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters.'),
    handleValidation,
  ],
  updatePassword
);

export default router;
