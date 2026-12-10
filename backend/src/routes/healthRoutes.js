import { Router } from 'express';
import { env } from '../config/env.js';
import { testDbConnection } from '../db/pool.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const db = await testDbConnection();
    res.json({
      success: true,
      service: 'NEXUS CORE API',
      version: '1.0.0',
      environment: env.nodeEnv,
      databaseConnected: db.connected,
      databaseName: db.dbName || null,
      databaseTime: db.serverTime || null,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      service: 'NEXUS CORE API',
      databaseConnected: false,
      error: err.message,
    });
  }
});

export default router;
