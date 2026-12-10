import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool, query } from '../db/pool.js';

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function makeSlug(name) {
  const base = String(name || 'workspace')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'nexus';
  const rand = crypto.randomBytes(3).toString('hex');
  return `${base}-${rand}`;
}

async function issueSessionAndToken(user, workspaceId, req) {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const deviceInfo = String(req.headers['user-agent'] || 'Web Client').slice(0, 190);
  const ipAddress = String(req.ip || '127.0.0.1').slice(0, 75);

  await query(
    `INSERT INTO user_sessions (user_id, token_jti, device_info, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, jti, deviceInfo, ipAddress, expiresAt]
  );

  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      jti,
      workspaceId,
    },
    env.jwtSecret,
    { expiresIn: '7d' }
  );

  return { token, expiresAt };
}

export async function register(req, res, next) {
  const client = await pool.connect();
  try {
    const fullName = String(req.body.fullName || req.body.name || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const workspaceName = String(req.body.workspaceName || `${fullName || 'Nexus'} Workspace`).trim();

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const existing = await client.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const handleBase = email.split('@')[0].replace(/[^a-z0-9_]/g, '').slice(0, 20) || 'architect';
    const handle = `@${handleBase}_${crypto.randomBytes(2).toString('hex')}`;

    await client.query('BEGIN');

    const userInsert = await client.query(
      `INSERT INTO users (full_name, handle, email, password_hash, role_title)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, handle, email, role_title, bio, avatar_url, account_status, created_at`,
      [fullName, handle, email, passwordHash, 'Principal System Architect']
    );
    const user = userInsert.rows[0];

    const wsInsert = await client.query(
      `INSERT INTO workspaces (name, slug, owner_id, plan)
       VALUES ($1, $2, $3, 'enterprise')
       RETURNING id, name, slug, plan, created_at`,
      [workspaceName, makeSlug(workspaceName), user.id]
    );
    const workspace = wsInsert.rows[0];

    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role_name)
       VALUES ($1, $2, 'owner')`,
      [workspace.id, user.id]
    );

    await client.query(
      `INSERT INTO notifications (user_id, workspace_id, title, message, category)
       VALUES ($1, $2, $3, $4, 'system')`,
      [
        user.id,
        workspace.id,
        'Welcome to NEXUS CORE',
        `Workspace "${workspace.name}" is live on Neon PostgreSQL.`,
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity, details)
       VALUES ($1, $2, 'auth.register', 'user_account', 'info', $3::jsonb)`,
      [workspace.id, user.id, JSON.stringify({ email: user.email })]
    );

    await client.query('COMMIT');

    const { token, expiresAt } = await issueSessionAndToken(user, workspace.id, req);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      expiresAt,
      user,
      workspace,
      role: 'owner',
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

export async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const userRes = await query(
      `SELECT id, full_name, handle, email, password_hash, role_title, bio, avatar_url, account_status, created_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );
    const userRow = userRes.rows[0];

    if (!userRow) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const validPassword = await bcrypt.compare(password, userRow.password_hash);
    if (!validPassword) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const wsRes = await query(
      `SELECT w.id, w.name, w.slug, w.plan, w.created_at, wm.role_name
       FROM workspace_members wm
       JOIN workspaces w ON w.id = wm.workspace_id
       WHERE wm.user_id = $1
       ORDER BY wm.joined_at ASC
       LIMIT 1`,
      [userRow.id]
    );
    const workspaceRow = wsRes.rows[0] || null;

    const { password_hash, ...safeUser } = userRow;
    const { token, expiresAt } = await issueSessionAndToken(
      safeUser,
      workspaceRow?.id || null,
      req
    );

    if (workspaceRow?.id) {
      await query(
        `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity, details)
         VALUES ($1, $2, 'auth.login', 'user_session', 'info', $3::jsonb)`,
        [workspaceRow.id, safeUser.id, JSON.stringify({ email: safeUser.email })]
      );
    }

    return res.json({
      success: true,
      message: 'Signed in successfully',
      token,
      expiresAt,
      user: safeUser,
      workspace: workspaceRow
        ? {
            id: workspaceRow.id,
            name: workspaceRow.name,
            slug: workspaceRow.slug,
            plan: workspaceRow.plan,
            created_at: workspaceRow.created_at,
          }
        : null,
      role: workspaceRow?.role_name || 'owner',
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const wsRes = await query(
      `SELECT w.id, w.name, w.slug, w.plan, w.created_at, wm.role_name
       FROM workspace_members wm
       JOIN workspaces w ON w.id = wm.workspace_id
       WHERE wm.user_id = $1
       ORDER BY wm.joined_at ASC
       LIMIT 1`,
      [req.user.id]
    );
    const workspaceRow = wsRes.rows[0] || null;

    const sessionsRes = await query(
      `SELECT id, device_info, ip_address, created_at, expires_at, (token_jti = $2) AS is_current
       FROM user_sessions
       WHERE user_id = $1 AND is_revoked = FALSE AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 10`,
      [req.user.id, req.sessionJti]
    );

    return res.json({
      success: true,
      user: req.user,
      workspace: workspaceRow
        ? {
            id: workspaceRow.id,
            name: workspaceRow.name,
            slug: workspaceRow.slug,
            plan: workspaceRow.plan,
            created_at: workspaceRow.created_at,
          }
        : null,
      role: workspaceRow?.role_name || 'owner',
      activeSessions: sessionsRes.rows,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const fullName = req.body.fullName !== undefined ? String(req.body.fullName).trim() : req.user.full_name;
    const roleTitle = req.body.roleTitle !== undefined ? String(req.body.roleTitle).trim() : req.user.role_title;
    const bio = req.body.bio !== undefined ? String(req.body.bio).trim() : req.user.bio;
    const avatarUrl = req.body.avatarUrl !== undefined ? String(req.body.avatarUrl) : req.user.avatar_url;
    const accountStatus =
      req.body.accountStatus !== undefined && ['active', 'paused'].includes(req.body.accountStatus)
        ? req.body.accountStatus
        : req.user.account_status;

    const updated = await query(
      `UPDATE users
       SET full_name = $1,
           role_title = $2,
           bio = $3,
           avatar_url = $4,
           account_status = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING id, full_name, handle, email, role_title, bio, avatar_url, account_status, created_at`,
      [fullName || req.user.full_name, roleTitle, bio, avatarUrl, accountStatus, req.user.id]
    );

    return res.json({
      success: true,
      message: 'Profile updated in PostgreSQL',
      user: updated.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await query(
      `UPDATE user_sessions
       SET is_revoked = TRUE
       WHERE token_jti = $1 AND user_id = $2`,
      [req.sessionJti, req.user.id]
    );

    if (req.workspaceId) {
      await query(
        `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity)
         VALUES ($1, $2, 'auth.logout', 'user_session', 'info')`,
        [req.workspaceId, req.user.id]
      );
    }

    return res.json({
      success: true,
      message: 'Signed out and session revoked',
    });
  } catch (err) {
    next(err);
  }
}
