import { getActiveIdentity, hydrateIdentityData, scopedKey } from '../lib/accountIdentity';
import { useAuth } from '../context/AuthContext';
import { useState, useMemo, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  Building2,
  PlusCircle,
  RotateCcw,
  CheckCircle2,
  Pencil,
  Copy,
  RefreshCw,
  Save,
  Sliders,
  User,
  Shield,
  Key,
  Palette,
  Globe,
  Bell,
  Trash2,
  AlertTriangle,
  Smartphone,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

const WS_STORAGE_KEY = 'nexusCoreWorkspaces_v1';
const CFG_STORAGE_KEY = 'nexusCoreExtendedSettings_v1';

const WS_REGION_LABELS = {
  'eu-west-1': 'EU-West (Frankfurt)',
  'us-east-1': 'US-East (Virginia)',
  'ap-south-1': 'APAC (Singapore)',
};

let themeSwapSeq = 0;

function makeMaskedKey(...args) { return hydrateIdentityData(_raw_makeMaskedKey(...args)); }
function _raw_makeMaskedKey(env = 'Production') {
  const prefix =
    env === 'Production' ? 'nxc_live_' : env === 'Staging' ? 'nxc_stg_' : 'nxc_dev_';
  const h = () => Math.random().toString(16).slice(2, 6).padEnd(4, '0');
  return `${prefix}${h()}••••••••••••${h()}`;
}

function generateWorkspaceId(name) {
  const slug =
    String(name || 'workspace')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 12) || 'workspace';
  const suffix = Math.random().toString(16).slice(2, 7).padEnd(5, '0');
  return `ws_${slug}_${suffix}`;
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function isValidIpAllowlist(str) {
  const trimmed = String(str || '').trim();
  if (!trimmed) return true;
  const cidrRe = /^(\d{1,3}\.){3}\d{1,3}(\/([0-9]|[1-2][0-9]|3[0-2]))?$/;
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .every((entry) => {
      if (!cidrRe.test(entry)) return false;
      const ip = entry.split('/')[0];
      return ip.split('.').every((oct) => Number(oct) >= 0 && Number(oct) <= 255);
    });
}

async function copyTextReliably(text) {
  const value = String(text ?? '');
  if (!value) return false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // fall through
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

function createDefaultWorkspaces(...args) { return hydrateIdentityData(_raw_createDefaultWorkspaces(...args)); }
function _raw_createDefaultWorkspaces() {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'ws_northstar_9f42a',
      name: 'Northstar Labs',
      description:
        'Primary enterprise intelligence workspace for production AI inference, telemetry pipelines, and core API operations.',
      region: 'eu-west-1',
      status: 'Active',
      members: 5,
      createdAt: '2026-08-14T09:00:00.000Z',
      updatedAt: nowIso,
    },
    {
      id: 'ws_atlas_4d81e',
      name: 'Atlas Core AI',
      description:
        'Dedicated model evaluation, vector indexing, and high-throughput GPU inference workloads across US-East clusters.',
      region: 'us-east-1',
      status: 'Active',
      members: 12,
      createdAt: '2026-09-22T11:30:00.000Z',
      updatedAt: '2026-12-03T15:20:00.000Z',
    },
    {
      id: 'ws_horizon_7c19b',
      name: 'Horizon Edge Cloud',
      description:
        'Regional APAC analytics ingestion, low-latency gateway routing, and edge observability environment.',
      region: 'ap-south-1',
      status: 'Active',
      members: 8,
      createdAt: '2026-10-10T07:45:00.000Z',
      updatedAt: '2026-12-01T10:15:00.000Z',
    },
    {
      id: 'ws_meridian_2a65f',
      name: 'Meridian Archive',
      description:
        'Legacy staging environment kept offline for compliance audits and historical schema validation.',
      region: 'eu-west-1',
      status: 'Inactive',
      members: 3,
      createdAt: '2026-06-05T14:10:00.000Z',
      updatedAt: '2026-11-18T18:05:00.000Z',
    },
  ];
}

function _rawCreateDefaultExtendedSettings() {
  const now = Date.now();
  return {
    legacy: {
      incidentAlerts: true,
      weeklyDigest: true,
      modelWarnings: false,
      primaryApiKey: 'nxc_live_98a4••••••••••••7c21',
    },
    general: {
      timezone: 'Asia/Kolkata',
      locale: 'en-US',
      dateFormat: 'mdy-12',
      defaultPage: 'overview',
      autoSync: true,
    },
    account: {
      status: 'Active',
      recoveryEmail: 'security@northstarlabs.io',
      orgType: 'Technology & SaaS',
      loginAlerts: true,
      maintNotices: true,
      notifications: [
        {
          id: 'ACC-NOTIF-1',
          kind: 'login',
          title: 'New device sign-in verified (Mobile Chrome · Android)',
          detail:
            'Session SES-01 authenticated from Aligarh, IN. Login alert delivered to security@northstarlabs.io.',
          at: new Date(now - 14 * 60000).toISOString(),
        },
        {
          id: 'ACC-NOTIF-2',
          kind: 'maintenance',
          title: 'Scheduled EU-West control-plane maintenance window',
          detail:
            'Zero-downtime telemetry patch window scheduled for Sunday 02:00 UTC (estimated duration 15 min).',
          at: new Date(now - 42 * 60000).toISOString(),
        },
      ],
    },
    profile: {
      name: 'Mohd Arif',
      handle: '@arif_core',
      email: 'arif@northstarlabs.io',
      title: 'Platform Administrator',
      bio: 'Managing multi-workspace telemetry, AI infrastructure, and enterprise access controls.',
    },
    appearance: {
      theme: 'obsidian',
      accent: 'mint',
      density: 'comfortable',
      reduceMotion: false,
    },
    security: {
      twoFactor: true,
      enforceSso: false,
      sessionTimeout: '30m',
      ipAllowlist: '10.0.0.0/8, 172.16.0.0/12',
      sessions: [
        {
          id: 'SES-01',
          device: 'Mobile Chrome · Android',
          location: 'Aligarh, IN',
          lastSeen: 'Active now',
          current: true,
        },
        {
          id: 'SES-02',
          device: 'Nexus Web Console · Edge',
          location: 'Frankfurt, DE',
          lastSeen: '18 min ago',
          current: false,
        },
        {
          id: 'SES-03',
          device: 'CLI Worker · Node SDK',
          location: 'Virginia, US',
          lastSeen: '2 hrs ago',
          current: false,
        },
      ],
    },
    apiKeys: [
      {
        id: 'KEY-101',
        name: 'Primary Production Gateway',
        env: 'Production',
        maskedKey: 'nxc_live_98a4••••••••••••7c21',
        scopes: ['read:metrics', 'write:events', 'admin:keys'],
        status: 'Active',
        createdAt: '2026-09-12T10:00:00.000Z',
        lastUsed: '2 min ago',
      },
      {
        id: 'KEY-102',
        name: 'Analytics Ingestion Pipeline',
        env: 'Staging',
        maskedKey: 'nxc_stg_4b2e••••••••••••81f0',
        scopes: ['read:metrics', 'write:events'],
        status: 'Active',
        createdAt: '2026-10-28T14:20:00.000Z',
        lastUsed: '34 min ago',
      },
      {
        id: 'KEY-103',
        name: 'Legacy Audit Export Script',
        env: 'Development',
        maskedKey: 'nxc_dev_1d9c••••••••••••3a77',
        scopes: ['read:metrics'],
        status: 'Revoked',
        createdAt: '2026-07-04T08:15:00.000Z',
        lastUsed: 'Nov 14, 2026',
      },
    ],
    apiKeySeq: 104,
  };
}

function loadInitialWorkspaces(...args) { return hydrateIdentityData(_raw_loadInitialWorkspaces(...args)); }
function _raw_loadInitialWorkspaces() {
  try {
    const raw = localStorage.getItem(scopedKey(WS_STORAGE_KEY));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.workspaces) && parsed.workspaces.length) {
        const list = parsed.workspaces.map((w) => ({
          ...w,
          region: WS_REGION_LABELS[w.region] ? w.region : 'eu-west-1',
          status: w.status === 'Inactive' ? 'Inactive' : 'Active',
          members: Math.max(1, Number(w.members) || 1),
        }));
        if (!list.some((w) => w.status === 'Active')) list[0].status = 'Active';
        const matched = list.find((w) => w.id === parsed.activeId && w.status === 'Active');
        return {
          list,
          activeId: matched ? matched.id : list.find((w) => w.status === 'Active').id,
        };
      }
    }
  } catch {
    // fallback
  }
  const def = createDefaultWorkspaces();
  return { list: def, activeId: def[0].id };
}


function createDefaultExtendedSettings(...args) {
  const id = getActiveIdentity();
  const base = hydrateIdentityData(_rawCreateDefaultExtendedSettings(...args));
  if (base?.profile) {
    base.profile = {
      ...base.profile,
      name: id.name,
      handle: id.handle,
      email: id.email,
      title: id.title,
      bio: id.bio || base.profile.bio,
    };
  }
  if (base?.account) {
    base.account = {
      ...base.account,
      status: id.accountStatus,
      recoveryEmail: id.recoveryEmail,
    };
  }
  return base;
}

function loadInitialCfg(...args) { return hydrateIdentityData(_raw_loadInitialCfg(...args)); }
function _raw_loadInitialCfg() {
  const def = createDefaultExtendedSettings();
  try {
    const raw = localStorage.getItem(scopedKey(CFG_STORAGE_KEY));
    if (raw) {
      const saved = hydrateIdentityData(JSON.parse(raw));
      if (saved && typeof saved === 'object') {
        return {
          legacy: { ...def.legacy, ...(saved.legacy || {}) },
          general: { ...def.general, ...(saved.general || {}) },
          account: {
            ...def.account,
            ...(saved.account || {}),
            notifications: Array.isArray(saved.account?.notifications)
              ? saved.account.notifications
              : def.account.notifications,
          },
          profile: { ...def.profile, ...(saved.profile || {}) },
          appearance: { ...def.appearance, ...(saved.appearance || {}) },
          security: {
            ...def.security,
            ...(saved.security || {}),
            sessions: Array.isArray(saved.security?.sessions)
              ? saved.security.sessions
              : def.security.sessions,
          },
          apiKeys: Array.isArray(saved.apiKeys) ? saved.apiKeys : def.apiKeys,
          apiKeySeq: Number(saved.apiKeySeq) || 104,
        };
      }
    }
  } catch {
    // fallback
  }
  return def;
}

function applyAppearanceClasses(appearance) {
  const { theme, accent, density, reduceMotion } = appearance;

  document.body.classList.remove(
    'theme-midnight',
    'theme-light',
    'accent-blue',
    'accent-purple',
    'accent-amber',
    'density-compact',
    'motion-reduced'
  );
  if (theme === 'midnight') document.body.classList.add('theme-midnight');
  if (theme === 'light') document.body.classList.add('theme-light');
  if (accent === 'blue') document.body.classList.add('accent-blue');
  if (accent === 'purple') document.body.classList.add('accent-purple');
  if (accent === 'amber') document.body.classList.add('accent-amber');
  if (density === 'compact') document.body.classList.add('density-compact');
  if (reduceMotion) document.body.classList.add('motion-reduced');

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      theme === 'light' ? '#eef2f7' : theme === 'midnight' ? '#050816' : '#080b12'
    );
  }
}

function persistCfgImmediately(nextCfg) {
  try {
    localStorage.setItem(scopedKey(CFG_STORAGE_KEY), JSON.stringify(nextCfg));
    return true;
  } catch {
    return false;
  }
}

function ToggleSwitch({ id, checked, onChange, label, description, disabled = false }) {
  return (
    <div className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-semibold text-nexus-text cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-nexus-muted mt-0.5 leading-relaxed">{description}</p>
      </div>
      <label
        htmlFor={id}
        className={`relative inline-flex items-center shrink-0 ${
          disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <input
          id={id}
          type="checkbox"
          role="switch"
          disabled={disabled}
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

export default function Settings() {
  const nexus = useNexus();
  const { user: authUser } = useAuth();
  const { showToast } = nexus;

  // Multi-Workspace state
  const initWs = useMemo(() => loadInitialWorkspaces(), []);
  const [wsList, setWsList] = useState(initWs.list);
  const [activeWsId, setActiveWsId] = useState(initWs.activeId);
  const [wsSearch, setWsSearch] = useState('');
  const [wsStatusFilter, setWsStatusFilter] = useState('all');

  // Workspace Modal state
  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [wsEditId, setWsEditId] = useState('');
  const [wsFormName, setWsFormName] = useState('');
  const [wsFormDesc, setWsFormDesc] = useState('');
  const [wsFormRegion, setWsFormRegion] = useState('eu-west-1');
  const [wsFormStatus, setWsFormStatus] = useState('Active');

  // Extended Settings state
  const [cfg, setCfg] = useState(() => loadInitialCfg());

  // Core Workspace Profile draft
  const activeWs = useMemo(
    () =>
      wsList.find((w) => w.id === activeWsId) ||
      wsList.find((w) => w.status === 'Active') ||
      wsList[0],
    [wsList, activeWsId]
  );

  const [profileWsName, setProfileWsName] = useState(activeWs?.name || getActiveIdentity().workspaceName);
  const [profileWsRegion, setProfileWsRegion] = useState(activeWs?.region || 'eu-west-1');
  const [legacyNotifs, setLegacyNotifs] = useState(cfg.legacy);

  // Draft forms for Extended Modules
  const [draftGeneral, setDraftGeneral] = useState(cfg.general);
  const [draftAccount, setDraftAccount] = useState({
    recoveryEmail: cfg.account.recoveryEmail,
    orgType: cfg.account.orgType,
    loginAlerts: cfg.account.loginAlerts,
    maintNotices: cfg.account.maintNotices,
  });
  const [draftProfile, setDraftProfile] = useState(cfg.profile);
  const [draftSecurity, setDraftSecurity] = useState({
    twoFactor: cfg.security.twoFactor,
    enforceSso: cfg.security.enforceSso,
    sessionTimeout: cfg.security.sessionTimeout,
    ipAllowlist: cfg.security.ipAllowlist,
  });

  // New API Key form
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState('Production');
  const [newKeyScopes, setNewKeyScopes] = useState(['read:metrics', 'write:events']);
  const [apiKeyStatusFilter, setApiKeyStatusFilter] = useState('all');

  // 2-step safe confirmations
  const [wsResetArmed, setWsResetArmed] = useState(false);
  const [revokeAllArmed, setRevokeAllArmed] = useState(false);
  const wsResetTimerRef = useRef(null);
  const revokeAllTimerRef = useRef(null);

  const isAccountPaused = cfg.account.status === 'Paused';

  // Sync active workspace into profile form & global context
  useEffect(() => {
    if (!activeWs) return;
    setProfileWsName(activeWs.name);
    setProfileWsRegion(activeWs.region);
    nexus.setWorkspaceName?.(activeWs.name);
    nexus.setWorkspaceId?.(activeWs.id);
  }, [activeWs?.id, activeWs?.name, activeWs?.region]);

  // Persist workspaces
  useEffect(() => {
    try {
      localStorage.setItem(
        WS_STORAGE_KEY,
        JSON.stringify({ activeId: activeWsId, workspaces: wsList })
      );
    } catch {
      // ignore storage errors
    }
  }, [wsList, activeWsId]);

  // Persist extended settings + sync non-animated initial appearance & paused state
  useEffect(() => {
    applyAppearanceClasses(cfg.appearance);
    nexus.setAccountPaused?.(cfg.account.status === 'Paused');
    const id = setTimeout(() => persistCfgImmediately(cfg), 0);
    return () => clearTimeout(id);
  }, [cfg]);

  const guardPaused = () => {
    if (isAccountPaused) {
      showToast('Account is paused — reactivate your account to make changes', 'error');
      return true;
    }
    return false;
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({
      behavior: cfg.appearance.reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  // --- WORKSPACE MANAGEMENT HANDLERS ---
  const isDuplicateWsName = (name, excludeId = null) => {
    const norm = String(name || '').trim().toLowerCase();
    return wsList.some(
      (w) => w.id !== excludeId && w.name.trim().toLowerCase() === norm
    );
  };

  const openWsModal = (ws = null) => {
    if (guardPaused()) return;
    if (ws) {
      setWsEditId(ws.id);
      setWsFormName(ws.name);
      setWsFormDesc(ws.description);
      setWsFormRegion(ws.region);
      setWsFormStatus(ws.status);
    } else {
      setWsEditId('');
      setWsFormName('');
      setWsFormDesc('');
      setWsFormRegion('eu-west-1');
      setWsFormStatus('Active');
    }
    setWsModalOpen(true);
  };

  const handleSaveWsModal = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    const name = wsFormName.trim();
    const description = wsFormDesc.trim();
    if (!name || !description) return;

    if (isDuplicateWsName(name, wsEditId || null)) {
      showToast(`Workspace "${name}" already exists`, 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    if (wsEditId) {
      const target = wsList.find((w) => w.id === wsEditId);
      if (!target) return;

      if (target.status === 'Active' && wsFormStatus === 'Inactive') {
        const otherActive = wsList.find(
          (w) => w.id !== target.id && w.status === 'Active'
        );
        if (!otherActive) {
          showToast('At least one workspace must remain Active', 'error');
          return;
        }
        setWsList((prev) =>
          prev.map((w) =>
            w.id === target.id
              ? { ...w, name, description, region: wsFormRegion, status: 'Inactive', updatedAt: nowIso }
              : w
          )
        );
        if (target.id === activeWsId) {
          setActiveWsId(otherActive.id);
          setWsModalOpen(false);
          showToast(`Updated ${name} · Switched to ${otherActive.name}`);
          return;
        }
      } else {
        setWsList((prev) =>
          prev.map((w) =>
            w.id === target.id
              ? { ...w, name, description, region: wsFormRegion, status: wsFormStatus, updatedAt: nowIso }
              : w
          )
        );
      }
      setWsModalOpen(false);
      showToast(`Workspace "${name}" updated`);
    } else {
      const created = {
        id: generateWorkspaceId(name),
        name,
        description,
        region: wsFormRegion,
        status: wsFormStatus === 'Inactive' ? 'Inactive' : 'Active',
        members: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setWsList((prev) => [created, ...prev]);
      setWsSearch('');
      setWsStatusFilter('all');
      setWsModalOpen(false);
      showToast(`Workspace "${name}" created`);
    }
  };

  const handleSwitchWorkspace = (ws) => {
    if (guardPaused()) return;
    if (ws.id === activeWsId) {
      showToast(`${ws.name} is already active`);
      return;
    }
    if (ws.status !== 'Active') {
      showToast(`Activate "${ws.name}" first before switching`, 'error');
      return;
    }
    setActiveWsId(ws.id);
    showToast(`Switched workspace to ${ws.name}`);
  };

  const handleToggleWsStatus = (ws) => {
    if (guardPaused()) return;
    const nowIso = new Date().toISOString();
    if (ws.status === 'Active') {
      const otherActive = wsList.find((w) => w.id !== ws.id && w.status === 'Active');
      if (!otherActive) {
        showToast('At least one workspace must remain Active', 'error');
        return;
      }
      setWsList((prev) =>
        prev.map((w) =>
          w.id === ws.id ? { ...w, status: 'Inactive', updatedAt: nowIso } : w
        )
      );
      if (ws.id === activeWsId) {
        setActiveWsId(otherActive.id);
        showToast(`${ws.name} set to Inactive · Switched to ${otherActive.name}`);
        return;
      }
      showToast(`${ws.name} is now Inactive`);
    } else {
      setWsList((prev) =>
        prev.map((w) =>
          w.id === ws.id ? { ...w, status: 'Active', updatedAt: nowIso } : w
        )
      );
      showToast(`${ws.name} is now Active`);
    }
  };

  const handleResetWorkspaces = () => {
    if (guardPaused()) return;
    if (!wsResetArmed) {
      setWsResetArmed(true);
      showToast('Tap "Confirm Reset?" within 4s to reset all workspaces');
      clearTimeout(wsResetTimerRef.current);
      wsResetTimerRef.current = setTimeout(() => setWsResetArmed(false), 4000);
      return;
    }
    setWsResetArmed(false);
    clearTimeout(wsResetTimerRef.current);
    const fresh = createDefaultWorkspaces();
    setWsList(fresh);
    setActiveWsId(fresh[0].id);
    setWsSearch('');
    setWsStatusFilter('all');
    showToast('All workspace data reset');
  };

  // --- CORE SETTINGS HANDLERS ---
  const handleCopyPrimaryKey = async () => {
    const ok = await copyTextReliably(legacyNotifs.primaryApiKey);
    if (ok) showToast('API key copied to clipboard');
    else showToast('Copy failed: clipboard access unavailable', 'error');
  };

  const handleRegenPrimaryKey = () => {
    if (guardPaused()) return;
    setLegacyNotifs((prev) => ({
      ...prev,
      primaryApiKey: makeMaskedKey('Production'),
    }));
    showToast('New API key generated — click Save Changes to save');
  };

  const handleSaveCoreSettings = () => {
    if (guardPaused()) return;
    const nextName = profileWsName.trim() || getActiveIdentity().workspaceName;
    if (activeWs && isDuplicateWsName(nextName, activeWs.id)) {
      showToast(`Workspace "${nextName}" already exists`, 'error');
      setProfileWsName(activeWs.name);
      return;
    }
    const nowIso = new Date().toISOString();
    setWsList((prev) =>
      prev.map((w) =>
        w.id === activeWsId
          ? { ...w, name: nextName, region: profileWsRegion, updatedAt: nowIso }
          : w
      )
    );
    setCfg((prev) => ({ ...prev, legacy: { ...legacyNotifs } }));
    showToast('All workspace settings saved');
  };

  // --- EXTENDED SUITE HANDLERS ---
  const handleSaveGeneral = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    setCfg((prev) => ({ ...prev, general: { ...draftGeneral } }));
    showToast(`General settings applied (${draftGeneral.timezone})`);
  };

  const handleSaveAccount = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    setCfg((prev) => ({
      ...prev,
      account: {
        ...prev.account,
        recoveryEmail: draftAccount.recoveryEmail.trim(),
        orgType: draftAccount.orgType,
        loginAlerts: Boolean(draftAccount.loginAlerts),
        maintNotices: Boolean(draftAccount.maintNotices),
      },
    }));
    showToast('Account settings & notification routing saved');
  };

  const handleToggleAccountPause = () => {
    const nextStatus = isAccountPaused ? 'Active' : 'Paused';
    setCfg((prev) => ({
      ...prev,
      account: { ...prev.account, status: nextStatus },
    }));
    showToast(
      nextStatus === 'Paused'
        ? 'Account paused — workspace switched to read-only restriction'
        : 'Account reactivated — full access restored',
      nextStatus === 'Paused' ? 'error' : 'success'
    );
  };

  const handleTestAccountNotif = (kind) => {
    if (guardPaused()) return;
    const enabled =
      kind === 'login' ? cfg.account.loginAlerts : cfg.account.maintNotices;
    if (!enabled) {
      showToast(
        `${kind === 'login' ? 'Login Alerts' : 'Maintenance Notices'} are turned OFF — notification suppressed`,
        'error'
      );
      return;
    }
    const entry = {
      id: `ACC-NOTIF-${Date.now().toString().slice(-4)}`,
      kind,
      title:
        kind === 'login'
          ? 'Simulated new device sign-in detected (Desktop Safari)'
          : 'Platform maintenance notice: API Gateway upgrade',
      detail: `Routed to ${cfg.account.recoveryEmail} & Overview Operational Events.`,
      at: new Date().toISOString(),
    };
    setCfg((prev) => ({
      ...prev,
      account: {
        ...prev.account,
        notifications: [entry, ...(prev.account.notifications || [])].slice(0, 10),
      },
    }));
    showToast(
      `${kind === 'login' ? 'Login alert' : 'Maintenance notice'} sent to ${cfg.account.recoveryEmail}`
    );
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    const name = draftProfile.name.trim();
    const email = draftProfile.email.trim();
    if (!name || !email) return;
    const handleRaw = draftProfile.handle.trim() || '@user';
    const nextProfile = {
      ...draftProfile,
      name,
      email,
      handle: handleRaw.startsWith('@') ? handleRaw : `@${handleRaw}`,
    };
    setDraftProfile(nextProfile);
    setCfg((prev) => ({ ...prev, profile: nextProfile }));
    showToast('User profile updated');
  };

  // Instant Locked-Layout Swap for Appearance (Zero Topbar Jump)
  const runSmoothAppearanceSwap = (nextCfg, message) => {
    const nextAppearance = nextCfg.appearance;
    document.body.classList.add('theme-switching');
    applyAppearanceClasses(nextAppearance);
    flushSync(() => {
      setCfg(nextCfg);
      if (message) showToast(message);
    });
    requestAnimationFrame(() => {
      document.body.classList.remove('theme-switching');
    });

    setTimeout(() => {
      const saved = persistCfgImmediately(nextCfg);
      if (!saved) {
        showToast('Save failed: browser storage unavailable', 'error');
      }
    }, 0);
  };

  const handleUpdateAppearance = (patch, message) => {
    if (guardPaused()) return;
    const nextAppearance = { ...cfg.appearance, ...patch };
    runSmoothAppearanceSwap({ ...cfg, appearance: nextAppearance }, message);
  };

  const handleSaveAppearanceExplicit = () => {
    if (guardPaused()) return;
    applyAppearanceClasses(cfg.appearance);
    const saved = persistCfgImmediately(cfg);
    if (saved) showToast('Appearance preferences saved');
    else showToast('Save failed: browser storage unavailable', 'error');
  };

  const handleResetAppearance = () => {
    if (guardPaused()) return;
    const defApp = createDefaultExtendedSettings().appearance;
    runSmoothAppearanceSwap(
      { ...cfg, appearance: defApp },
      'Appearance restored to defaults'
    );
  };

  const handleSaveSecurity = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    if (!isValidIpAllowlist(draftSecurity.ipAllowlist)) {
      showToast('Invalid IP/CIDR entry in allowlist (e.g., 10.0.0.0/8)', 'error');
      return;
    }
    setCfg((prev) => ({
      ...prev,
      security: {
        ...prev.security,
        ...draftSecurity,
        ipAllowlist: draftSecurity.ipAllowlist.trim(),
      },
    }));
    showToast('Security policy saved (enforcement in Phase 6)');
  };

  const handleRevokeSession = (ses) => {
    if (guardPaused() || ses.current) return;
    setCfg((prev) => {
      const nextSessions = prev.security.sessions.filter((s) => s.id !== ses.id);
      const nextNotifs = prev.account.loginAlerts
        ? [
            {
              id: `ACC-NOTIF-${Date.now().toString().slice(-4)}`,
              kind: 'login',
              title: `Session revoked: ${ses.device}`,
              detail: `Remote session from ${ses.location} terminated (simulated).`,
              at: new Date().toISOString(),
            },
            ...(prev.account.notifications || []),
          ].slice(0, 10)
        : prev.account.notifications;
      return {
        ...prev,
        account: { ...prev.account, notifications: nextNotifs },
        security: { ...prev.security, sessions: nextSessions },
      };
    });
    showToast(`Revoked session: ${ses.device}`);
  };

  const handleRevokeAllOtherSessions = () => {
    if (guardPaused()) return;
    const othersCount = cfg.security.sessions.filter((s) => !s.current).length;
    if (othersCount === 0) return;

    if (!revokeAllArmed) {
      setRevokeAllArmed(true);
      showToast('Tap "Confirm Revoke All?" within 4s to sign out other devices');
      clearTimeout(revokeAllTimerRef.current);
      revokeAllTimerRef.current = setTimeout(() => setRevokeAllArmed(false), 4000);
      return;
    }

    setRevokeAllArmed(false);
    clearTimeout(revokeAllTimerRef.current);
    setCfg((prev) => {
      const nextNotifs = prev.account.loginAlerts
        ? [
            {
              id: `ACC-NOTIF-${Date.now().toString().slice(-4)}`,
              kind: 'login',
              title: `Revoked ${othersCount} other active device sessions`,
              detail: 'All non-current workspace sessions terminated (simulated).',
              at: new Date().toISOString(),
            },
            ...(prev.account.notifications || []),
          ].slice(0, 10)
        : prev.account.notifications;
      return {
        ...prev,
        account: { ...prev.account, notifications: nextNotifs },
        security: {
          ...prev.security,
          sessions: prev.security.sessions.filter((s) => s.current),
        },
      };
    });
    showToast('All other sessions revoked');
  };

  // --- API KEY REGISTRY HANDLERS ---
  const handleCreateApiKey = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    const name = newKeyName.trim();
    if (!name) return;
    if (!newKeyScopes.length) {
      showToast('Select at least one API key scope', 'error');
      return;
    }
    if (cfg.apiKeys.some((k) => k.name.trim().toLowerCase() === name.toLowerCase())) {
      showToast(`API key "${name}" already exists`, 'error');
      return;
    }

    const nextSeq = Math.max(
      Number(cfg.apiKeySeq) || 104,
      cfg.apiKeys.reduce((mx, k) => {
        const m = String(k.id).match(/^KEY-(\d+)$/);
        return m ? Math.max(mx, Number(m[1]) + 1) : mx;
      }, 101)
    );

    const created = {
      id: `KEY-${nextSeq}`,
      name,
      env: newKeyEnv,
      maskedKey: makeMaskedKey(newKeyEnv),
      scopes: [...newKeyScopes],
      status: 'Active',
      createdAt: new Date().toISOString(),
      lastUsed: 'Never used',
    };

    setCfg((prev) => ({
      ...prev,
      apiKeys: [created, ...prev.apiKeys],
      apiKeySeq: nextSeq + 1,
    }));
    setNewKeyName('');
    showToast(`API key "${name}" created (simulated)`);
  };

  const handleCopyRegistryKey = async (k) => {
    if (k.status !== 'Active') return;
    const ok = await copyTextReliably(k.maskedKey);
    if (ok) showToast(`Copied masked key for "${k.name}"`);
    else showToast('Copy failed: clipboard access unavailable', 'error');
  };

  const handleRotateKey = (k) => {
    if (guardPaused() || k.status !== 'Active') return;
    setCfg((prev) => ({
      ...prev,
      apiKeys: prev.apiKeys.map((item) =>
        item.id === k.id
          ? { ...item, maskedKey: makeMaskedKey(item.env), lastUsed: 'Rotated just now' }
          : item
      ),
    }));
    showToast(`Rotated key "${k.name}" (simulated)`);
  };

  const handleRevokeKey = (k) => {
    if (guardPaused() || k.status !== 'Active') return;
    setCfg((prev) => ({
      ...prev,
      apiKeys: prev.apiKeys.map((item) =>
        item.id === k.id ? { ...item, status: 'Revoked', lastUsed: 'Revoked now' } : item
      ),
    }));
    showToast(`Revoked key "${k.name}" (simulated)`);
  };

  const handleDeleteKey = (k) => {
    if (guardPaused() || k.status !== 'Revoked') return;
    setCfg((prev) => ({
      ...prev,
      apiKeys: prev.apiKeys.filter((item) => item.id !== k.id),
    }));
    showToast(`Deleted revoked key "${k.name}"`);
  };

  // Derived data
  const wsActiveCount = wsList.filter((w) => w.status === 'Active').length;
  const wsInactiveCount = wsList.length - wsActiveCount;
  const filteredWorkspaces = useMemo(() => {
    const q = wsSearch.trim().toLowerCase();
    return wsList.filter((w) => {
      const text = `${w.name} ${w.id} ${w.description} ${
        WS_REGION_LABELS[w.region] || w.region
      }`.toLowerCase();
      return (
        (!q || text.includes(q)) &&
        (wsStatusFilter === 'all' || w.status === wsStatusFilter)
      );
    });
  }, [wsList, wsSearch, wsStatusFilter]);

  const hasWsFilters = Boolean(wsSearch.trim() || wsStatusFilter !== 'all');

  const activeAccountNotifs = useMemo(
    () =>
      (cfg.account.notifications || []).filter(
        (n) =>
          (n.kind === 'login' && cfg.account.loginAlerts) ||
          (n.kind === 'maintenance' && cfg.account.maintNotices)
      ),
    [cfg.account.notifications, cfg.account.loginAlerts, cfg.account.maintNotices]
  );

  const profileInitials = useMemo(
    () =>
      String(draftProfile.name || 'A')
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0] || '')
        .join('')
        .toUpperCase() || 'A',
    [draftProfile.name]
  );

  const otherSessionsCount = cfg.security.sessions.filter((s) => !s.current).length;
  const activeApiKeysCount = cfg.apiKeys.filter((k) => k.status === 'Active').length;
  const revokedApiKeysCount = cfg.apiKeys.length - activeApiKeysCount;
  const visibleApiKeys = useMemo(
    () =>
      cfg.apiKeys.filter(
        (k) => apiKeyStatusFilter === 'all' || k.status === apiKeyStatusFilter
      ),
    [cfg.apiKeys, apiKeyStatusFilter]
  );

  return (
    <div className="space-y-6 max-w-5xl">
      {/* ACCOUNT PAUSED READ-ONLY BANNER */}
      {isAccountPaused && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-nexus-amber flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <strong className="block text-xs sm:text-sm font-bold">
                Account Paused — Read-Only Restriction Active
              </strong>
              <p className="text-[11px] opacity-90 mt-0.5">
                All workspace edits, role changes, API key mutations, and settings updates are blocked until you reactivate your account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleAccountPause}
            className="h-9 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition shrink-0"
          >
            Reactivate Account
          </button>
        </div>
      )}

      {/* PAGE HEADER */}
      <div>
        <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
          CONFIGURATION
        </div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
          Settings
        </h1>
        <p className="text-nexus-muted text-sm mt-1.5">
          Workspace profile, multi-workspace controls, alerting preferences, appearance, security, and API keys.
        </p>
      </div>

      {/* ================================================================= */}
      {/* 1. MULTI-WORKSPACE MANAGEMENT                                     */}
      {/* ================================================================= */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-nexus-border">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                MULTI-WORKSPACE
              </span>
              <button
                type="button"
                onClick={handleResetWorkspaces}
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 transition ${
                  wsResetArmed
                    ? 'bg-rose-500/15 border-rose-500/40 text-nexus-danger font-bold'
                    : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border hover:border-nexus-accent/50 text-nexus-muted hover:text-nexus-accent'
                }`}
              >
                <RotateCcw className="w-2.5 h-2.5" />
                {wsResetArmed ? 'Confirm Reset?' : 'Reset Data'}
              </button>
            </div>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-nexus-accent" />
              Workspace Management
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Browse all workspaces, switch active context, edit details, and control Active / Inactive status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openWsModal(null)}
            className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            New Workspace
          </button>
        </div>

        {/* 4 Workspace KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
            <span className="block text-[10px] text-nexus-muted uppercase">
              Total Workspaces
            </span>
            <strong className="block font-display text-xl font-bold text-nexus-text tabular-nums mt-1">
              {wsList.length}
            </strong>
          </div>
          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
            <span className="block text-[10px] text-nexus-muted uppercase">Active</span>
            <strong className="block font-display text-xl font-bold text-nexus-accent tabular-nums mt-1">
              {wsActiveCount}
            </strong>
          </div>
          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
            <span className="block text-[10px] text-nexus-muted uppercase">Inactive</span>
            <strong className="block font-display text-xl font-bold text-nexus-amber tabular-nums mt-1">
              {wsInactiveCount}
            </strong>
          </div>
          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
            <span className="block text-[10px] text-nexus-muted uppercase">
              Current Active
            </span>
            <strong className="block font-display text-sm font-bold text-nexus-blue truncate mt-2">
              {activeWs?.name || '—'}
            </strong>
          </div>
        </div>

        {/* Search & Status Filter Bar */}
        <div className="p-3.5 rounded-xl bg-nexus-raised/60 border border-nexus-border space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="search"
              value={wsSearch}
              onChange={(e) => setWsSearch(e.target.value)}
              placeholder="Search workspace name, ID or description..."
              autoComplete="off"
              className="sm:col-span-8 w-full h-10 px-3.5 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
            />
            <select
              aria-label="Filter workspaces by status"
              value={wsStatusFilter}
              onChange={(e) => setWsStatusFilter(e.target.value)}
              className="nexus-select sm:col-span-4 w-full h-10 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-nexus-muted">
            <span className="font-semibold text-nexus-text">
              Showing {filteredWorkspaces.length} of {wsList.length}{' '}
              {wsList.length === 1 ? 'workspace' : 'workspaces'}
            </span>
            <button
              type="button"
              disabled={!hasWsFilters}
              onClick={() => {
                setWsSearch('');
                setWsStatusFilter('all');
                showToast('Workspace filters reset');
              }}
              className="h-8 px-3 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-[11px] disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Reset Filters
            </button>
          </div>
        </div>

        {/* Workspace Listing */}
        <div className="space-y-3">
          {filteredWorkspaces.length ? (
            filteredWorkspaces.map((w) => {
              const isCurrent = w.id === activeWsId;
              const isActive = w.status === 'Active';
              return (
                <article
                  key={w.id}
                  className={`p-4 rounded-xl border transition ${
                    isCurrent
                      ? 'bg-nexus-accent/10 border-nexus-accent/50'
                      : 'bg-nexus-raised border-nexus-border hover:border-[#3b4a60]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-sm text-nexus-text">
                          {w.name}
                        </h3>
                        <Badge dot>{w.status}</Badge>
                        {isCurrent && <Badge variant="info">Selected</Badge>}
                      </div>
                      <p className="text-xs text-nexus-muted mt-1.5 leading-relaxed">
                        {w.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[10px] font-mono text-slate-400">
                        <span className="text-nexus-accent">{w.id}</span>
                        <span>{WS_REGION_LABELS[w.region] || w.region}</span>
                        <span>
                          {w.members} {w.members === 1 ? 'member' : 'members'}
                        </span>
                        <span>Updated {formatShortDate(w.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-nexus-border/60">
                      {isCurrent ? (
                        <span className="h-8 px-3 rounded-lg bg-[#142722] border border-[#24463e] text-nexus-accent text-[11px] font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Current
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!isActive}
                          onClick={() => handleSwitchWorkspace(w)}
                          className="h-8 px-3 rounded-lg bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-[11px] transition disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          Switch
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openWsModal(w)}
                        className="h-8 px-3 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-[11px] inline-flex items-center gap-1 transition"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleWsStatus(w)}
                        className={`h-8 px-3 rounded-lg border font-semibold text-[11px] transition ${
                          isActive
                            ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-nexus-amber'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-nexus-accent'
                        }`}
                      >
                        {isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="p-6 rounded-xl bg-nexus-raised/50 border border-nexus-border text-center text-xs text-nexus-muted">
              No workspaces match the active filters.
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. CORE WORKSPACE PROFILE, ALERTS & PRIMARY API KEY               */}
      {/* ================================================================= */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg space-y-4">
        <h2 className="font-display font-bold text-base text-nexus-text">
          Workspace Profile
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settingsWorkspaceName" className="block text-xs text-nexus-muted mb-1.5">
              Workspace Name
            </label>
            <input
              id="settingsWorkspaceName"
              type="text"
              value={profileWsName}
              onChange={(e) => setProfileWsName(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            />
          </div>
          <div>
            <label htmlFor="settingsWorkspaceId" className="block text-xs text-nexus-muted mb-1.5">
              Workspace ID
            </label>
            <input
              id="settingsWorkspaceId"
              type="text"
              readOnly
              value={activeWs?.id || 'ws_northstar_9f42a'}
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-bg border border-nexus-border text-nexus-muted font-mono text-xs cursor-not-allowed"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="settingsRegion" className="block text-xs text-nexus-muted mb-1.5">
              Primary Data Region
            </label>
            <select
              id="settingsRegion"
              value={profileWsRegion}
              onChange={(e) => setProfileWsRegion(e.target.value)}
              className="nexus-select w-full sm:w-72 h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="eu-west-1">EU-West (Frankfurt / Primary)</option>
              <option value="us-east-1">US-East (Virginia)</option>
              <option value="ap-south-1">APAC (Singapore)</option>
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg">
        <h2 className="font-display font-bold text-base text-nexus-text mb-4 flex items-center gap-2">
          <Bell className="w-4 h-4 text-nexus-accent" />
          Notifications &amp; Alerts
        </h2>
        <div className="divide-y divide-nexus-border/60">
          <ToggleSwitch
            id="toggleIncidentAlerts"
            checked={Boolean(legacyNotifs.incidentAlerts)}
            onChange={(val) =>
              setLegacyNotifs((prev) => ({ ...prev, incidentAlerts: val }))
            }
            label="Incident Alerts"
            description="Notify admins immediately when any cluster status becomes degraded."
          />
          <ToggleSwitch
            id="toggleWeeklyDigest"
            checked={Boolean(legacyNotifs.weeklyDigest)}
            onChange={(val) =>
              setLegacyNotifs((prev) => ({ ...prev, weeklyDigest: val }))
            }
            label="Weekly Intelligence Digest"
            description="Send weekly platform throughput and SLO summaries every Monday."
          />
          <ToggleSwitch
            id="toggleModelWarnings"
            checked={Boolean(legacyNotifs.modelWarnings)}
            onChange={(val) =>
              setLegacyNotifs((prev) => ({ ...prev, modelWarnings: val }))
            }
            label="Model Health Warnings"
            description="Trigger alerts when AI model latency exceeds 250 ms or error rate rises."
          />
        </div>
      </section>

      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg space-y-4">
        <h2 className="font-display font-bold text-base text-nexus-text flex items-center gap-2">
          <Key className="w-4 h-4 text-nexus-accent" />
          API &amp; Security
        </h2>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            readOnly
            value={legacyNotifs.primaryApiKey}
            className="w-full sm:flex-1 h-10 px-3.5 rounded-xl bg-nexus-bg border border-nexus-border text-nexus-text font-mono text-xs"
          />
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyPrimaryKey}
              className="h-10 px-4 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Key
            </button>
            <button
              type="button"
              onClick={handleRegenPrimaryKey}
              className="h-10 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-xs inline-flex items-center gap-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-nexus-border/60">
          <button
            type="button"
            onClick={handleSaveCoreSettings}
            className="h-10 px-6 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Changes
          </button>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. EXTENDED SETTINGS SUITE (6 DEDICATED CONFIGURATION MODULES)    */}
      {/* ================================================================= */}
      <div className="pt-4 border-t border-nexus-border space-y-5">
        {/* Quick Jump Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              PLATFORM PREFERENCES
            </span>
            <h2 className="font-display font-bold text-base text-nexus-text mt-0.5">
              General, Account, Profile, Appearance, Security &amp; API
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'cfgGeneralSection', label: 'General' },
              { id: 'cfgAccountSection', label: 'Account' },
              { id: 'cfgProfileSection', label: 'Profile' },
              { id: 'cfgAppearanceSection', label: 'Appearance' },
              { id: 'cfgSecuritySection', label: 'Security' },
              { id: 'cfgApiConfigSection', label: 'API Keys' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="h-8 px-3 rounded-lg bg-nexus-panel hover:bg-nexus-raised border border-nexus-border text-[11px] font-semibold text-nexus-muted hover:text-nexus-accent transition"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* MODULE 1: GENERAL SETTINGS */}
        <section
          id="cfgGeneralSection"
          className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
        >
          <div className="pb-4 mb-4 border-b border-nexus-border">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              GENERAL SETTINGS
            </span>
            <h3 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <Globe className="w-4 h-4 text-nexus-accent" />
              General Preferences
            </h3>
            <p className="text-xs text-nexus-muted mt-0.5">
              Configure default landing view, timezone, locale, date format, and telemetry polling.
            </p>
          </div>

          <form onSubmit={handleSaveGeneral} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cfgTimezone" className="block text-xs text-nexus-muted mb-1.5">
                  Timezone
                </label>
                <select
                  id="cfgTimezone"
                  value={draftGeneral.timezone}
                  onChange={(e) =>
                    setDraftGeneral((prev) => ({ ...prev, timezone: e.target.value }))
                  }
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="Asia/Kolkata">Asia / Kolkata (IST · UTC+5:30)</option>
                  <option value="UTC">UTC (Coordinated Universal Time)</option>
                  <option value="America/New_York">America / New York (EST · UTC-5)</option>
                  <option value="Europe/Berlin">Europe / Berlin (CET · UTC+1)</option>
                  <option value="Asia/Singapore">Asia / Singapore (SGT · UTC+8)</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfgLocale" className="block text-xs text-nexus-muted mb-1.5">
                  Interface Locale
                </label>
                <select
                  id="cfgLocale"
                  value={draftGeneral.locale}
                  onChange={(e) =>
                    setDraftGeneral((prev) => ({ ...prev, locale: e.target.value }))
                  }
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="en-US">English (United States)</option>
                  <option value="en-GB">English (United Kingdom)</option>
                  <option value="en-IN">English (India)</option>
                  <option value="de-DE">German (Europe)</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfgDateFormat" className="block text-xs text-nexus-muted mb-1.5">
                  Date &amp; Time Format
                </label>
                <select
                  id="cfgDateFormat"
                  value={draftGeneral.dateFormat}
                  onChange={(e) =>
                    setDraftGeneral((prev) => ({ ...prev, dateFormat: e.target.value }))
                  }
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="mdy-12">Dec 9, 2026 · 12-hour</option>
                  <option value="dmy-24">09/12/2026 · 24-hour</option>
                  <option value="iso-24">2026-12-09 · ISO 8601</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfgDefaultPage" className="block text-xs text-nexus-muted mb-1.5">
                  Default Landing Page
                </label>
                <select
                  id="cfgDefaultPage"
                  value={draftGeneral.defaultPage}
                  onChange={(e) =>
                    setDraftGeneral((prev) => ({ ...prev, defaultPage: e.target.value }))
                  }
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="overview">Overview (Command Center)</option>
                  <option value="analytics">Analytics &amp; Insights</option>
                  <option value="data">Data Explorer</option>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="ai">AI Intelligence</option>
                  <option value="logs">API &amp; Event Logs</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-nexus-border/60">
              <ToggleSwitch
                id="cfgAutoSyncToggle"
                checked={Boolean(draftGeneral.autoSync)}
                onChange={(val) =>
                  setDraftGeneral((prev) => ({ ...prev, autoSync: val }))
                }
                label="Live Telemetry Sync"
                description="Keep overview metrics and operational banners synchronized automatically."
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition"
              >
                Save General Settings
              </button>
            </div>
          </form>
        </section>

        {/* MODULE 2: ACCOUNT SETTINGS */}
        <section
          id="cfgAccountSection"
          className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b border-nexus-border">
            <div>
              <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                ACCOUNT SETTINGS
              </span>
              <h3 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-nexus-accent" />
                Account Overview &amp; Preferences
              </h3>
              <p className="text-xs text-nexus-muted mt-0.5">
                Manage account-level details, recovery contacts, and administrative communications.
              </p>
            </div>
            <Badge variant={isAccountPaused ? 'warning' : 'success'} dot>
              {cfg.account.status}
            </Badge>
          </div>

          {/* 3 Account Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Account ID</span>
              <strong className="block font-mono text-xs text-nexus-accent mt-1">
                acc_nxc_8841f
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Plan Tier</span>
              <strong className="block text-xs font-bold text-nexus-text mt-1">
                Enterprise Intelligence
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">
                Account Created
              </span>
              <strong className="block font-mono text-xs text-nexus-text mt-1">
                Aug 14, 2026
              </strong>
            </div>
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cfgRecoveryEmail" className="block text-xs text-nexus-muted mb-1.5">
                  Recovery Email
                </label>
                <input
                  id="cfgRecoveryEmail"
                  type="email"
                  required
                  value={draftAccount.recoveryEmail}
                  onChange={(e) =>
                    setDraftAccount((prev) => ({ ...prev, recoveryEmail: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>
              <div>
                <label htmlFor="cfgAccountOrgType" className="block text-xs text-nexus-muted mb-1.5">
                  Organization Category
                </label>
                <select
                  id="cfgAccountOrgType"
                  value={draftAccount.orgType}
                  onChange={(e) =>
                    setDraftAccount((prev) => ({ ...prev, orgType: e.target.value }))
                  }
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="Technology & SaaS">Technology &amp; SaaS</option>
                  <option value="AI Research">AI Research</option>
                  <option value="FinTech & Enterprise">FinTech &amp; Enterprise</option>
                  <option value="Digital Agency">Digital Agency</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-nexus-border/60 border-t border-nexus-border/60 pt-1">
              <ToggleSwitch
                id="cfgLoginAlertToggle"
                checked={Boolean(draftAccount.loginAlerts)}
                onChange={(val) =>
                  setDraftAccount((prev) => ({ ...prev, loginAlerts: val }))
                }
                label="New Device Login Alerts"
                description="Send an email notification when a new browser or device signs in."
              />
              <ToggleSwitch
                id="cfgMaintNoticeToggle"
                checked={Boolean(draftAccount.maintNotices)}
                onChange={(val) =>
                  setDraftAccount((prev) => ({ ...prev, maintNotices: val }))
                }
                label="Maintenance & Release Notices"
                description="Receive advance schedules for platform maintenance windows and updates."
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleToggleAccountPause}
                className={`h-10 px-4 rounded-xl border font-semibold text-xs transition ${
                  isAccountPaused
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-nexus-accent'
                    : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border text-nexus-amber'
                }`}
              >
                {isAccountPaused ? 'Reactivate Account' : 'Pause Account'}
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition"
              >
                Save Account Settings
              </button>
            </div>
          </form>

          {/* Notification Flow Box */}
          <div className="mt-5 pt-4 border-t border-nexus-border space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold tracking-[1.6px] text-nexus-muted uppercase">
                  NOTIFICATION FLOW · LIVE SYNCED
                </div>
                <p className="text-[11px] text-nexus-muted mt-0.5">
                  Active notices route directly to Overview Operational Events &amp;{' '}
                  {cfg.account.recoveryEmail}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTestAccountNotif('login')}
                  className="h-8 px-3 rounded-lg bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-[11px] font-semibold text-nexus-amber transition"
                >
                  Test Login Alert
                </button>
                <button
                  type="button"
                  onClick={() => handleTestAccountNotif('maintenance')}
                  className="h-8 px-3 rounded-lg bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-[11px] font-semibold text-nexus-blue transition"
                >
                  Test Maintenance
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {activeAccountNotifs.length ? (
                activeAccountNotifs.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
                  >
                    <span className="text-nexus-text">
                      <strong
                        className={
                          n.kind === 'login' ? 'text-nexus-amber' : 'text-nexus-blue'
                        }
                      >
                        {n.kind === 'login' ? 'Login Alert' : 'Maintenance'}:
                      </strong>{' '}
                      {n.title}
                    </span>
                    <span className="font-mono text-[10px] text-nexus-muted tabular-nums shrink-0">
                      {formatDateTime(n.at)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-nexus-raised/50 border border-nexus-border text-xs text-nexus-muted">
                  All account notifications are currently muted.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* MODULE 3: USER PROFILE SETTINGS */}
        <section
          id="cfgProfileSection"
          className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
        >
          <div className="pb-4 mb-4 border-b border-nexus-border">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              PROFILE SETTINGS
            </span>
            <h3 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <User className="w-4 h-4 text-nexus-accent" />
              User Profile
            </h3>
            <p className="text-xs text-nexus-muted mt-0.5">
              Edit your personal identity, display handle, role title, and avatar badge.
            </p>
          </div>

          {/* Live Profile Preview */}
          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border flex items-center gap-3.5 mb-4">
            <div className="w-12 h-12 rounded-full bg-[#28334a] border border-nexus-border overflow-hidden text-[#c5d2ff] font-display font-bold text-base flex items-center justify-center shrink-0">
              {(authUser?.avatar_url || '') ? (
                <img
                  src={(authUser?.avatar_url || '')}
                  alt={draftProfile.name || 'Profile'}
                  className="w-full h-full object-cover"
                />
              ) : (
                profileInitials
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm font-bold text-nexus-text truncate">
                  {draftProfile.name || 'Workspace User'}
                </strong>
                <span className="font-mono text-[11px] text-nexus-accent">
                  {draftProfile.handle}
                </span>
              </div>
              <div className="text-xs text-nexus-muted truncate mt-0.5">
                {draftProfile.title} · {draftProfile.email}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cfgProfileName" className="block text-xs text-nexus-muted mb-1.5">
                  Full Name
                </label>
                <input
                  id="cfgProfileName"
                  type="text"
                  required
                  value={draftProfile.name}
                  onChange={(e) =>
                    setDraftProfile((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>
              <div>
                <label htmlFor="cfgProfileHandle" className="block text-xs text-nexus-muted mb-1.5">
                  Display Handle
                </label>
                <input
                  id="cfgProfileHandle"
                  type="text"
                  required
                  value={draftProfile.handle}
                  onChange={(e) =>
                    setDraftProfile((prev) => ({ ...prev, handle: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>
              <div>
                <label htmlFor="cfgProfileEmail" className="block text-xs text-nexus-muted mb-1.5">
                  Primary Email
                </label>
                <input
                  id="cfgProfileEmail"
                  type="email"
                  required
                  value={draftProfile.email}
                  onChange={(e) =>
                    setDraftProfile((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>
              <div>
                <label htmlFor="cfgProfileTitle" className="block text-xs text-nexus-muted mb-1.5">
                  Job Title / Role
                </label>
                <input
                  id="cfgProfileTitle"
                  type="text"
                  required
                  value={draftProfile.title}
                  onChange={(e) =>
                    setDraftProfile((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cfgProfileBio" className="block text-xs text-nexus-muted mb-1.5">
                  Bio
                </label>
                <textarea
                  id="cfgProfileBio"
                  rows={2}
                  value={draftProfile.bio}
                  onChange={(e) =>
                    setDraftProfile((prev) => ({ ...prev, bio: e.target.value }))
                  }
                  placeholder="Brief summary of your responsibilities..."
                  className="w-full p-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent resize-y"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition"
              >
                Save Profile
              </button>
            </div>
          </form>
        </section>

        {/* MODULE 4: APPEARANCE SETTINGS */}
        <section
          id="cfgAppearanceSection"
          className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b border-nexus-border">
            <div>
              <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                APPEARANCE SETTINGS
              </span>
              <h3 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
                <Palette className="w-4 h-4 text-nexus-accent" />
                Theme &amp; Interface Appearance
              </h3>
              <p className="text-xs text-nexus-muted mt-0.5">
                Customize surface theme, accent color, layout density, and motion preferences live.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetAppearance}
              className="px-2.5 py-1 rounded-full bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-[10px] font-semibold text-nexus-muted hover:text-nexus-accent inline-flex items-center gap-1 transition"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset Defaults
            </button>
          </div>

          <div className="space-y-5">
            {/* Color Theme Picker */}
            <div>
              <div className="text-xs font-semibold text-nexus-text mb-2">Color Theme</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'obsidian',
                    label: 'Obsidian Dark',
                    desc: 'Default high-contrast dark UI',
                    swatch: 'bg-[#080b12] border-slate-500',
                  },
                  {
                    id: 'midnight',
                    label: 'Midnight Navy',
                    desc: 'Deep indigo executive surfaces',
                    swatch: 'bg-[#0e1630] border-indigo-400',
                  },
                  {
                    id: 'light',
                    label: 'Daylight Light',
                    desc: 'Crisp bright daylight workspace',
                    swatch: 'bg-[#f3f6fb] border-slate-400',
                  },
                ].map((t) => {
                  const act = cfg.appearance.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={act}
                      onClick={() =>
                        handleUpdateAppearance({ theme: t.id }, `Theme changed to ${t.label}`)
                      }
                      className={`p-3 rounded-xl border text-left transition ${
                        act
                          ? 'bg-nexus-accent/10 border-nexus-accent'
                          : 'bg-nexus-raised hover:bg-[#1a2535] border-nexus-border'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-3.5 h-3.5 rounded-full border ${t.swatch}`} />
                        <strong className="text-xs text-nexus-text">{t.label}</strong>
                      </div>
                      <span className="block text-[10px] text-nexus-muted mt-1">{t.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accent Color & Interface Density */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-semibold text-nexus-text mb-2">Accent Color</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'mint', label: 'Mint', dot: 'bg-[#53e5c2]' },
                    { id: 'blue', label: 'Blue', dot: 'bg-[#7c9cff]' },
                    { id: 'purple', label: 'Purple', dot: 'bg-[#b49aff]' },
                    { id: 'amber', label: 'Amber', dot: 'bg-[#e7b86c]' },
                  ].map((a) => {
                    const act = cfg.appearance.accent === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        aria-pressed={act}
                        onClick={() =>
                          handleUpdateAppearance({ accent: a.id }, `Accent color set to ${a.label}`)
                        }
                        className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                          act
                            ? 'border-nexus-accent bg-nexus-accent/15 text-nexus-text'
                            : 'border-nexus-border bg-nexus-raised text-nexus-muted'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${a.dot}`} />
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-nexus-text mb-2">
                  Interface Density
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'comfortable', label: 'Comfortable' },
                    { id: 'compact', label: 'Compact' },
                  ].map((d) => {
                    const act = cfg.appearance.density === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        aria-pressed={act}
                        onClick={() =>
                          handleUpdateAppearance(
                            { density: d.id },
                            `Interface density set to ${d.label}`
                          )
                        }
                        className={`h-9 px-3 rounded-lg border text-xs font-semibold transition ${
                          act
                            ? 'border-nexus-accent bg-nexus-accent/15 text-nexus-accent'
                            : 'border-nexus-border bg-nexus-raised text-nexus-muted'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Reduced Motion Toggle */}
            <div className="pt-3 border-t border-nexus-border/60">
              <ToggleSwitch
                id="cfgReduceMotionToggle"
                checked={Boolean(cfg.appearance.reduceMotion)}
                onChange={(val) =>
                  handleUpdateAppearance(
                    { reduceMotion: val },
                    val ? 'Reduced motion enabled' : 'Standard animations restored'
                  )
                }
                label="Reduce Motion & Transitions"
                description="Minimize page fade animations and bar transitions for faster visual scanning."
              />
            </div>

            <div className="flex justify-end pt-2 border-t border-nexus-border/60">
              <button
                type="button"
                onClick={handleSaveAppearanceExplicit}
                className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center gap-1.5 transition"
              >
                <Save className="w-3.5 h-3.5" />
                Save Appearance
              </button>
            </div>
          </div>
        </section>

        {/* MODULE 5: SECURITY CONFIGURATION */}
        <section
          id="cfgSecuritySection"
          className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b border-nexus-border">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                  SECURITY CONFIGURATION
                </span>
                <Badge variant="neutral">Simulated · Phase 6 Enforcement</Badge>
              </div>
              <h3 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
                <Shield className="w-4 h-4 text-nexus-accent" />
                Authentication, Sessions &amp; Access Policy
              </h3>
              <p className="text-xs text-nexus-muted mt-0.5">
                Configure 2FA policy, session timeouts, IP allowlists, and active device sessions.
              </p>
            </div>
            <Badge variant={cfg.security.twoFactor ? 'success' : 'danger'} dot>
              {cfg.security.twoFactor ? '2FA Enabled' : '2FA Disabled'}
            </Badge>
          </div>

          <form onSubmit={handleSaveSecurity} className="space-y-4">
            <div className="divide-y divide-nexus-border/60">
              <ToggleSwitch
                id="cfg2faToggle"
                checked={Boolean(draftSecurity.twoFactor)}
                onChange={(val) =>
                  setDraftSecurity((prev) => ({ ...prev, twoFactor: val }))
                }
                label="Two-Factor Authentication (2FA)"
                description="Require TOTP authenticator code or security key during workspace sign-in."
              />
              <ToggleSwitch
                id="cfgSsoToggle"
                checked={Boolean(draftSecurity.enforceSso)}
                onChange={(val) =>
                  setDraftSecurity((prev) => ({ ...prev, enforceSso: val }))
                }
                label="Enforce Enterprise SSO (SAML 2.0)"
                description="Restrict sign-in to configured identity provider (backend enforcement in Phase 6)."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label htmlFor="cfgSessionTimeout" className="block text-xs text-nexus-muted mb-1.5">
                  Idle Session Timeout
                </label>
                <select
                  id="cfgSessionTimeout"
                  value={draftSecurity.sessionTimeout}
                  onChange={(e) =>
                    setDraftSecurity((prev) => ({ ...prev, sessionTimeout: e.target.value }))
                  }
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="15m">15 Minutes</option>
                  <option value="30m">30 Minutes</option>
                  <option value="1h">1 Hour</option>
                  <option value="8h">8 Hours</option>
                  <option value="24h">24 Hours</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfgIpAllowlist" className="block text-xs text-nexus-muted mb-1.5">
                  IP Allowlist (CIDR, comma-separated)
                </label>
                <input
                  id="cfgIpAllowlist"
                  type="text"
                  value={draftSecurity.ipAllowlist}
                  onChange={(e) =>
                    setDraftSecurity((prev) => ({ ...prev, ipAllowlist: e.target.value }))
                  }
                  placeholder="e.g., 10.0.0.0/8, 192.168.1.0/24"
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text font-mono text-xs focus:outline-none focus:border-nexus-accent"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition"
              >
                Save Security Policy
              </button>
            </div>
          </form>

          {/* Active Sessions List */}
          <div className="mt-5 pt-4 border-t border-nexus-border">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <div className="text-[10px] font-bold tracking-[1.6px] text-nexus-muted uppercase">
                  ACTIVE SESSIONS
                </div>
                <p className="text-[11px] text-nexus-muted mt-0.5">
                  Devices currently signed into your account.
                </p>
              </div>
              <button
                type="button"
                disabled={otherSessionsCount === 0}
                onClick={handleRevokeAllOtherSessions}
                className="h-8 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-[11px] transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {revokeAllArmed ? '⚠ Confirm Revoke All?' : 'Revoke Other Sessions'}
              </button>
            </div>

            <div className="space-y-2.5">
              {cfg.security.sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-xl bg-nexus-raised border border-nexus-border flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Smartphone className="w-4 h-4 text-nexus-muted shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-xs text-nexus-text">{s.device}</strong>
                        {s.current && <Badge variant="success">Current</Badge>}
                      </div>
                      <div className="text-[11px] text-nexus-muted mt-0.5">
                        {s.location} · {s.lastSeen}
                      </div>
                    </div>
                  </div>
                  {s.current ? (
                    <span className="text-[10px] font-mono text-nexus-muted">
                      Active session
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s)}
                      className="h-8 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger text-[11px] font-semibold transition"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* MODULE 6: API CONFIGURATION (FULL KEY REGISTRY) */}
        <section
          id="cfgApiConfigSection"
          className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b border-nexus-border">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                  API CONFIGURATION
                </span>
                <Badge variant="neutral">Simulated · Phase 6 Key Gen</Badge>
              </div>
              <h3 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
                <Key className="w-4 h-4 text-nexus-accent" />
                API Key Registry &amp; Scope Controls
              </h3>
              <p className="text-xs text-nexus-muted mt-0.5">
                Create, inspect, scope, rotate, and revoke API keys across workspace environments.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-nexus-raised border border-nexus-border text-[11px] font-mono text-nexus-accent tabular-nums">
              {activeApiKeysCount} active · {revokedApiKeysCount} revoked
            </span>
          </div>

          {/* Create New API Key Form */}
          <form
            onSubmit={handleCreateApiKey}
            className="p-4 rounded-xl bg-nexus-raised/70 border border-nexus-border mb-4 space-y-3.5"
          >
            <div className="text-[10px] font-bold tracking-[1.5px] text-nexus-muted uppercase">
              CREATE NEW API KEY
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="cfgNewKeyName" className="block text-[11px] text-nexus-muted mb-1">
                  Key Label
                </label>
                <input
                  id="cfgNewKeyName"
                  type="text"
                  required
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g., Production Telemetry Worker"
                  className="w-full h-10 px-3.5 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
                />
              </div>
              <div>
                <label htmlFor="cfgNewKeyEnv" className="block text-[11px] text-nexus-muted mb-1">
                  Environment
                </label>
                <select
                  id="cfgNewKeyEnv"
                  value={newKeyEnv}
                  onChange={(e) => setNewKeyEnv(e.target.value)}
                  className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Development">Development</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3 text-xs text-nexus-text">
                <span className="text-[11px] font-semibold text-nexus-muted">Scopes:</span>
                {['read:metrics', 'write:events', 'admin:keys'].map((sc) => {
                  const checked = newKeyScopes.includes(sc);
                  return (
                    <label key={sc} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewKeyScopes((prev) => [...prev, sc]);
                          } else {
                            setNewKeyScopes((prev) => prev.filter((item) => item !== sc));
                          }
                        }}
                        className="accent-[#53e5c2]"
                      />
                      <span className="font-mono text-[11px]">{sc}</span>
                    </label>
                  );
                })}
              </div>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition shrink-0"
              >
                + Create Key
              </button>
            </div>
          </form>

          {/* Registered Keys Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[10px] font-bold tracking-[1.5px] text-nexus-muted uppercase">
              REGISTERED API KEYS
            </span>
            <select
              aria-label="Filter API keys by status"
              value={apiKeyStatusFilter}
              onChange={(e) => setApiKeyStatusFilter(e.target.value)}
              className="nexus-select h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Revoked">Revoked</option>
            </select>
          </div>

          {/* API Keys List */}
          <div className="space-y-2.5">
            {visibleApiKeys.length ? (
              visibleApiKeys.map((k) => {
                const isRevoked = k.status === 'Revoked';
                const envVariant =
                  k.env === 'Production'
                    ? 'success'
                    : k.env === 'Staging'
                    ? 'warning'
                    : 'info';
                return (
                  <article
                    key={k.id}
                    className={`p-3.5 rounded-xl border space-y-2.5 ${
                      isRevoked
                        ? 'bg-rose-500/5 border-rose-500/30'
                        : 'bg-nexus-raised border-nexus-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-xs sm:text-sm text-nexus-text">
                            {k.name}
                          </strong>
                          <Badge variant={envVariant}>{k.env}</Badge>
                          <Badge variant={isRevoked ? 'danger' : 'success'} dot>
                            {k.status}
                          </Badge>
                        </div>
                        <div
                          className={`font-mono text-[11px] mt-1 ${
                            isRevoked
                              ? 'text-nexus-danger line-through'
                              : 'text-nexus-accent'
                          }`}
                        >
                          {k.maskedKey}
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-nexus-muted tabular-nums">
                        Created {formatShortDate(k.createdAt)} · Used {k.lastUsed}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(k.scopes || []).map((sc) => (
                        <span
                          key={sc}
                          className="px-2 py-0.5 rounded-md bg-nexus-bg border border-nexus-border font-mono text-[10px] text-slate-300"
                        >
                          {sc}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-nexus-border/60">
                      <button
                        type="button"
                        disabled={isRevoked}
                        onClick={() => handleCopyRegistryKey(k)}
                        className="h-8 px-3 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-[11px] inline-flex items-center gap-1 transition disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </button>
                      <button
                        type="button"
                        disabled={isRevoked}
                        onClick={() => handleRotateKey(k)}
                        className="h-8 px-3 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-blue font-semibold text-[11px] inline-flex items-center gap-1 transition disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Rotate
                      </button>
                      {isRevoked ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteKey(k)}
                          className="h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-nexus-danger font-semibold text-[11px] inline-flex items-center gap-1 transition"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRevokeKey(k)}
                          className="h-8 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-[11px] transition"
                        >
                          Revoke Key
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="p-5 rounded-xl bg-nexus-raised/50 border border-nexus-border text-center text-xs text-nexus-muted">
                No API keys match this status filter.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* CREATE / EDIT WORKSPACE MODAL */}
      <Modal
        open={wsModalOpen}
        onClose={() => setWsModalOpen(false)}
        eyebrow="WORKSPACE MANAGEMENT"
        title={wsEditId ? `Edit Workspace · ${wsFormName}` : 'Create New Workspace'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveWsModal} className="space-y-4 text-xs">
          <div>
            <label htmlFor="wsNameInput" className="block text-nexus-muted mb-1.5">
              Workspace Name
            </label>
            <input
              id="wsNameInput"
              type="text"
              required
              value={wsFormName}
              onChange={(e) => setWsFormName(e.target.value)}
              placeholder="e.g., Quantum Analytics"
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div>
            <label htmlFor="wsDescInput" className="block text-nexus-muted mb-1.5">
              Description
            </label>
            <textarea
              id="wsDescInput"
              rows={3}
              required
              value={wsFormDesc}
              onChange={(e) => setWsFormDesc(e.target.value)}
              placeholder="Describe the team scope, workloads, or environment for this workspace..."
              className="w-full p-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="wsRegionInput" className="block text-nexus-muted mb-1.5">
                Primary Region
              </label>
              <select
                id="wsRegionInput"
                value={wsFormRegion}
                onChange={(e) => setWsFormRegion(e.target.value)}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="eu-west-1">EU-West (Frankfurt)</option>
                <option value="us-east-1">US-East (Virginia)</option>
                <option value="ap-south-1">APAC (Singapore)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wsStatusInput" className="block text-nexus-muted mb-1.5">
                Workspace Status
              </label>
              <select
                id="wsStatusInput"
                value={wsFormStatus}
                onChange={(e) => setWsFormStatus(e.target.value)}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setWsModalOpen(false)}
              className="h-10 px-4 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] text-xs font-bold transition"
            >
              {wsEditId ? 'Save Changes' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
