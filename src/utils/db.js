import mongoose from 'mongoose';
import dns from 'dns';

// Force Node.js (not the OS) to resolve DNS using Google's public DNS servers.
// This fixes "querySrv ECONNREFUSED" errors on networks/routers that block
// or mishandle SRV-type DNS lookups (common on college/ISP networks),
// without requiring any Windows network settings changes.
dns.setServers(['8.8.8.8', '8.8.4.4']);

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable in .env.local');
}

let cached = global.mongoose;
if (!cached) cached = global.mongoose = { conn: null, promise: null };

async function dbConnect() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, { bufferCommands: false });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

export default dbConnect;
