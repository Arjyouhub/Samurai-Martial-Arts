import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import app from '../app.js';
import { ensureDefaultAdmin } from '../utils/seedAdmin.js';

dotenv.config();

let initialized = false;

export default async function handler(req, res) {
  if (!initialized) {
    await connectDB();
    await ensureDefaultAdmin();
    initialized = true;
  }
  return app(req, res);
}
