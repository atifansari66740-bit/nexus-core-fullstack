import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Missing Bearer token.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token.',
      });
    }

    const sessionRes = await query(
      `SELECT id, is_revoked, expires_at
       FROM user_sessions
       WHERE token_jti = $1 AND user_id = $2
       LIMIT 1`,
      [decoded.jti, decoded.sub]
    );

    const session = sessionRes.rows[0];
    if (!session || session.is_revoked || new Date(session.expires_at) <= new Date()) {
      return res.status(401).json({
        success: false,
        message: 'Session has expired or been signed out.',
      });
    }

    const userRes = await query(
      `SELECT id, full_name, handle, email, role_title, bio, avatar_url, account_status, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [decoded.sub]
    );

    const user = userRes.rows[0];
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found.',
      });
    }

    req.user = user;
    req.sessionJti = decoded.jti;
    req.workspaceId = decoded.workspaceId || null;
    next();
  } catch (err) {
    next(err);
  }
}
