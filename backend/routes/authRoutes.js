import express from 'express';
import { body } from 'express-validator';
import {
  getMe,
  loginAdmin,
  registerAdmin,
  updateCredentials,
  updatePassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleValidation } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.post(
  '/login',
  [
    body('email')
      .custom((value, { req }) => Boolean((value ?? req.body.username)?.toString().trim()))
      .withMessage('Username is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    handleValidation,
  ],
  loginAdmin
);

// Allows initial setup when 0 admins exist; otherwise requires valid admin JWT
router.post(
  '/register',
  async (req, res, next) => {
    const { default: Admin } = await import('../models/Admin.js');
    const count = await Admin.countDocuments();
    if (count > 0) return protect(req, res, next);
    next();
  },
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('email')
      .custom((value, { req }) => Boolean((value ?? req.body.username)?.toString().trim()))
      .withMessage('Username is required.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters.'),
    handleValidation,
  ],
  registerAdmin
);

router.get('/me', protect, getMe);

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

router.put(
  '/credentials',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.'),
    body('username').optional().trim().notEmpty().withMessage('Username cannot be empty.'),
    body('email').optional().trim().notEmpty().withMessage('Username cannot be empty.'),
    body('newPassword')
      .optional({ values: 'falsy' })
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters.'),
    handleValidation,
  ],
  updateCredentials
);

export default router;
