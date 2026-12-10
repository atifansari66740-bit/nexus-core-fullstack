import { pool, query } from './pool.js';
import { env } from '../config/env.js';

const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  handle VARCHAR(60) UNIQUE,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role_title VARCHAR(100) DEFAULT 'Workspace Architect',
  bio TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  account_status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL,
  owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  plan VARCHAR(40) DEFAULT 'enterprise',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(40) UNIQUE NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  code VARCHAR(80) UNIQUE NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_name VARCHAR(40) NOT NULL DEFAULT 'owner',
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_jti VARCHAR(120) UNIQUE NOT NULL,
  device_info VARCHAR(200) DEFAULT 'Web Client',
  ip_address VARCHAR(80) DEFAULT '0.0.0.0',
  is_revoked BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  event_type VARCHAR(80) NOT NULL,
  source VARCHAR(80) DEFAULT 'system',
  payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  metric_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category VARCHAR(60) NOT NULL,
  metric_key VARCHAR(80) NOT NULL,
  metric_value NUMERIC(14, 2) NOT NULL DEFAULT 0,
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  provider VARCHAR(80) NOT NULL,
  version VARCHAR(40) DEFAULT 'v1.0',
  status VARCHAR(30) DEFAULT 'active',
  latency_ms INTEGER DEFAULT 140,
  accuracy_pct NUMERIC(5, 2) DEFAULT 98.40,
  monthly_calls INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  method VARCHAR(10) NOT NULL,
  endpoint VARCHAR(200) NOT NULL,
  status_code INTEGER NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) UNIQUE NOT NULL,
  region VARCHAR(60) DEFAULT 'ap-southeast-1',
  status VARCHAR(30) DEFAULT 'operational',
  uptime_pct NUMERIC(6, 3) DEFAULT 99.990,
  latency_ms INTEGER DEFAULT 24,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  severity VARCHAR(30) DEFAULT 'minor',
  status VARCHAR(30) DEFAULT 'resolved',
  summary TEXT DEFAULT '',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(120) NOT NULL,
  resource VARCHAR(120) NOT NULL,
  severity VARCHAR(30) DEFAULT 'info',
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  category VARCHAR(40) DEFAULT 'system',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  provider VARCHAR(80) NOT NULL,
  category VARCHAR(60) DEFAULT 'cloud',
  status VARCHAR(30) DEFAULT 'connected',
  config JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  label VARCHAR(120) NOT NULL,
  key_prefix VARCHAR(24) NOT NULL,
  key_hash TEXT NOT NULL,
  scopes TEXT[] DEFAULT ARRAY['read', 'write'],
  is_active BOOLEAN DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_workspace_created ON events(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_workspace_date ON analytics_records(workspace_id, metric_date DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace_created ON audit_logs(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);
`;

async function seedDefaults() {
  await query(`
    INSERT INTO roles (name, description) VALUES
      ('owner', 'Full workspace control, billing, security, and member management'),
      ('admin', 'Manage services, models, integrations, and operational settings'),
      ('analyst', 'View analytics, reports, audit logs, and run AI queries'),
      ('viewer', 'Read-only access to dashboards and live telemetry')
    ON CONFLICT (name) DO NOTHING;
  `);

  await query(`
    INSERT INTO permissions (code, description) VALUES
      ('workspace:manage', 'Update workspace settings and members'),
      ('models:write', 'Deploy and configure AI models'),
      ('security:manage', 'Rotate API keys and revoke sessions'),
      ('telemetry:read', 'Read analytics, health, and audit logs')
    ON CONFLICT (code) DO NOTHING;
  `);

  await query(`
    INSERT INTO services (name, region, status, uptime_pct, latency_ms) VALUES
      ('Core API Gateway', 'ap-southeast-1', 'operational', 99.995, 18),
      ('Neon PostgreSQL Cluster', 'ap-southeast-1', 'operational', 99.998, 12),
      ('Neural Inference Engine', 'ap-southeast-1', 'operational', 99.972, 114),
      ('Telemetry Stream Worker', 'ap-southeast-1', 'operational', 99.990, 29),
      ('Auth & Session Guard', 'ap-southeast-1', 'operational', 99.999, 9)
    ON CONFLICT (name) DO NOTHING;
  `);
}

async function run() {
  if (!env.databaseUrl) {
    console.error('ERROR: DATABASE_URL is empty in backend/.env');
    process.exit(1);
  }
  console.log('Connecting to Neon Cloud PostgreSQL...');
  await query(SCHEMA_SQL);
  await seedDefaults();

  const tablesRes = await query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name;
  `);

  console.log(`SUCCESS: ${tablesRes.rows.length} tables active in PostgreSQL:`);
  console.log(tablesRes.rows.map((r) => ` - ${r.table_name}`).join('\n'));
  await pool.end();
}

run().catch((err) => {
  console.error('DB Init Failed:', err.message);
  process.exit(1);
});
