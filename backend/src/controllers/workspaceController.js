import crypto from 'crypto';
import { query } from '../db/pool.js';

async function resolveWorkspace(req) {
  if (req.workspaceId) {
    const ws = await query(
      `SELECT w.id, w.name, w.slug, w.plan, w.created_at, wm.role_name
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id
       WHERE w.id = $1 AND wm.user_id = $2
       LIMIT 1`,
      [req.workspaceId, req.user.id]
    );
    if (ws.rows[0]) return ws.rows[0];
  }

  const fallback = await query(
    `SELECT w.id, w.name, w.slug, w.plan, w.created_at, wm.role_name
     FROM workspaces w
     JOIN workspace_members wm ON wm.workspace_id = w.id
     WHERE wm.user_id = $1
     ORDER BY wm.joined_at ASC
     LIMIT 1`,
    [req.user.id]
  );
  return fallback.rows[0] || null;
}

async function ensureWorkspaceSeeded(workspaceId, userId) {
  const existingModels = await query(
    'SELECT COUNT(*)::int AS count FROM ai_models WHERE workspace_id = $1',
    [workspaceId]
  );
  if ((existingModels.rows[0]?.count || 0) > 0) return;

  await query(
    `INSERT INTO ai_models (workspace_id, name, provider, version, status, latency_ms, accuracy_pct, monthly_calls) VALUES
      ($1, 'Nexus-Reasoner-70B', 'Nexus Inference', 'v2.4', 'active', 118, 99.12, 482900),
      ($1, 'Anomaly-Sentinel-v3', 'Internal Guard', 'v3.1', 'active', 42, 98.75, 1290400),
      ($1, 'Forecast-Prophet-XL', 'Core Analytics', 'v1.9', 'active', 165, 97.80, 214500),
      ($1, 'Vision-Embed-Pro', 'Multimodal Grid', 'v1.2', 'standby', 210, 96.95, 64200)`,
    [workspaceId]
  );

  await query(
    `INSERT INTO integrations (workspace_id, provider, category, status, config) VALUES
      ($1, 'Neon PostgreSQL', 'database', 'connected', '{"region":"ap-southeast-1","ssl":true}'::jsonb),
      ($1, 'GitHub Actions', 'devops', 'connected', '{"repo":"nexus-core-fullstack"}'::jsonb),
      ($1, 'Slack Enterprise', 'alerts', 'connected', '{"channel":"#nexus-ops"}'::jsonb),
      ($1, 'AWS S3 Telemetry', 'storage', 'disconnected', '{"bucket":"nexus-cold-archive"}'::jsonb)`,
    [workspaceId]
  );

  await query(
    `INSERT INTO incidents (workspace_id, title, severity, status, summary, resolved_at) VALUES
      ($1, 'Elevated p95 latency on Inference Edge', 'minor', 'resolved', 'Auto-scaled 2 worker nodes in ap-southeast-1; latency normalized under 120ms.', NOW() - INTERVAL '18 hours'),
      ($1, 'Webhook retry spike from external CRM', 'warning', 'resolved', 'Rate-limiter absorbed burst traffic with zero dropped events.', NOW() - INTERVAL '3 days')`,
    [workspaceId]
  );

  await query(
    `INSERT INTO api_logs (workspace_id, method, endpoint, status_code, latency_ms, created_at) VALUES
      ($1, 'POST', '/api/v1/inference/analyze', 200, 114, NOW() - INTERVAL '4 minutes'),
      ($1, 'GET', '/api/v1/telemetry/stream', 200, 22, NOW() - INTERVAL '11 minutes'),
      ($1, 'POST', '/api/v1/events/ingest', 201, 31, NOW() - INTERVAL '25 minutes'),
      ($1, 'GET', '/api/v1/models/status', 200, 19, NOW() - INTERVAL '42 minutes'),
      ($1, 'POST', '/api/v1/security/verify-key', 401, 14, NOW() - INTERVAL '1 hour')`,
    [workspaceId]
  );

  await query(
    `INSERT INTO events (workspace_id, user_id, event_type, source, payload, created_at) VALUES
      ($1, $2, 'workspace.provisioned', 'control-plane', '{"tier":"enterprise","region":"ap-southeast-1"}'::jsonb, NOW() - INTERVAL '2 hours'),
      ($1, $2, 'model.deployed', 'ai-orchestrator', '{"model":"Nexus-Reasoner-70B","status":"active"}'::jsonb, NOW() - INTERVAL '50 minutes'),
      ($1, $2, 'telemetry.sync', 'neon-pg', '{"tables":16,"healthy":true}'::jsonb, NOW() - INTERVAL '10 minutes')`,
    [workspaceId, userId]
  );

  const days = [6, 5, 4, 3, 2, 1, 0];
  const throughput = [14200, 16850, 15900, 19400, 22100, 24800, 27350];
  const revenue = [4120, 4890, 4650, 5430, 6190, 6840, 7520];

  for (let i = 0; i < days.length; i++) {
    await query(
      `INSERT INTO analytics_records (workspace_id, metric_date, category, metric_key, metric_value)
       VALUES
         ($1, CURRENT_DATE - ($2::int * INTERVAL '1 day'), 'traffic', 'requests_count', $3),
         ($1, CURRENT_DATE - ($2::int * INTERVAL '1 day'), 'billing', 'usage_credits', $4)`,
      [workspaceId, days[i], throughput[i], revenue[i]]
    );
  }
}

export async function getWorkspaceBootstrap(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found for user.' });
    }

    await ensureWorkspaceSeeded(workspace.id, req.user.id);

    const [
      servicesRes,
      modelsRes,
      analyticsRes,
      logsRes,
      eventsRes,
      incidentsRes,
      auditRes,
      notifRes,
      integrationsRes,
      keysRes,
      membersRes,
    ] = await Promise.all([
      query('SELECT id, name, region, status, uptime_pct, latency_ms, updated_at FROM services ORDER BY name ASC'),
      query('SELECT * FROM ai_models WHERE workspace_id = $1 ORDER BY created_at ASC', [workspace.id]),
      query(
        `SELECT id, metric_date, category, metric_key, metric_value
         FROM analytics_records
         WHERE workspace_id = $1
         ORDER BY metric_date ASC`,
        [workspace.id]
      ),
      query(
        `SELECT id, method, endpoint, status_code, latency_ms, created_at
         FROM api_logs
         WHERE workspace_id = $1
         ORDER BY created_at DESC
         LIMIT 30`,
        [workspace.id]
      ),
      query(
        `SELECT id, event_type, source, payload, created_at
         FROM events
         WHERE workspace_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [workspace.id]
      ),
      query(
        `SELECT id, title, severity, status, summary, resolved_at, created_at
         FROM incidents
         WHERE workspace_id = $1
         ORDER BY created_at DESC
         LIMIT 20`,
        [workspace.id]
      ),
      query(
        `SELECT a.id, a.action, a.resource, a.severity, a.details, a.created_at, u.full_name AS actor_name, u.email AS actor_email
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id
         WHERE a.workspace_id = $1
         ORDER BY a.created_at DESC
         LIMIT 40`,
        [workspace.id]
      ),
      query(
        `SELECT id, title, message, category, is_read, created_at
         FROM notifications
         WHERE user_id = $1 OR workspace_id = $2
         ORDER BY created_at DESC
         LIMIT 30`,
        [req.user.id, workspace.id]
      ),
      query(
        `SELECT id, provider, category, status, config, updated_at
         FROM integrations
         WHERE workspace_id = $1
         ORDER BY provider ASC`,
        [workspace.id]
      ),
      query(
        `SELECT id, label, key_prefix, scopes, is_active, last_used_at, created_at
         FROM api_keys
         WHERE workspace_id = $1
         ORDER BY created_at DESC`,
        [workspace.id]
      ),
      query(
        `SELECT wm.id, wm.role_name, wm.joined_at, u.id AS user_id, u.full_name, u.email, u.role_title, u.avatar_url, u.account_status
         FROM workspace_members wm
         JOIN users u ON u.id = wm.user_id
         WHERE wm.workspace_id = $1
         ORDER BY wm.joined_at ASC`,
        [workspace.id]
      ),
    ]);

    return res.json({
      success: true,
      workspace,
      services: servicesRes.rows,
      aiModels: modelsRes.rows,
      analytics: analyticsRes.rows,
      apiLogs: logsRes.rows,
      events: eventsRes.rows,
      incidents: incidentsRes.rows,
      auditLogs: auditRes.rows,
      notifications: notifRes.rows,
      integrations: integrationsRes.rows,
      apiKeys: keysRes.rows,
      members: membersRes.rows,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateWorkspaceSettings(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const name = req.body.name !== undefined ? String(req.body.name).trim() : workspace.name;
    const plan = req.body.plan !== undefined ? String(req.body.plan).trim() : workspace.plan;

    const updated = await query(
      `UPDATE workspaces
       SET name = $1, plan = $2
       WHERE id = $3
       RETURNING id, name, slug, plan, created_at`,
      [name || workspace.name, plan || workspace.plan, workspace.id]
    );

    await query(
      `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity, details)
       VALUES ($1, $2, 'workspace.updated', 'workspace_settings', 'info', $3::jsonb)`,
      [workspace.id, req.user.id, JSON.stringify({ name: updated.rows[0].name, plan: updated.rows[0].plan })]
    );

    return res.json({ success: true, workspace: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function createAiModel(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const name = String(req.body.name || '').trim();
    const provider = String(req.body.provider || 'Nexus Inference').trim();
    const version = String(req.body.version || 'v1.0').trim();

    if (!name) return res.status(400).json({ success: false, message: 'Model name is required.' });

    const inserted = await query(
      `INSERT INTO ai_models (workspace_id, name, provider, version, status, latency_ms, accuracy_pct, monthly_calls)
       VALUES ($1, $2, $3, $4, 'active', 125, 98.50, 0)
       RETURNING *`,
      [workspace.id, name, provider, version]
    );

    await query(
      `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity, details)
       VALUES ($1, $2, 'ai_model.deployed', 'ai_models', 'info', $3::jsonb)`,
      [workspace.id, req.user.id, JSON.stringify({ name, provider })]
    );

    return res.status(201).json({ success: true, model: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function toggleAiModel(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const updated = await query(
      `UPDATE ai_models
       SET status = CASE WHEN status = 'active' THEN 'standby' ELSE 'active' END
       WHERE id = $1 AND workspace_id = $2
       RETURNING *`,
      [req.params.id, workspace.id]
    );
    if (!updated.rows[0]) return res.status(404).json({ success: false, message: 'Model not found.' });

    return res.json({ success: true, model: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function createApiKey(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const label = String(req.body.label || 'Production Key').trim();
    const rawSecret = `nx_live_${crypto.randomBytes(20).toString('hex')}`;
    const keyPrefix = rawSecret.slice(0, 14) + '...';
    const keyHash = crypto.createHash('sha256').update(rawSecret).digest('hex');

    const inserted = await query(
      `INSERT INTO api_keys (workspace_id, user_id, label, key_prefix, key_hash, scopes)
       VALUES ($1, $2, $3, $4, $5, ARRAY['read', 'write'])
       RETURNING id, label, key_prefix, scopes, is_active, last_used_at, created_at`,
      [workspace.id, req.user.id, label, keyPrefix, keyHash]
    );

    await query(
      `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity, details)
       VALUES ($1, $2, 'api_key.created', 'api_keys', 'warning', $3::jsonb)`,
      [workspace.id, req.user.id, JSON.stringify({ label, keyPrefix })]
    );

    return res.status(201).json({
      success: true,
      apiKey: inserted.rows[0],
      plainTextKey: rawSecret,
    });
  } catch (err) {
    next(err);
  }
}

export async function revokeApiKey(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    await query(
      `UPDATE api_keys
       SET is_active = FALSE
       WHERE id = $1 AND workspace_id = $2`,
      [req.params.id, workspace.id]
    );

    await query(
      `INSERT INTO audit_logs (workspace_id, user_id, action, resource, severity, details)
       VALUES ($1, $2, 'api_key.revoked', 'api_keys', 'warning', $3::jsonb)`,
      [workspace.id, req.user.id, JSON.stringify({ keyId: req.params.id })]
    );

    return res.json({ success: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
}

export async function toggleIntegration(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const updated = await query(
      `UPDATE integrations
       SET status = CASE WHEN status = 'connected' THEN 'disconnected' ELSE 'connected' END,
           updated_at = NOW()
       WHERE id = $1 AND workspace_id = $2
       RETURNING *`,
      [req.params.id, workspace.id]
    );
    if (!updated.rows[0]) return res.status(404).json({ success: false, message: 'Integration not found.' });

    return res.json({ success: true, integration: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationsRead(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    const wsId = workspace?.id || null;

    if (req.params.id === 'all') {
      await query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE user_id = $1 OR workspace_id = $2`,
        [req.user.id, wsId]
      );
    } else {
      await query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE id = $1 AND (user_id = $2 OR workspace_id = $3)`,
        [req.params.id, req.user.id, wsId]
      );
    }

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function createEvent(req, res, next) {
  try {
    const workspace = await resolveWorkspace(req);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const eventType = String(req.body.eventType || 'custom.telemetry').trim();
    const source = String(req.body.source || 'web-console').trim();
    const payload = req.body.payload && typeof req.body.payload === 'object' ? req.body.payload : {};

    const inserted = await query(
      `INSERT INTO events (workspace_id, user_id, event_type, source, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING *`,
      [workspace.id, req.user.id, eventType, source, JSON.stringify(payload)]
    );

    return res.status(201).json({ success: true, event: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}
