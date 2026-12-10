import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

const useSsl =
  env.databaseUrl.includes('neon.tech') ||
  env.databaseUrl.includes('sslmode=require') ||
  env.nodeEnv === 'production';

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

export async function query(text, params = []) {
  return pool.query(text, params);
}

export async function testDbConnection() {
  if (!env.databaseUrl) return { connected: false, reason: 'DATABASE_URL missing' };
  const res = await pool.query('SELECT NOW() AS server_time, current_database() AS db_name');
  return {
    connected: true,
    dbName: res.rows[0]?.db_name,
    serverTime: res.rows[0]?.server_time,
  };
}
