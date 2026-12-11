import mongoose from 'mongoose';

let connectionPromise = null;

/**
 * Connect to MongoDB using MONGO_URI (reusing cached connection in serverless).
 */
const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  try {
    if (!connectionPromise) {
      connectionPromise = mongoose.connect(process.env.MONGO_URI);
    }
    const conn = await connectionPromise;
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn.connection;
  } catch (error) {
    connectionPromise = null;
    console.error(`MongoDB connection error: ${error.message}`);
    if (process.env.VERCEL) {
      throw error;
    }
    process.exit(1);
  }
};

export default connectDB;
