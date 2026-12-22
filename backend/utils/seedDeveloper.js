import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import Admin from '../models/Admin.js';

dotenv.config();

/**
 * CLI utility to provision or update the hidden Developer account from env/args:
 *   node utils/seedDeveloper.js <username> <password> [name]
 */
const [, , argUser, argPass, argName] = process.argv;
const username = (argUser || process.env.DEV_USERNAME || '').trim().toLowerCase();
const password = (argPass || process.env.DEV_PASSWORD || '').trim();
const name = (argName || process.env.DEV_NAME || 'System Developer').trim();

if (!username || !password) {
  console.error('Usage: node utils/seedDeveloper.js <username> <password> [name]');
  process.exit(1);
}

(async () => {
  try {
    await connectDB();
    let dev = await Admin.findOne({ email: username });
    if (dev) {
      dev.role = 'developer';
      dev.password = password;
      dev.name = name;
      dev.isActive = true;
      dev.isBlocked = false;
      await dev.save();
      console.log(`Developer account updated: ${dev.email}`);
    } else {
      dev = await Admin.create({
        name,
        email: username,
        password,
        role: 'developer',
        dojoLocation: 'Abu Dhabi, UAE',
      });
      console.log(`Developer account created: ${dev.email}`);
    }
    process.exit(0);
  } catch (err) {
    console.error('Developer seed failed:', err.message);
    process.exit(1);
  }
})();
