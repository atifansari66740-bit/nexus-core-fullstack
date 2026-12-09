import { useState, useMemo, useEffect, useRef } from 'react';
import {
  Plug,
  Settings,
  RotateCcw,
  RefreshCw,
  Send,
  Activity,
  Unplug,
  Sliders,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

const STORAGE_KEY = 'nexusCoreIntegrations_v1';
const MAX_QUEUE_SIZE = 50;
const MAX_DELIVERIES = 30;

const CATEGORIES = [
  'Communication',
  'DevOps & Incident',
  'Monitoring & Telemetry',
  'CRM & Business',
  'Cloud & Data',
];

const SYNC_INTERVALS = ['Real-time', '5 min', '15 min', 'Hourly'];
const SYNC_INTERVAL_MS = {
  'Real-time': 0,
  '5 min': 5 * 60000,
  '15 min': 15 * 60000,
  Hourly: 60 * 60000,
};

const ENVIRONMENTS = ['Production', 'Staging', 'Development'];
const RETRY_POLICIES = ['3 retries · Exponential', '5 retries · Linear', 'No retry'];
const MASKED_CRED_RE = /^(?:sec|nxc_[a-z0-9]{1,4})_••••••••••••(?:[a-z0-9]{4}|••••)$/i;

const ALL_TRIGGERS = [
  { id: 'incidents', label: 'Incidents & Outages' },
  { id: 'infra', label: 'Infrastructure Health' },
  { id: 'api_errors', label: 'API 4xx / 5xx Errors' },
  { id: 'ai_health', label: 'AI Model Alerts' },
  { id: 'audit', label: 'Audit Trail Events' },
];

const CATALOG = [
  {
    id: 'INT-SLACK',
    name: 'Slack',
    short: 'SL',
    accentCls: 'bg-emerald-500/15 border-emerald-500/35 text-nexus-accent',
    category: 'Communication',
    authType: 'OAuth 2.0 (Simulated)',
    targetLabel: 'Channel or Webhook URL',
    targetPlaceholder: '#nexus-ops-alerts',
    description:
      'Deliver real-time incident alerts, SLA warnings, and workspace summaries directly to Slack channels.',
    scopes: ['chat:write', 'channels:read', 'incoming-webhook'],
    defaultConnected: true,
    defaultTarget: '#nexus-ops-alerts',
    defaultSync: 'Real-time',
    defaultEnv: 'Production',
    defaultTriggers: ['incidents', 'infra', 'ai_health'],
  },
  {
    id: 'INT-TEAMS',
    name: 'Microsoft Teams',
    short: 'MT',
    accentCls: 'bg-blue-500/15 border-blue-500/35 text-nexus-blue',
    category: 'Communication',
    authType: 'Incoming Webhook',
    targetLabel: 'Teams Channel / Connector URL',
    targetPlaceholder: 'https://outlook.office.com/webhook/...',
    description:
      'Send adaptive operational cards and executive incident notifications to Microsoft Teams channels.',
    scopes: ['cards:send', 'channel:notify'],
    defaultConnected: false,
    defaultTarget: '',
    defaultSync: 'Real-time',
    defaultEnv: 'Production',
    defaultTriggers: ['incidents', 'infra'],
  },
  {
    id: 'INT-GITHUB',
    name: 'GitHub Enterprise',
    short: 'GH',
    accentCls: 'bg-purple-500/15 border-purple-500/35 text-nexus-purple',
    category: 'DevOps & Incident',
    authType: 'OAuth App / PAT',
    targetLabel: 'Organization / Repository',
    targetPlaceholder: 'northstar-labs/nexus-core',
    description:
      'Correlate deployment commits, pull requests, and workflow runs with platform latency and incidents.',
    scopes: ['repo:status', 'deployments:read', 'webhooks:write'],
    defaultConnected: true,
    defaultTarget: 'northstar-labs/nexus-core',
    defaultSync: 'Real-time',
    defaultEnv: 'Production',
    defaultTriggers: ['incidents', 'audit'],
  },
  {
    id: 'INT-PAGERDUTY',
    name: 'PagerDuty',
    short: 'PD',
    accentCls: 'bg-emerald-500/15 border-emerald-500/35 text-nexus-accent',
    category: 'DevOps & Incident',
    authType: 'Routing Key (Events v2)',
    targetLabel: 'Escalation Policy / Service',
    targetPlaceholder: 'Primary SRE Escalation',
    description:
      'Trigger automated on-call paging for Critical incidents and auto-resolve alerts when services recover.',
    scopes: ['events:trigger', 'incidents:resolve', 'schedules:read'],
    defaultConnected: true,
    defaultTarget: 'Primary SRE Escalation',
    defaultSync: 'Real-time',
    defaultEnv: 'Production',
    defaultTriggers: ['incidents', 'infra', 'api_errors'],
  },
  {
    id: 'INT-DATADOG',
    name: 'Datadog',
    short: 'DD',
    accentCls: 'bg-purple-500/15 border-purple-500/35 text-nexus-purple',
    category: 'Monitoring & Telemetry',
    authType: 'API & App Key',
    targetLabel: 'Datadog Site / Intake Region',
    targetPlaceholder: 'datadoghq.eu (EU1)',
    description:
      'Stream cluster CPU/memory metrics, uptime probes, and AI inference latency into Datadog dashboards.',
    scopes: ['metrics:write', 'logs:ingest', 'monitors:read'],
    defaultConnected: false,
    defaultTarget: '',
    defaultSync: '5 min',
    defaultEnv: 'Production',
    defaultTriggers: ['infra', 'ai_health'],
  },
  {
    id: 'INT-SENTRY',
    name: 'Sentry',
    short: 'SN',
    accentCls: 'bg-amber-500/15 border-amber-500/35 text-nexus-amber',
    category: 'Monitoring & Telemetry',
    authType: 'DSN / Auth Token',
    targetLabel: 'Sentry Project Slug',
    targetPlaceholder: 'northstar/api-gateway',
    description:
      'Link HTTP 5xx gateway errors and upstream worker exceptions directly to Sentry issue tracking.',
    scopes: ['issues:write', 'releases:read'],
    defaultConnected: false,
    defaultTarget: '',
    defaultSync: 'Real-time',
    defaultEnv: 'Staging',
    defaultTriggers: ['api_errors', 'incidents'],
  },
  {
    id: 'INT-HUBSPOT',
    name: 'HubSpot CRM',
    short: 'HS',
    accentCls: 'bg-amber-500/15 border-amber-500/35 text-nexus-amber',
    category: 'CRM & Business',
    authType: 'OAuth 2.0 (Simulated)',
    targetLabel: 'Portal ID / Pipeline',
    targetPlaceholder: 'portal-48219 · Enterprise Accounts',
    description:
      'Synchronize workspace health indicators, SLA compliance status, and usage summaries with CRM records.',
    scopes: ['crm.objects.companies.write', 'timeline:write'],
    defaultConnected: false,
    defaultTarget: '',
    defaultSync: 'Hourly',
    defaultEnv: 'Production',
    defaultTriggers: ['audit'],
  },
  {
    id: 'INT-SALESFORCE',
    name: 'Salesforce',
    short: 'SF',
    accentCls: 'bg-blue-500/15 border-blue-500/35 text-nexus-blue',
    category: 'CRM & Business',
    authType: 'OAuth 2.0 Connected App',
    targetLabel: 'Instance Subdomain',
    targetPlaceholder: 'northstar.my.salesforce.com',
    description:
      'Map enterprise workspace accounts and escalate critical SLA breach reports to account teams.',
    scopes: ['api', 'refresh_token', 'chatter_api'],
    defaultConnected: false,
    defaultTarget: '',
    defaultSync: 'Hourly',
    defaultEnv: 'Production',
    defaultTriggers: ['incidents', 'audit'],
  },
  {
    id: 'INT-AWS',
    name: 'AWS CloudWatch',
    short: 'AW',
    accentCls: 'bg-amber-500/15 border-amber-500/35 text-nexus-amber',
    category: 'Cloud & Data',
    authType: 'IAM Role ARN (Simulated)',
    targetLabel: 'Log Group / Region',
    targetPlaceholder: '/nexus/eu-west-1/telemetry',
    description:
      'Ingest regional cluster telemetry and archive structured audit & API gateway streams to CloudWatch.',
    scopes: ['logs:PutLogEvents', 'cloudwatch:PutMetricData'],
    defaultConnected: true,
    defaultTarget: '/nexus/eu-west-1/telemetry',
    defaultSync: '5 min',
    defaultEnv: 'Production',
    defaultTriggers: ['infra', 'api_errors', 'audit'],
  },
  {
    id: 'INT-WEBHOOK',
    name: 'Custom Webhook',
    short: 'WH',
    accentCls: 'bg-nexus-raised border-nexus-border text-nexus-text',
    category: 'Cloud & Data',
    authType: 'HMAC-SHA256 Signing Secret',
    targetLabel: 'Endpoint HTTPS URL',
    targetPlaceholder: 'https://hooks.yourcompany.io/nexus-events',
    description:
      'Forward signed JSON event payloads from NEXUS CORE to any internal automation endpoint.',
    scopes: ['webhook:deliver', 'hmac:sign'],
    defaultConnected: false,
    defaultTarget: '',
    defaultSync: 'Real-time',
    defaultEnv: 'Development',
    defaultTriggers: ['incidents', 'api_errors', 'audit'],
  },
];

const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

let deliverySeq = 1;
function makeDeliveryId() {
  deliverySeq = (deliverySeq + 1) % 9000;
  return `DLV-${Date.now().toString(36).toUpperCase()}-${String(1000 + deliverySeq)}`;
}

function maskSecret(val, allowPreserved = false) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (allowPreserved && MASKED_CRED_RE.test(s)) return s;
  const stripped = s.replace(/•/g, '').trim();
  if (!stripped || stripped.length < 8) return 'sec_••••••••••••••••';
  const rawTail = stripped.slice(-4);
  const safeTail = /^[a-z0-9]{4}$/i.test(rawTail) ? rawTail : '••••';
  return `sec_••••••••••••${safeTail}`;
}

function makeDemoSecret(id) {
  const slug = String(id || 'int').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(-4) || 'demo';
  const tail = Math.random().toString(16).slice(2, 6).padEnd(4, '0');
  return `nxc_${slug}_••••••••••••${tail}`;
}

function isValidHttpsUrl(raw) {
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === 'https:' &&
      Boolean(parsed.hostname) &&
      parsed.hostname.includes('.') &&
      !/\s/.test(raw)
    );
  } catch {
    return false;
  }
}

function validateConnectorTarget(cat, rawTarget) {
  const target = String(rawTarget || '').trim();
  if (!target || target.length < 3 || target.length > 200) {
    return { ok: false, error: `${cat.targetLabel} must be between 3 and 200 characters` };
  }
  if (cat.id === 'INT-WEBHOOK' || cat.id === 'INT-TEAMS') {
    if (!isValidHttpsUrl(target)) {
      return {
        ok: false,
        error: 'Enter a valid HTTPS URL with a real domain (e.g., https://hooks.company.io/events)',
      };
    }
    return { ok: true };
  }
  if (cat.id === 'INT-SLACK') {
    const isChannel = /^#[a-z0-9][a-z0-9_-]{1,78}$/i.test(target);
    if (!isChannel && !isValidHttpsUrl(target)) {
      return {
        ok: false,
        error: 'Enter a Slack channel (#ops-alerts) or a valid https:// webhook URL',
      };
    }
    return { ok: true };
  }
  if (cat.id === 'INT-GITHUB' || cat.id === 'INT-SENTRY') {
    if (!/^[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(target)) {
      return { ok: false, error: `Use "org/repo" format (e.g., ${cat.targetPlaceholder})` };
    }
    return { ok: true };
  }
  if (cat.id === 'INT-SALESFORCE') {
    const isDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(target);
    if (!isDomain && !isValidHttpsUrl(target)) {
      return {
        ok: false,
        error: 'Enter a valid Salesforce domain (e.g., northstar.my.salesforce.com)',
      };
    }
    return { ok: true };
  }
  if (cat.id === 'INT-AWS') {
    if (!/^(\/[a-z0-9._/-]+|arn:aws:[a-z0-9:/_-]+)$/i.test(target)) {
      return {
        ok: false,
        error: 'Enter a CloudWatch Log Group (/nexus/eu-west-1/...) or valid arn:aws: ARN',
      };
    }
    return { ok: true };
  }
  if (!/[a-z0-9]/i.test(target)) {
    return { ok: false, error: `Enter a valid ${cat.targetLabel}` };
  }
  return { ok: true };
}

function getRetryConfig(settings) {
  if (!settings.autoRetry || settings.retryPolicy === 'No retry') {
    return { maxRetries: 0, label: 'No retry' };
  }
  if (settings.retryPolicy === '5 retries · Linear') {
    return { maxRetries: 5, label: '5 retries · Linear' };
  }
  return { maxRetries: 3, label: '3 retries · Exponential' };
}

function formatDateTime(iso) {
  if (!iso) return 'Never synced';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function formatShortTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function triggerLabel(id) {
  return ALL_TRIGGERS.find((t) => t.id === id)?.label || id;
}

function createDefaultWorkspaceState() {
  const now = Date.now();
  const items = {};
  CATALOG.forEach((item, idx) => {
    const connected = Boolean(item.defaultConnected);
    items[item.id] = {
      status: connected ? 'Connected' : 'Disconnected',
      target: item.defaultTarget || '',
      credentialPreview: connected ? makeDemoSecret(item.id) : '',
      syncInterval: item.defaultSync || 'Real-time',
      environment: item.defaultEnv || 'Production',
      triggers: [...(item.defaultTriggers || ['incidents'])],
      connectedAt: connected ? new Date(now - (idx + 2) * 3600000 * 6).toISOString() : null,
      lastSyncedAt: connected ? new Date(now - (idx * 7 + 3) * 60000).toISOString() : null,
      eventsDelivered: 0,
      eventsFailed: 0,
      queuedCount: 0,
      lastTestStatus: connected ? 'Demo connected (Phase 5 simulation)' : 'Not tested yet',
      lastDeliveryStatus: connected ? 'Idle — awaiting routed events' : 'Disconnected',
    };
  });
  return {
    items,
    settings: {
      outboundEnabled: true,
      autoRetry: true,
      signPayloads: true,
      defaultSync: 'Real-time',
      retryPolicy: '3 retries · Exponential',
    },
    deliveries: [],
    queue: [],
  };
}

function hydrateWorkspaceState(rawWs) {
  const def = createDefaultWorkspaceState();
  if (!rawWs || typeof rawWs !== 'object' || Array.isArray(rawWs)) return def;
  const items = {};
  CATALOG.forEach((cat) => {
    const saved = rawWs.items?.[cat.id];
    items[cat.id] = saved && typeof saved === 'object' ? { ...def.items[cat.id], ...saved } : def.items[cat.id];
  });
  const settings = { ...def.settings, ...(rawWs.settings || {}) };
  const queue = Array.isArray(rawWs.queue) ? rawWs.queue : [];
  const deliveries = Array.isArray(rawWs.deliveries) ? rawWs.deliveries : [];
  return recalcQueuedCounts({ items, settings, queue, deliveries });
}

function recalcQueuedCounts(wsState) {
  const counts = {};
  (wsState.queue || []).forEach((q) => {
    counts[q.integrationId] = (counts[q.integrationId] || 0) + 1;
  });
  const nextItems = {};
  CATALOG.forEach((cat) => {
    const cur = wsState.items[cat.id];
    nextItems[cat.id] = { ...cur, queuedCount: counts[cat.id] || 0 };
  });
  return { ...wsState, items: nextItems };
}

function upsertDelivery(deliveries, record) {
  const filtered = deliveries.filter((d) => d.id !== record.id);
  return [record, ...filtered].slice(0, MAX_DELIVERIES);
}

function applySimulatedDelivery(state, cat, evt) {
  const st = state.items[cat.id];
  const nowIso = new Date().toISOString();
  const retryCfg = getRetryConfig(state.settings);
  const totalAttempts = 1 + retryCfg.maxRetries;
  const signingLabel = state.settings.signPayloads
    ? 'HMAC-SHA256 (Sim. X-Nexus-Signature)'
    : 'Unsigned';
  const signingShort = state.settings.signPayloads ? 'Signed' : 'Unsigned';
  const deliveryId = evt.deliveryId || makeDeliveryId();

  let finalStatus = 'Delivered';
  let attempts = 1;
  let detailMsg = '';

  if (evt.deliveryMode === 'hard_fail') {
    attempts = totalAttempts;
    finalStatus = 'Failed';
    detailMsg =
      retryCfg.maxRetries > 0
        ? `Simulated 503 timeout — exhausted ${retryCfg.maxRetries} retries (${retryCfg.label})`
        : 'Simulated 503 timeout — auto-retry disabled';
  } else if (evt.deliveryMode === 'retry_recover') {
    if (retryCfg.maxRetries > 0) {
      attempts = 2;
      finalStatus = 'Delivered';
      detailMsg = `Attempt 1 failed (503) → recovered on retry #1 (${retryCfg.label})`;
    } else {
      attempts = 1;
      finalStatus = 'Failed';
      detailMsg = 'Attempt 1 failed (503) — retries disabled by policy';
    }
  } else {
    attempts = 1;
    finalStatus = 'Delivered';
    detailMsg = `200 OK simulated delivery to ${st.target || cat.name}`;
  }

  const updatedItem =
    finalStatus === 'Delivered'
      ? {
          ...st,
          eventsDelivered: (st.eventsDelivered || 0) + 1,
          lastSyncedAt: nowIso,
          lastDeliveryStatus:
            attempts > 1
              ? `Delivered after ${attempts - 1} retry (${signingShort})`
              : `Delivered (${signingShort})`,
        }
      : {
          ...st,
          eventsFailed: (st.eventsFailed || 0) + 1,
          lastDeliveryStatus: `Failed after ${attempts} ${
            attempts === 1 ? 'attempt' : 'attempts'
          }`,
        };

  const nextDeliveries = upsertDelivery(state.deliveries, {
    id: deliveryId,
    integrationId: cat.id,
    integrationName: cat.name,
    trigger: evt.trigger,
    title: evt.title,
    mode: evt.syncMode || 'Real-time',
    signing: signingLabel,
    attempts,
    retryPolicy: retryCfg.label,
    status: finalStatus,
    detail: evt.wasQueued ? `Flushed from queue · ${detailMsg}` : detailMsg,
    timestamp: nowIso,
  });

  return {
    outcome: finalStatus,
    nextState: {
      ...state,
      items: { ...state.items, [cat.id]: updatedItem },
      deliveries: nextDeliveries,
    },
  };
}

function computeQueueFlush(curState, forceAll = true, onlyIntegrationId = null) {
  const nowMs = Date.now();
  const due = [];
  const remaining = [];

  curState.queue.forEach((qItem) => {
    const cat = CATALOG_BY_ID[qItem.integrationId];
    const st = cat ? curState.items[cat.id] : null;
    if (!cat || !st || st.status !== 'Connected') return;
    if (onlyIntegrationId && qItem.integrationId !== onlyIntegrationId) {
      remaining.push(qItem);
      return;
    }
    const intervalMs = SYNC_INTERVAL_MS[st.syncInterval] || 0;
    const elapsed = nowMs - new Date(qItem.queuedAt).getTime();
    if (forceAll || elapsed >= intervalMs) {
      due.push(qItem);
    } else {
      remaining.push(qItem);
    }
  });

  if (!due.length) {
    return { nextState: curState, delivered: 0, failed: 0 };
  }

  let working = { ...curState, queue: remaining };
  let delivered = 0;
  let failed = 0;

  due.forEach((qItem) => {
    const cat = CATALOG_BY_ID[qItem.integrationId];
    const st = working.items[cat.id];
    if (!cat || !st || st.status !== 'Connected') return;
    const syncLabel = onlyIntegrationId
      ? 'Real-time Switch Flush'
      : forceAll
      ? `Manual Flush (${st.syncInterval})`
      : `Auto-Sync (${st.syncInterval})`;
    const res = applySimulatedDelivery(working, cat, {
      deliveryId: qItem.deliveryId,
      trigger: qItem.trigger,
      title: qItem.title,
      detail: qItem.detail,
      deliveryMode: qItem.deliveryMode,
      syncMode: syncLabel,
      wasQueued: true,
    });
    working = res.nextState;
    if (res.outcome === 'Delivered') delivered += 1;
    else failed += 1;
  });

  return { nextState: recalcQueuedCounts(working), delivered, failed };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const hydrated = {};
    Object.keys(parsed).forEach((wsId) => {
      hydrated[wsId] = hydrateWorkspaceState(parsed[wsId]);
    });
    return hydrated;
  } catch {
    return {};
  }
}

function getDeliveryBadgeVariant(status) {
  if (status === 'Delivered') return 'success';
  if (status === 'Queued') return 'info';
  if (status === 'Cancelled') return 'warning';
  return 'danger';
}

function ToggleSwitch({ id, checked, onChange, label, description }) {
  return (
    <div className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-semibold text-nexus-text cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-nexus-muted mt-0.5 leading-relaxed">{description}</p>
      </div>
      <label htmlFor={id} className="relative inline-flex items-center cursor-pointer shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only peer"
        />
        <span className="w-11 h-6 rounded-full bg-[#273142] peer-checked:bg-nexus-accent transition-colors flex items-center px-0.5">
          <span
            className={`w-5 h-5 rounded-full transition-transform ${
              checked ? 'translate-x-5 bg-[#080b12]' : 'translate-x-0 bg-white'
            }`}
          />
        </span>
      </label>
    </div>
  );
}

export default function Integrations() {
  const { showToast, workspaceName, workspaceId, accountPaused } = useNexus();
  const activeWsId = workspaceId || 'ws_northstar_9f42a';

  const [storeByWs, setStoreByWs] = useState(() => {
    const loaded = loadStore();
    if (!loaded[activeWsId]) {
      return { ...loaded, [activeWsId]: createDefaultWorkspaceState() };
    }
    return loaded;
  });

  const wsState = useMemo(() => {
    return storeByWs[activeWsId] || createDefaultWorkspaceState();
  }, [storeByWs, activeWsId]);

  const wsStateRef = useRef(wsState);
  wsStateRef.current = wsState;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storeByWs));
    } catch {
      // ignore storage errors
    }
  }, [storeByWs]);

  // Filters
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Dispatcher form
  const [dispatchTrigger, setDispatchTrigger] = useState('incidents');
  const [dispatchMode, setDispatchMode] = useState('normal');

  // Global Settings draft
  const [draftSettings, setDraftSettings] = useState(wsState.settings);
  useEffect(() => {
    setDraftSettings(wsState.settings);
  }, [wsState.settings]);

  // Modals
  const [detailId, setDetailId] = useState(null);
  const [configId, setConfigId] = useState(null);
  const [disconnectId, setDisconnectId] = useState(null);

  // Config Modal form fields
  const [cfgTarget, setCfgTarget] = useState('');
  const [cfgSecret, setCfgSecret] = useState('');
  const [cfgSync, setCfgSync] = useState('Real-time');
  const [cfgEnv, setCfgEnv] = useState('Production');
  const [cfgTriggers, setCfgTriggers] = useState(['incidents']);

  // 2-step safe Reset
  const [resetArmed, setResetArmed] = useState(false);
  const resetTimerRef = useRef(null);
  const settingsSectionRef = useRef(null);

  const commitWsState = (nextWsState) => {
    const clean = recalcQueuedCounts(nextWsState);
    setStoreByWs((prev) => ({ ...prev, [activeWsId]: clean }));
  };

  const guardPaused = () => {
    if (accountPaused) {
      showToast('Account is paused — reactivate your account to manage integrations', 'error');
      return true;
    }
    return false;
  };

  // Manual Flush Queue (Synchronous computation -> accurate toast)
  const handleManualFlush = () => {
    if (guardPaused()) return;
    if (!wsState.settings.outboundEnabled) {
      showToast('Outbound Event Delivery is paused in Integration Settings', 'error');
      return;
    }
    if (!wsState.queue.length) {
      showToast('No queued events waiting for scheduled sync');
      return;
    }

    const { nextState, delivered, failed } = computeQueueFlush(wsState, true, null);
    commitWsState(nextState);
    if (delivered + failed > 0) {
      showToast(
        `Scheduled sync flushed: ${delivered} delivered${failed ? `, ${failed} failed` : ''}`,
        failed && !delivered ? 'error' : 'success'
      );
    }
  };

  // 15s Background Auto-Sync Scheduler
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden || accountPaused) return;
      const cur = wsStateRef.current;
      if (!cur.settings.outboundEnabled || !cur.queue.length) return;
      const { nextState, delivered, failed } = computeQueueFlush(cur, false, null);
      if (delivered + failed > 0) {
        setStoreByWs((prev) => ({ ...prev, [activeWsId]: nextState }));
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [activeWsId, accountPaused]);

  // Dispatch Test Event Form Submit (Synchronous computation -> accurate toast)
  const handleDispatchEvent = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    if (!wsState.settings.outboundEnabled) {
      showToast(
        'Outbound Event Delivery is paused — enable it in Integration Settings first',
        'error'
      );
      return;
    }

    const titles = {
      incidents: 'Simulated Critical Incident alert (Analytics Engine APAC)',
      infra: 'Simulated Infrastructure health transition (Healthy → Degraded)',
      api_errors: 'API Error HTTP 503 on POST /v1/inference/chat (REQ-1052)',
      ai_health: 'Simulated AI Model health drop warning (87.4%)',
      audit: 'Simulated Governance Audit event routed to connectors',
    };
    const title = titles[dispatchTrigger] || 'Simulated platform event';

    let working = {
      ...wsState,
      items: { ...wsState.items },
      queue: [...wsState.queue],
      deliveries: [...wsState.deliveries],
    };

    let matched = 0;
    let delivered = 0;
    let queued = 0;
    let failed = 0;

    CATALOG.forEach((cat) => {
      const st = working.items[cat.id];
      if (!st || st.status !== 'Connected') return;
      if (!(st.triggers || []).includes(dispatchTrigger)) return;
      matched += 1;

      if (st.syncInterval !== 'Real-time') {
        const nowIso = new Date().toISOString();
        const deliveryId = makeDeliveryId();
        const signingLabel = working.settings.signPayloads
          ? 'HMAC-SHA256 (Sim. X-Nexus-Signature)'
          : 'Unsigned';

        while (working.queue.length >= MAX_QUEUE_SIZE) {
          const dropped = working.queue.shift();
          if (dropped) {
            const droppedCat = CATALOG_BY_ID[dropped.integrationId];
            working.deliveries = upsertDelivery(working.deliveries, {
              id: dropped.deliveryId || makeDeliveryId(),
              integrationId: dropped.integrationId,
              integrationName: droppedCat ? droppedCat.name : dropped.integrationId,
              trigger: dropped.trigger,
              title: dropped.title,
              mode: 'Queue Overflow',
              signing: 'None',
              attempts: 0,
              retryPolicy: 'No retry',
              status: 'Cancelled',
              detail: `Dropped oldest queued event: queue limit (${MAX_QUEUE_SIZE}) exceeded`,
              timestamp: nowIso,
            });
          }
        }

        working.queue.push({
          deliveryId,
          integrationId: cat.id,
          trigger: dispatchTrigger,
          title,
          detail: `Manual dispatch test (${dispatchMode})`,
          deliveryMode: dispatchMode,
          queuedAt: nowIso,
        });

        const qCount = working.queue.filter((q) => q.integrationId === cat.id).length;
        working.items[cat.id] = {
          ...st,
          queuedCount: qCount,
          lastDeliveryStatus: `Queued (${qCount} pending · ${st.syncInterval} auto-sync)`,
        };

        working.deliveries = upsertDelivery(working.deliveries, {
          id: deliveryId,
          integrationId: cat.id,
          integrationName: cat.name,
          trigger: dispatchTrigger,
          title,
          mode: `Queued (${st.syncInterval})`,
          signing: signingLabel,
          attempts: 0,
          retryPolicy: getRetryConfig(working.settings).label,
          status: 'Queued',
          detail: `Scheduled for automatic ${st.syncInterval} batch flush`,
          timestamp: nowIso,
        });
        queued += 1;
      } else {
        const res = applySimulatedDelivery(working, cat, {
          trigger: dispatchTrigger,
          title,
          detail: `Manual dispatch test (${dispatchMode})`,
          deliveryMode: dispatchMode,
          syncMode: 'Real-time',
          wasQueued: false,
        });
        working = res.nextState;
        if (res.outcome === 'Delivered') delivered += 1;
        else failed += 1;
      }
    });

    if (matched === 0) {
      showToast(
        `No connected integrations subscribed to "${triggerLabel(dispatchTrigger)}"`,
        'error'
      );
      return;
    }

    commitWsState(working);

    const parts = [];
    if (delivered) parts.push(`${delivered} delivered`);
    if (queued) parts.push(`${queued} queued`);
    if (failed) parts.push(`${failed} failed`);
    showToast(
      `Routed to ${matched} ${matched === 1 ? 'connector' : 'connectors'}: ${parts.join(', ')}`,
      failed && !delivered && !queued ? 'error' : 'success'
    );
  };

  // Open Connect / Configure Modal
  const openConfigureModal = (id) => {
    if (guardPaused()) return;
    const cat = CATALOG_BY_ID[id];
    if (!cat) return;
    const st = wsState.items[cat.id];
    const isConn = st.status === 'Connected';

    setDetailId(null);
    setConfigId(cat.id);
    setCfgTarget(st.target || (isConn ? '' : cat.defaultTarget || ''));
    setCfgSecret('');
    setCfgSync(
      isConn ? st.syncInterval : wsState.settings.defaultSync || cat.defaultSync || 'Real-time'
    );
    setCfgEnv(st.environment || 'Production');
    setCfgTriggers([...(st.triggers || cat.defaultTriggers || ['incidents'])]);
  };

  // Submit Connect / Configure Form (Atomic update + immediate flush when switching to Real-time)
  const handleSaveConfig = (e) => {
    e.preventDefault();
    if (guardPaused() || !configId) return;
    const cat = CATALOG_BY_ID[configId];
    if (!cat) return;

    const check = validateConnectorTarget(cat, cfgTarget);
    if (!check.ok) {
      showToast(check.error, 'error');
      return;
    }
    if (!cfgTriggers.length) {
      showToast('Select at least one event trigger', 'error');
      return;
    }

    const prevItem = wsState.items[cat.id];
    const wasConnected = prevItem.status === 'Connected';
    const nextSync = SYNC_INTERVALS.includes(cfgSync) ? cfgSync : 'Real-time';
    const nowIso = new Date().toISOString();
    const nextCred = cfgSecret.trim()
      ? maskSecret(cfgSecret.trim(), false)
      : prevItem.credentialPreview && MASKED_CRED_RE.test(prevItem.credentialPreview)
      ? prevItem.credentialPreview
      : makeDemoSecret(cat.id);

    let nextWs = {
      ...wsState,
      items: {
        ...wsState.items,
        [cat.id]: {
          ...prevItem,
          status: 'Connected',
          target: cfgTarget.trim(),
          syncInterval: nextSync,
          environment: ENVIRONMENTS.includes(cfgEnv) ? cfgEnv : 'Production',
          triggers: [...cfgTriggers],
          credentialPreview: nextCred,
          connectedAt: wasConnected ? prevItem.connectedAt : nowIso,
          lastDeliveryStatus: wasConnected
            ? prevItem.lastDeliveryStatus
            : 'Connected — awaiting routed events',
          lastTestStatus: `Simulated handshake OK (200) · ${formatShortTime(nowIso)}`,
        },
      },
    };

    let flushedCount = 0;
    if (
      nextSync === 'Real-time' &&
      (prevItem.queuedCount || 0) > 0 &&
      nextWs.settings.outboundEnabled
    ) {
      const flushRes = computeQueueFlush(nextWs, true, cat.id);
      nextWs = flushRes.nextState;
      flushedCount = flushRes.delivered + flushRes.failed;
    }

    commitWsState(nextWs);
    setConfigId(null);
    setCfgSecret('');
    showToast(
      flushedCount > 0
        ? `${cat.name} switched to Real-time · ${flushedCount} queued flushed`
        : wasConnected
        ? `${cat.name} configuration saved`
        : `${cat.name} connected (simulated)`
    );
  };

  // Test Handshake inside Details Modal
  const handleTestHandshake = (id) => {
    if (guardPaused()) return;
    const cat = CATALOG_BY_ID[id];
    if (!cat) return;
    const st = wsState.items[cat.id];
    if (!st || st.status !== 'Connected') return;
    const nowIso = new Date().toISOString();

    commitWsState({
      ...wsState,
      items: {
        ...wsState.items,
        [cat.id]: {
          ...st,
          lastTestStatus: `Simulated handshake OK (200) · ${formatShortTime(nowIso)}`,
        },
      },
    });
    showToast(`${cat.name} simulated handshake succeeded`);
  };

  // Execute Disconnect (Synchronous computation -> accurate cancelled count toast)
  const handleConfirmDisconnect = () => {
    if (guardPaused() || !disconnectId) return;
    const cat = CATALOG_BY_ID[disconnectId];
    if (!cat) return;

    const nowIso = new Date().toISOString();
    const cancelledItems = wsState.queue.filter((q) => q.integrationId === cat.id);
    const cancelledCount = cancelledItems.length;
    const nextQueue = wsState.queue.filter((q) => q.integrationId !== cat.id);
    let nextDeliveries = [...wsState.deliveries];

    cancelledItems.forEach((qItem) => {
      nextDeliveries = upsertDelivery(nextDeliveries, {
        id: qItem.deliveryId,
        integrationId: cat.id,
        integrationName: cat.name,
        trigger: qItem.trigger,
        title: qItem.title,
        mode: 'Queue Cancelled',
        signing: 'None',
        attempts: 0,
        retryPolicy: 'No retry',
        status: 'Cancelled',
        detail: `Cancelled on disconnect of ${cat.name}`,
        timestamp: nowIso,
      });
    });

    commitWsState({
      ...wsState,
      queue: nextQueue,
      deliveries: nextDeliveries,
      items: {
        ...wsState.items,
        [cat.id]: {
          ...wsState.items[cat.id],
          status: 'Disconnected',
          credentialPreview: '',
          queuedCount: 0,
          lastTestStatus: 'Disconnected by administrator',
          lastDeliveryStatus:
            cancelledCount > 0
              ? `Disconnected (${cancelledCount} queued cancelled)`
              : 'Disconnected',
        },
      },
    });

    setDisconnectId(null);
    showToast(
      cancelledCount > 0
        ? `${cat.name} disconnected · ${cancelledCount} queued ${
            cancelledCount === 1 ? 'event' : 'events'
          } cancelled`
        : `${cat.name} disconnected`
    );
  };

  // Save Global Integration Settings
  const handleSaveGlobalSettings = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    commitWsState({
      ...wsState,
      settings: {
        outboundEnabled: Boolean(draftSettings.outboundEnabled),
        autoRetry: Boolean(draftSettings.autoRetry),
        signPayloads: Boolean(draftSettings.signPayloads),
        defaultSync: SYNC_INTERVALS.includes(draftSettings.defaultSync)
          ? draftSettings.defaultSync
          : 'Real-time',
        retryPolicy: RETRY_POLICIES.includes(draftSettings.retryPolicy)
          ? draftSettings.retryPolicy
          : '3 retries · Exponential',
      },
    });
    showToast('Integration settings saved');
  };

  // 2-step Reset Integrations
  const handleResetIntegrations = () => {
    if (guardPaused()) return;
    if (!resetArmed) {
      setResetArmed(true);
      showToast('Tap "Confirm Reset?" within 4s to restore default integrations');
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setResetArmed(false), 4000);
      return;
    }
    setResetArmed(false);
    clearTimeout(resetTimerRef.current);
    commitWsState(createDefaultWorkspaceState());
    setActiveCategory('all');
    setSearch('');
    setStatusFilter('all');
    setDetailId(null);
    setConfigId(null);
    setDisconnectId(null);
    showToast('Integrations restored to defaults');
  };

  // KPIs
  const totalConnectors = CATALOG.length;
  const connectedList = CATALOG.filter((c) => wsState.items[c.id]?.status === 'Connected');
  const connectedCount = connectedList.length;
  const disconnectedCount = totalConnectors - connectedCount;
  const totalDelivered = CATALOG.reduce(
    (sum, c) => sum + (wsState.items[c.id]?.eventsDelivered || 0),
    0
  );
  const activeRoutes = wsState.settings.outboundEnabled
    ? connectedList.reduce((sum, c) => sum + (wsState.items[c.id]?.triggers?.length || 0), 0)
    : 0;

  // Filtered Connectors
  const filteredConnectors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATALOG.filter((c) => {
      const st = wsState.items[c.id];
      const matchCat = activeCategory === 'all' || c.category === activeCategory;
      const matchSt = statusFilter === 'all' || st.status === statusFilter;
      const blob = `${c.name} ${c.category} ${c.description} ${c.scopes.join(' ')} ${
        st.target
      } ${st.environment}`.toLowerCase();
      return matchCat && matchSt && (!q || blob.includes(q));
    });
  }, [wsState.items, activeCategory, statusFilter, search]);

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all' || activeCategory !== 'all');

  const detailCat = detailId ? CATALOG_BY_ID[detailId] : null;
  const detailState = detailCat ? wsState.items[detailCat.id] : null;

  const configCat = configId ? CATALOG_BY_ID[configId] : null;
  const configState = configCat ? wsState.items[configCat.id] : null;

  const disconnectCat = disconnectId ? CATALOG_BY_ID[disconnectId] : null;
  const disconnectState = disconnectCat ? wsState.items[disconnectCat.id] : null;
  const disconnectPendingCount = disconnectCat
    ? wsState.queue.filter((q) => q.integrationId === disconnectCat.id).length
    : 0;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              ECOSYSTEM &amp; CONNECTORS
            </span>
            <Badge variant="neutral">Simulated UI · Phase 6 Backend Auth</Badge>
            <button
              type="button"
              onClick={handleResetIntegrations}
              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 transition ${
                resetArmed
                  ? 'bg-rose-500/15 border-rose-500/40 text-nexus-danger font-bold'
                  : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border hover:border-nexus-accent/50 text-nexus-muted hover:text-nexus-accent'
              }`}
            >
              <RotateCcw className="w-2.5 h-2.5" />
              {resetArmed ? 'Confirm Reset?' : 'Reset Integrations'}
            </button>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Integrations
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-2xl">
            Connect third-party tools, configure event routing, and manage connector settings for{' '}
            <span className="font-semibold text-nexus-text">{workspaceName}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            settingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          className="h-10 px-4 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
        >
          <Settings className="w-3.5 h-3.5 text-nexus-accent" />
          Integration Settings
        </button>
      </div>

      {/* 4 INTEGRATION OVERVIEW KPIS (CONSISTENT SINGLE-COLUMN MOBILE STACK) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Available Connectors</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {totalConnectors}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Across 5 categories</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Connected (Sim.)</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {connectedCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Active in this workspace</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Disconnected</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-amber tabular-nums mt-2">
            {disconnectedCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Ready to configure</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Active Event Routes</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-blue tabular-nums mt-2">
            {activeRoutes}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2 tabular-nums">
            {wsState.settings.outboundEnabled
              ? `${totalDelivered} delivered · ${wsState.queue.length} queued`
              : 'Delivery paused in settings'}
          </div>
        </article>
      </div>

      {/* CATEGORY TABS + FULL-HEIGHT FILTER TOOLBAR */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border p-4 sm:p-5 shadow-lg space-y-4">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Integration categories"
        >
          {['all', ...CATEGORIES].map((cat) => {
            const isAct = activeCategory === cat;
            const count =
              cat === 'all'
                ? totalConnectors
                : CATALOG.filter((c) => c.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isAct}
                onClick={() => setActiveCategory(cat)}
                className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                  isAct
                    ? 'border-nexus-accent/50 bg-nexus-accent/15 text-nexus-accent'
                    : 'border-nexus-border bg-nexus-raised text-nexus-muted hover:text-nexus-text'
                }`}
              >
                <span>{cat === 'all' ? 'All Categories' : cat}</span>
                <span className="text-[10px] opacity-80 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label
              htmlFor="intSearchInput"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Search Integrations
            </label>
            <input
              id="intSearchInput"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search integrations, category, scope or channel..."
              autoComplete="off"
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="intStatusFilter"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Connection Status
            </label>
            <select
              id="intStatusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All Statuses</option>
              <option value="Connected">Connected (Sim.)</option>
              <option value="Disconnected">Disconnected</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={!hasFilters}
              onClick={() => {
                setActiveCategory('all');
                setSearch('');
                setStatusFilter('all');
                showToast('Integration filters reset');
              }}
              className="w-full h-10 px-4 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-nexus-muted pt-2 border-t border-nexus-border/60">
          <span className="font-semibold text-nexus-text inline-flex items-center gap-1.5">
            <Plug className="w-3.5 h-3.5 text-nexus-accent" />
            Showing {filteredConnectors.length} of {totalConnectors} integrations
          </span>
          <span>Tap any card to inspect details, connect, or configure routing</span>
        </div>
      </div>

      {/* INTEGRATION CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredConnectors.length ? (
          filteredConnectors.map((c) => {
            const st = wsState.items[c.id];
            const isConn = st.status === 'Connected';
            const metaLine = isConn
              ? `${st.target || 'Configured'} · ${st.syncInterval} · ${st.triggers.length} ${
                  st.triggers.length === 1 ? 'trigger' : 'triggers'
                }`
              : `${c.authType} · Simulated demo connector`;
            const deliveryLine = isConn
              ? `${st.eventsDelivered || 0} delivered${
                  st.queuedCount ? ` · ${st.queuedCount} queued` : ''
                } · ${st.lastDeliveryStatus || 'Idle'}`
              : 'Not connected';

            return (
              <article
                key={c.id}
                className={`rounded-2xl bg-nexus-panel border ${
                  isConn ? 'border-nexus-accent/35' : 'border-nexus-border'
                } hover:border-[#3b4a60] p-5 shadow-lg flex flex-col justify-between gap-4 transition`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border font-display font-bold text-xs flex items-center justify-center shrink-0 ${c.accentCls}`}
                      >
                        {c.short}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-sm text-nexus-text truncate">
                          {c.name}
                        </h3>
                        <span className="block text-[10px] text-nexus-muted mt-0.5 truncate">
                          {c.category}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <Badge variant={isConn ? 'success' : 'neutral'} dot>
                        {isConn ? 'Connected (Sim.)' : 'Disconnected'}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-xs text-nexus-muted leading-relaxed mt-3.5 line-clamp-2">
                    {c.description}
                  </p>

                  <div className="mt-3.5 p-2.5 rounded-xl bg-nexus-raised border border-nexus-border space-y-1">
                    <div
                      className={`font-mono text-[10px] truncate ${
                        isConn ? 'text-nexus-accent' : 'text-nexus-muted'
                      }`}
                    >
                      {metaLine}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 truncate tabular-nums">
                      {deliveryLine}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailId(c.id)}
                    className="h-8 px-3 rounded-lg bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-[11px] transition"
                  >
                    Details
                  </button>
                  <div className="flex items-center gap-1.5">
                    {isConn ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openConfigureModal(c.id)}
                          className="h-8 px-3 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-accent font-semibold text-[11px] transition"
                        >
                          Configure
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!guardPaused()) setDisconnectId(c.id);
                          }}
                          className="h-8 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-[11px] transition"
                        >
                          Disconnect
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openConfigureModal(c.id)}
                        className="h-8 px-3.5 rounded-lg bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-[11px] transition"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="md:col-span-2 xl:col-span-3 p-8 rounded-2xl bg-nexus-panel border border-nexus-border text-center text-xs text-nexus-muted">
            No integrations match your current search or filters.
          </div>
        )}
      </div>

      {/* SIMULATED EVENT ROUTING, AUTOMATIC SYNC & DELIVERY LOG */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-nexus-border">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                EVENT ROUTING &amp; DELIVERY LOG
              </span>
              <span className="px-2 py-0.5 rounded-full bg-nexus-raised border border-nexus-border text-[10px] font-mono text-nexus-blue tabular-nums">
                {wsState.queue.length} queued
              </span>
              <Badge variant={wsState.settings.outboundEnabled ? 'success' : 'warning'}>
                {wsState.settings.outboundEnabled
                  ? 'Auto-Sync Scheduler Active'
                  : 'Outbound Delivery Paused'}
              </Badge>
            </div>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <Activity className="w-4 h-4 text-nexus-accent" />
              Simulated Delivery Monitor
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Live routing from Incidents, Infrastructure, AI, Audit &amp; API Errors with automatic scheduled flush, retry, and signing.
            </p>
          </div>

          <button
            type="button"
            disabled={wsState.queue.length === 0 || !wsState.settings.outboundEnabled}
            onClick={handleManualFlush}
            className="h-10 px-3.5 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-accent font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Run Scheduled Sync Now
          </button>
        </div>

        {/* Test Event Dispatcher */}
        <form
          onSubmit={handleDispatchEvent}
          className="p-4 rounded-xl bg-nexus-raised/70 border border-nexus-border grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label
              htmlFor="intDispatchTrigger"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Event Trigger
            </label>
            <select
              id="intDispatchTrigger"
              value={dispatchTrigger}
              onChange={(e) => setDispatchTrigger(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              {ALL_TRIGGERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="intDispatchMode"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Delivery Outcome (Simulation)
            </label>
            <select
              id="intDispatchMode"
              value={dispatchMode}
              onChange={(e) => setDispatchMode(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="normal">Normal Delivery (200 OK)</option>
              <option value="retry_recover">Transient 503 → Test Auto-Retry Recovery</option>
              <option value="hard_fail">Persistent 503 → Exhaust Retries &amp; Fail</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
            >
              <Send className="w-3.5 h-3.5" />
              Dispatch Event
            </button>
          </div>
        </form>

        {/* Recent Delivery Results */}
        <div className="space-y-2">
          {wsState.deliveries.length ? (
            wsState.deliveries.slice(0, 8).map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={getDeliveryBadgeVariant(d.status)}>{d.status}</Badge>
                    <strong className="text-nexus-text">{d.integrationName}</strong>
                    <span className="px-2 py-0.5 rounded-md bg-nexus-bg border border-nexus-border font-mono text-[10px] text-nexus-muted">
                      {triggerLabel(d.trigger)}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{d.mode}</span>
                  </div>
                  <div className="text-[11px] text-nexus-text/90 mt-1.5 truncate">
                    {d.title}
                  </div>
                  <div className="text-[10px] font-mono text-nexus-muted mt-0.5">
                    {d.detail} · {d.signing}
                    {d.attempts > 0
                      ? ` · ${d.attempts} ${d.attempts === 1 ? 'attempt' : 'attempts'}`
                      : ''}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-nexus-muted tabular-nums shrink-0">
                  {formatDateTime(d.timestamp)}
                </span>
              </div>
            ))
          ) : (
            <div className="p-5 rounded-xl bg-nexus-raised/50 border border-nexus-border text-center text-xs text-nexus-muted">
              No simulated deliveries recorded yet. Dispatch a test event above to test live routing, queuing, retries, and payload signing.
            </div>
          )}
        </div>
      </section>

      {/* GLOBAL INTEGRATION SETTINGS CARD */}
      <section
        ref={settingsSectionRef}
        className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b border-nexus-border">
          <div>
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              INTEGRATION SETTINGS
            </span>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-nexus-accent" />
              Global Connector &amp; Delivery Settings
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Configure outbound delivery defaults, payload signing, and retry behavior for this workspace.
            </p>
          </div>
          <Badge variant={wsState.settings.outboundEnabled ? 'success' : 'warning'} dot>
            {wsState.settings.outboundEnabled ? 'Delivery Active' : 'Delivery Paused'}
          </Badge>
        </div>

        <form onSubmit={handleSaveGlobalSettings} className="space-y-4">
          <div className="divide-y divide-nexus-border/60">
            <ToggleSwitch
              id="intOutboundToggle"
              checked={Boolean(draftSettings.outboundEnabled)}
              onChange={(val) =>
                setDraftSettings((prev) => ({ ...prev, outboundEnabled: val }))
              }
              label="Outbound Event Delivery"
              description="Master switch to allow or pause simulated outbound syncs across all connected tools."
            />
            <ToggleSwitch
              id="intAutoRetryToggle"
              checked={Boolean(draftSettings.autoRetry)}
              onChange={(val) => setDraftSettings((prev) => ({ ...prev, autoRetry: val }))}
              label="Auto-Retry Failed Deliveries"
              description="Automatically retry transient 5xx or timeout webhook responses."
            />
            <ToggleSwitch
              id="intSignPayloadsToggle"
              checked={Boolean(draftSettings.signPayloads)}
              onChange={(val) =>
                setDraftSettings((prev) => ({ ...prev, signPayloads: val }))
              }
              label="HMAC-SHA256 Payload Signing"
              description="Attach simulated signature header status on outbound payloads (real secret signing in Phase 6)."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label
                htmlFor="intDefaultSyncSelect"
                className="block text-xs text-nexus-muted mb-1.5"
              >
                Default Sync Frequency (New Connectors)
              </label>
              <select
                id="intDefaultSyncSelect"
                value={draftSettings.defaultSync}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, defaultSync: e.target.value }))
                }
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="Real-time">Real-time</option>
                <option value="5 min">Every 5 minutes</option>
                <option value="15 min">Every 15 minutes</option>
                <option value="Hourly">Hourly</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="intRetryPolicySelect"
                className="block text-xs text-nexus-muted mb-1.5"
              >
                Retry Backoff Policy
              </label>
              <select
                id="intRetryPolicySelect"
                disabled={!draftSettings.autoRetry}
                value={draftSettings.retryPolicy}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, retryPolicy: e.target.value }))
                }
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {RETRY_POLICIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-nexus-border/60">
            <span className="text-[11px] text-nexus-muted">
              Phase 5 simulation layer · Real third-party OAuth &amp; encrypted vaults connect in Phase 6.
            </span>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs transition shrink-0"
            >
              Save Integration Settings
            </button>
          </div>
        </form>
      </section>

      {/* MODAL 1: INTEGRATION DETAILS */}
      <Modal
        open={Boolean(detailCat && detailState)}
        onClose={() => setDetailId(null)}
        eyebrow={detailCat ? detailCat.category.toUpperCase() : 'INTEGRATION'}
        title={detailCat ? detailCat.name : ''}
        maxWidth="max-w-xl"
      >
        {detailCat && detailState && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-xl border font-display font-bold text-sm flex items-center justify-center shrink-0 ${detailCat.accentCls}`}
              >
                {detailCat.short}
              </div>
              <div className="min-w-0 space-y-1">
                <Badge
                  variant={detailState.status === 'Connected' ? 'success' : 'neutral'}
                  dot
                >
                  {detailState.status === 'Connected' ? 'Connected (Sim.)' : 'Disconnected'}
                </Badge>
                <p className="text-xs text-nexus-muted leading-relaxed">
                  {detailCat.description}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Authentication Method
                </span>
                <strong className="block text-nexus-text mt-1">{detailCat.authType}</strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Target / Endpoint
                </span>
                <strong className="block font-mono text-[11px] text-nexus-accent truncate mt-1">
                  {detailState.status === 'Connected'
                    ? detailState.target || 'Default endpoint'
                    : 'Not configured'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Sync &amp; Environment
                </span>
                <strong className="block text-nexus-text mt-1">
                  {detailState.status === 'Connected'
                    ? `${detailState.environment} · ${detailState.syncInterval}`
                    : '—'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Masked Credential
                </span>
                <strong className="block font-mono text-[11px] text-nexus-text truncate mt-1">
                  {detailState.status === 'Connected'
                    ? detailState.credentialPreview || '[Masked]'
                    : 'None'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Events Delivered / Failed
                </span>
                <strong className="block font-mono text-[11px] text-nexus-accent tabular-nums mt-1">
                  {detailState.eventsDelivered || 0} delivered ·{' '}
                  {detailState.eventsFailed || 0} failed
                  {detailState.queuedCount ? ` · ${detailState.queuedCount} queued` : ''}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Last Delivery Status
                </span>
                <strong className="block text-nexus-text mt-1">
                  {detailState.lastDeliveryStatus || 'Idle'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Last Synced
                </span>
                <strong className="block font-mono text-[11px] text-nexus-text tabular-nums mt-1">
                  {detailState.status === 'Connected'
                    ? formatDateTime(detailState.lastSyncedAt)
                    : 'Never synced'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Handshake Status
                </span>
                <strong className="block text-nexus-blue mt-1">
                  {detailState.lastTestStatus || 'Not tested yet'}
                </strong>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-2">
                Required Scopes
              </div>
              <div className="flex flex-wrap gap-1.5">
                {detailCat.scopes.map((sc) => (
                  <span
                    key={sc}
                    className="px-2 py-0.5 rounded-md bg-nexus-bg border border-nexus-border font-mono text-[10px] text-slate-300"
                  >
                    {sc}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-2">
                Subscribed Event Triggers
              </div>
              <div className="flex flex-wrap gap-1.5">
                {detailState.status === 'Connected' && detailState.triggers.length ? (
                  detailState.triggers.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-0.5 rounded-full bg-nexus-accent/10 border border-nexus-accent/30 text-nexus-accent text-[10px] font-semibold"
                    >
                      {triggerLabel(t)}
                    </span>
                  ))
                ) : (
                  <span className="text-nexus-muted">No active event subscriptions</span>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-nexus-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={detailState.status !== 'Connected'}
                  onClick={() => handleTestHandshake(detailCat.id)}
                  className="h-9 px-3.5 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-nexus-accent" />
                  Test Handshake
                </button>
                {detailState.status === 'Connected' && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = detailCat.id;
                      setDetailId(null);
                      if (!guardPaused()) setDisconnectId(id);
                    }}
                    className="h-9 px-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-xs inline-flex items-center gap-1.5 transition"
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    Disconnect
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => openConfigureModal(detailCat.id)}
                className="h-9 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition"
              >
                {detailState.status === 'Connected'
                  ? 'Configure Connector'
                  : 'Connect Integration'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 2: CONNECT / CONFIGURE */}
      <Modal
        open={Boolean(configCat && configState)}
        onClose={() => setConfigId(null)}
        eyebrow={
          configState?.status === 'Connected'
            ? 'CONFIGURE INTEGRATION'
            : 'CONNECT INTEGRATION'
        }
        title={
          configCat
            ? configState?.status === 'Connected'
              ? `Configure ${configCat.name}`
              : `Connect ${configCat.name}`
            : ''
        }
        maxWidth="max-w-lg"
      >
        {configCat && configState && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border text-[11px] text-nexus-muted leading-relaxed">
              <strong className="text-nexus-text">Simulated Connection (Phase 5):</strong>{' '}
              Credentials are masked locally and never sent to external servers. Live OAuth &amp; secret vaults activate in Phase 6.
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div>
                <label htmlFor="intCfgTarget" className="block text-nexus-muted mb-1.5">
                  {configCat.targetLabel}
                </label>
                <input
                  id="intCfgTarget"
                  type="text"
                  required
                  value={cfgTarget}
                  onChange={(e) => setCfgTarget(e.target.value)}
                  placeholder={configCat.targetPlaceholder}
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text font-mono text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>

              <div>
                <label htmlFor="intCfgSecret" className="block text-nexus-muted mb-1.5">
                  API Token / Webhook Secret{' '}
                  <span className="text-[10px] text-nexus-muted">
                    {configState.status === 'Connected'
                      ? `(Current: ${configState.credentialPreview} · leave blank to keep)`
                      : '(Masked locally on save)'}
                  </span>
                </label>
                <input
                  id="intCfgSecret"
                  type="password"
                  autoComplete="off"
                  value={cfgSecret}
                  onChange={(e) => setCfgSecret(e.target.value)}
                  placeholder="Enter simulated token or leave blank to auto-generate"
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text font-mono text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="intCfgSync" className="block text-nexus-muted mb-1.5">
                    Sync Frequency
                  </label>
                  <select
                    id="intCfgSync"
                    value={cfgSync}
                    onChange={(e) => setCfgSync(e.target.value)}
                    className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                  >
                    {SYNC_INTERVALS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="intCfgEnv" className="block text-nexus-muted mb-1.5">
                    Environment
                  </label>
                  <select
                    id="intCfgEnv"
                    value={cfgEnv}
                    onChange={(e) => setCfgEnv(e.target.value)}
                    className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                  >
                    {ENVIRONMENTS.map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="text-nexus-muted mb-2">Event Triggers</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_TRIGGERS.map((t) => {
                    const checked = cfgTriggers.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-nexus-raised border border-nexus-border cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCfgTriggers((prev) => [...prev, t.id]);
                            } else {
                              setCfgTriggers((prev) => prev.filter((item) => item !== t.id));
                            }
                          }}
                          className="accent-[#53e5c2] w-4 h-4 shrink-0"
                        />
                        <span className="text-xs text-nexus-text">{t.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-nexus-border flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfigId(null)}
                  className="h-10 px-4 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] text-xs font-bold transition"
                >
                  {configState.status === 'Connected'
                    ? 'Save Configuration'
                    : `Connect ${configCat.name}`}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* MODAL 3: DISCONNECT CONFIRMATION */}
      <Modal
        open={Boolean(disconnectCat && disconnectState)}
        onClose={() => setDisconnectId(null)}
        eyebrow="CONFIRM DISCONNECT"
        title="Disconnect Integration?"
        maxWidth="max-w-md"
      >
        {disconnectCat && disconnectState && (
          <div className="space-y-4 text-xs">
            <p className="text-nexus-muted leading-relaxed">
              You are about to disconnect{' '}
              <strong className="text-nexus-text">{disconnectCat.name}</strong> (
              <span className="font-mono text-nexus-accent">
                {disconnectState.target || 'Default endpoint'}
              </span>
              ). Simulated credentials will be cleared and outbound routing to this connector will stop immediately.
            </p>

            <div
              className={`p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                disconnectPendingCount > 0
                  ? 'border-amber-500/35 bg-amber-500/10 text-nexus-amber'
                  : 'border-nexus-border bg-nexus-raised text-nexus-muted'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {disconnectPendingCount > 0
                  ? `Pending Queue Impact: ${disconnectPendingCount} queued ${
                      disconnectPendingCount === 1 ? 'event' : 'events'
                    } waiting for scheduled sync will be cancelled.`
                  : 'Pending Queue Impact: 0 queued events pending for this connector.'}
              </span>
            </div>

            <div className="pt-3 border-t border-nexus-border flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisconnectId(null)}
                className="h-10 px-4 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnect}
                className="h-10 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-nexus-danger text-xs font-bold transition"
              >
                Confirm Disconnect
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
