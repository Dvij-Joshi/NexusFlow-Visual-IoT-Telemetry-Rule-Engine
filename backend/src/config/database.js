const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  if (isConnected) {
    console.log('[Database] Already connected');
    return;
  }

  const primaryURI = process.env.MONGODB_URI;
  const fallbackURI = process.env.MONGODB_LOCAL_URI || 'mongodb://127.0.0.1:27017/nexusflow';

  // 1. Try primary MongoDB URI (e.g., Atlas)
  if (primaryURI) {
    try {
      console.log('[Database] Connecting to primary MongoDB...');
      const conn = await mongoose.connect(primaryURI, {
        serverSelectionTimeoutMS: 3500,
      });
      isConnected = true;
      console.log(`[Database] Connected to Primary MongoDB: ${conn.connection.host} (${conn.connection.name})`);
      setupListeners();
      return conn;
    } catch (error) {
      console.warn(`[Database Warning] Primary connection failed: ${error.message}`);
      console.log(`[Database] Attempting fallback to local MongoDB (${fallbackURI})...`);
    }
  }

  // 2. Fallback to local MongoDB
  try {
    const conn = await mongoose.connect(fallbackURI, {
      serverSelectionTimeoutMS: 3000,
    });
    isConnected = true;
    console.log(`[Database] Connected to Local MongoDB fallback: ${conn.connection.host} (${conn.connection.name})`);
    setupListeners();
    return conn;
  } catch (fallbackError) {
    console.error(`[Database Error] Local MongoDB fallback failed: ${fallbackError.message}`);
    // Keep server alive so HTTP and Socket.IO routes remain available
    return null;
  }
};

function setupListeners() {
  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('[Database] MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[Database] MongoDB connection error:', err.message);
  });
}

module.exports = connectDB;
