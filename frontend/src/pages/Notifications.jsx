import { getActiveIdentity, hydrateIdentityData } from '../lib/accountIdentity';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  PlusCircle,
  RotateCcw,
  Trash2,
  ExternalLink,
  MailOpen,
  Mail,
  Sliders,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

const STORAGE_KEY = 'nexusCoreNotifications_v1';
const MAX_ITEMS = 150;
const CATEGORIES = ['System', 'Incident', 'API', 'AI Model'];
const SEVERITIES = ['Critical', 'Warning', 'Info', 'Success'];

const PAGE_ROUTES = {
  overview: '/',
  analytics: '/analytics',
  data: '/data',
  infrastructure: '/infrastructure',
  ai: '/ai',
  logs: '/logs',
  team: '/team',
  audit: '/audit',
  notifications: '/notifications',
  integrations: '/integrations',
  settings: '/settings',
};

const DEFAULT_PREFS = {
  categories: {
    System: true,
    Incident: true,
    API: true,
    'AI Model': true,
  },
  apiErrorAlerts: true,
  incidentAlerts: true,
  modelWarnings: false,
  loginAlerts: true,
  maintNotices: true,
  weeklyDigest: true,
  recoveryEmail: 'security@northstarlabs.io',
};

function createDefaultItems(...args) { return hydrateIdentityData(_raw_createDefaultItems(...args)); }
function _raw_createDefaultItems(wsId = 'ws_northstar_9f42a', wsName = 'Northstar Labs') {
  const now = Date.now();
  const wsObj = { id: wsId, name: wsName };
  return [
    {
      id: 'NTF-1008',
      category: 'Incident',
      severity: 'Critical',
      title: 'INC-1004 active: Elevated latency on Analytics Engine APAC',
      message:
        'Read replica saturation in Singapore pushed p95 latency to 184 ms with 11/12 active nodes. Investigation is currently in progress.',
      workspace: wsObj,
      source: 'Infrastructure · SVC-ANL-03',
      targetPage: 'infrastructure',
      read: false,
      timestamp: new Date(now - 8 * 60000).toISOString(),
    },
    {
      id: 'NTF-1007',
      category: 'API',
      severity: 'Warning',
      title: 'API rate limit threshold reached (HTTP 429)',
      message:
        'Client python-client exceeded workspace burst quota on /v1/analytics/query. Retry-After header (30s) was enforced.',
      workspace: wsObj,
      source: 'API Gateway · REQ-1048',
      targetPage: 'logs',
      read: false,
      timestamp: new Date(now - 19 * 60000).toISOString(),
    },
    {
      id: 'NTF-1006',
      category: 'AI Model',
      severity: 'Warning',
      title: 'Nexus Vision Engine utilization crossed 80%',
      message:
        'Production vision inference pool reached 81% compute load (214 ms avg response time). Consider shifting strategy to High Throughput.',
      workspace: wsObj,
      source: 'AI Intelligence · NXC-MOD-002',
      targetPage: 'ai',
      read: false,
      timestamp: new Date(now - 34 * 60000).toISOString(),
    },
    {
      id: 'NTF-1005',
      category: 'System',
      severity: 'Info',
      title: 'New device sign-in verified (Mobile Chrome · Android)',
      message:
        'Active session SES-01 authenticated with 2FA enabled. Security confirmation logged for account recovery contact.',
      workspace: wsObj,
      source: 'Security · SES-01',
      targetPage: 'settings',
      read: false,
      timestamp: new Date(now - 52 * 60000).toISOString(),
    },
    {
      id: 'NTF-1004',
      category: 'API',
      severity: 'Critical',
      title: 'Upstream 503 Service Unavailable detected on /v1/vectors/search',
      message:
        'Transient failover on secondary vector node returned HTTP 503. Automated retries succeeded on subsequent probes.',
      workspace: wsObj,
      source: 'API Gateway · REQ-1052',
      targetPage: 'logs',
      read: true,
      timestamp: new Date(now - 2 * 3600000).toISOString(),
    },
    {
      id: 'NTF-1003',
      category: 'AI Model',
      severity: 'Success',
      title: 'GPT Intelligence staging evaluation passed (99.7% success)',
      message:
        'Low-latency inference benchmark recorded 128 ms median latency across 112,680 requests with 0.3% error ratio.',
      workspace: wsObj,
      source: 'AI Intelligence · NXC-MOD-004',
      targetPage: 'ai',
      read: true,
      timestamp: new Date(now - 4 * 3600000).toISOString(),
    },
    {
      id: 'NTF-1002',
      category: 'Incident',
      severity: 'Success',
      title: 'INC-1001 resolved: TLS certificate rotation verified',
      message:
        'Zero-downtime TLS rotation completed across all 36 global edge proxy nodes without customer traffic impact.',
      workspace: wsObj,
      source: 'Infrastructure · SVC-EDG-06',
      targetPage: 'infrastructure',
      read: true,
      timestamp: new Date(now - 9 * 3600000).toISOString(),
    },
    {
      id: 'NTF-1001',
      category: 'System',
      severity: 'Info',
      title: 'Scheduled EU-West control-plane maintenance notice',
      message:
        'Zero-downtime telemetry patch window scheduled for Sunday 02:00 UTC (estimated duration 15 minutes).',
      workspace: wsObj,
      source: 'Platform Operations',
      targetPage: 'settings',
      read: true,
      timestamp: new Date(now - 18 * 3600000).toISOString(),
    },
  ];
}

function loadInitialNotificationState(...args) { return hydrateIdentityData(_raw_loadInitialNotificationState(...args)); }
function _raw_loadInitialNotificationState(wsId, wsName) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) {
        const valid = parsed.items
          .filter(
            (n) =>
              n &&
              typeof n === 'object' &&
              n.id &&
              n.title &&
              !Number.isNaN(new Date(n.timestamp).getTime())
          )
          .slice(0, MAX_ITEMS);

        if (parsed.items.length === 0 || valid.length > 0) {
          const maxNum = valid.reduce((mx, n) => {
            const m = String(n.id).match(/^NTF-(\d+)$/);
            return m ? Math.max(mx, Number(m[1])) : mx;
          }, 1000);

          const savedPrefs = parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {};
          return {
            items: valid,
            seq: Math.max(Number(parsed.seq) || 1009, maxNum + 1),
            prefs: {
              ...DEFAULT_PREFS,
              ...savedPrefs,
              categories: {
                ...DEFAULT_PREFS.categories,
                ...(savedPrefs.categories || {}),
              },
            },
          };
        }
      }
    }
  } catch {
    // fallback to defaults
  }
  return {
    items: createDefaultItems(wsId, wsName),
    seq: 1009,
    prefs: { ...DEFAULT_PREFS, categories: { ...DEFAULT_PREFS.categories } },
  };
}

function formatNotifDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getCategoryVariant(...args) { return hydrateIdentityData(_raw_getCategoryVariant(...args)); }
function _raw_getCategoryVariant(cat) {
  if (cat === 'Incident') return 'warning';
  if (cat === 'API') return 'purple';
  if (cat === 'AI Model') return 'success';
  return 'info';
}

function getSeverityVariant(...args) { return hydrateIdentityData(_raw_getSeverityVariant(...args)); }
function _raw_getSeverityVariant(sev) {
  if (sev === 'Critical') return 'danger';
  if (sev === 'Warning') return 'warning';
  if (sev === 'Success') return 'success';
  return 'neutral';
}

export default function Notifications() {
  const navigate = useNavigate();
  const nexus = useNexus();
  const { showToast, workspaceName, workspaceId, accountPaused } = nexus;

  const init = useMemo(
    () => loadInitialNotificationState(workspaceId, workspaceName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [items, setItems] = useState(init.items);
  const [seqCounter, setSeqCounter] = useState(init.seq);
  const [prefs, setPrefs] = useState(init.prefs);
  const [draftPrefs, setDraftPrefs] = useState(init.prefs);

  // Filters & Pagination
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  // Modal & safe reset
  const [selectedNotifId, setSelectedNotifId] = useState(null);
  const [resetArmed, setResetArmed] = useState(false);
  const resetTimerRef = useRef(null);
  const simIdxRef = useRef(0);

  // Persist state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ seq: seqCounter, prefs, items })
      );
    } catch {
      // ignore storage errors
    }
  }, [items, seqCounter, prefs]);

  // 4 KPI Counts
  const totalCount = items.length;
  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);
  const criticalAndWarningCount = useMemo(
    () => items.filter((n) => n.severity === 'Critical' || n.severity === 'Warning').length,
    [items]
  );
  const readCount = totalCount - unreadCount;

  // Sync unread count if context or window listeners track topbar bell badge
  useEffect(() => {
    nexus.setUnreadCount?.(unreadCount);
    nexus.setUnreadNotifications?.(unreadCount);
    window.dispatchEvent(new CustomEvent('nexus:unreadCount', { detail: unreadCount }));
  }, [unreadCount, nexus]);

  const guardPaused = () => {
    if (accountPaused) {
      showToast('Account is paused — reactivate your account to make changes', 'error');
      return true;
    }
    return false;
  };

  // Filtered notifications
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((n) => {
      const matchCat = activeCategory === 'all' || n.category === activeCategory;
      const matchState =
        stateFilter === 'all' || (stateFilter === 'unread' ? !n.read : n.read);
      const matchSev = severityFilter === 'all' || n.severity === severityFilter;
      const blob =
        `${n.id} ${n.title} ${n.message} ${n.source} ${n.category} ${n.workspace?.name || ''}`.toLowerCase();
      return matchCat && matchState && matchSev && (!q || blob.includes(q));
    });
  }, [items, activeCategory, search, stateFilter, severityFilter]);

  const filteredTotal = filteredItems.length;
  const pageCount = Math.max(1, Math.ceil(filteredTotal / pageSize));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);

  useEffect(() => {
    if (safePageIndex !== pageIndex) setPageIndex(safePageIndex);
  }, [safePageIndex, pageIndex]);

  const pageSlice = useMemo(() => {
    const start = safePageIndex * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePageIndex, pageSize]);

  const startIdx = filteredTotal === 0 ? 0 : safePageIndex * pageSize + 1;
  const endIdx = Math.min((safePageIndex + 1) * pageSize, filteredTotal);

  const hasFilters = Boolean(
    activeCategory !== 'all' ||
      search.trim() ||
      stateFilter !== 'all' ||
      severityFilter !== 'all'
  );

  const selectedNotif = useMemo(
    () => items.find((n) => n.id === selectedNotifId) || null,
    [items, selectedNotifId]
  );

  const handleResetFilters = () => {
    setActiveCategory('all');
    setSearch('');
    setStateFilter('all');
    setSeverityFilter('all');
    setPageIndex(0);
    showToast('Notification filters reset');
  };

  const handleOpenNotif = (notif) => {
    if (!notif.read && !accountPaused) {
      setItems((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
      );
    }
    setSelectedNotifId(notif.id);
  };

  const handleToggleRead = (notif) => {
    if (guardPaused()) return;
    const nextRead = !notif.read;
    setItems((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, read: nextRead } : item))
    );
    showToast(nextRead ? 'Marked as read' : 'Marked as unread');
  };

  const handleDeleteNotif = (notifId) => {
    if (guardPaused()) return;
    setItems((prev) => prev.filter((item) => item.id !== notifId));
    if (selectedNotifId === notifId) setSelectedNotifId(null);
    showToast('Notification deleted');
  };

  const handleMarkAllRead = () => {
    if (guardPaused()) return;
    if (unreadCount === 0) return;
    const changed = unreadCount;
    setItems((prev) => prev.map((item) => (item.read ? item : { ...item, read: true })));
    showToast(`Marked ${changed} ${changed === 1 ? 'notification' : 'notifications'} as read`);
  };

  const handleSimulateAlert = () => {
    if (guardPaused()) return;
    const templates = [
      {
        category: 'Incident',
        severity: 'Critical',
        isApiError: false,
        title: 'Simulated cluster latency spike on EU-West',
        message:
          'Synthetic probe detected response latency crossing 195 ms on Inference Cluster EU-West.',
        source: 'Infrastructure · Probe',
        targetPage: 'infrastructure',
      },
      {
        category: 'API',
        severity: 'Warning',
        isApiError: true,
        title: 'API Error HTTP 429 burst warning on /v1/inference/chat',
        message:
          'Recorded POST /v1/inference/chat failed with HTTP 429 (142 ms · Client: sdk-node-2.4).',
        source: 'API Gateway · REQ-1054',
        targetPage: 'logs',
      },
      {
        category: 'AI Model',
        severity: 'Info',
        isApiError: false,
        title: 'Simulated AI model health check: Claude Reasoning nominal',
        message:
          'Model health score verified at 99.1% with 215 ms average latency across active workers.',
        source: 'AI Intelligence · NXC-MOD-003',
        targetPage: 'ai',
      },
      {
        category: 'System',
        severity: 'Success',
        isApiError: false,
        title: 'Simulated workspace backup snapshot completed',
        message:
          'Configuration and audit trail snapshot verified in local browser storage.',
        source: 'System Operations',
        targetPage: 'audit',
      },
    ];

    const tpl = templates[simIdxRef.current % templates.length];
    simIdxRef.current += 1;

    if (!prefs.categories[tpl.category]) {
      showToast(`${tpl.category} category is muted in Preferences`, 'error');
      return;
    }
    if (tpl.isApiError && !prefs.apiErrorAlerts) {
      showToast('API Error Alerts (4xx/5xx) are turned OFF in Preferences', 'error');
      return;
    }

    const newEntry = {
      id: `NTF-${seqCounter}`,
      category: tpl.category,
      severity: tpl.severity,
      title: tpl.title,
      message: tpl.message,
      workspace: {
        id: workspaceId || 'ws_northstar_9f42a',
        name: workspaceName || getActiveIdentity().workspaceName,
      },
      source: tpl.source,
      targetPage: tpl.targetPage,
      read: false,
      timestamp: new Date().toISOString(),
    };

    setItems((prev) => [newEntry, ...prev].slice(0, MAX_ITEMS));
    setSeqCounter((s) => s + 1);
    setPageIndex(0);
    showToast(`New ${tpl.category} notification received`);
  };

  const handleResetInbox = () => {
    if (guardPaused()) return;
    if (!resetArmed) {
      setResetArmed(true);
      showToast('Tap "Confirm Reset?" within 4s to restore default notifications');
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setResetArmed(false), 4000);
      return;
    }
    setResetArmed(false);
    clearTimeout(resetTimerRef.current);
    const freshItems = createDefaultItems(workspaceId, workspaceName);
    const freshPrefs = { ...DEFAULT_PREFS, categories: { ...DEFAULT_PREFS.categories } };
    setItems(freshItems);
    setSeqCounter(1009);
    setPrefs(freshPrefs);
    setDraftPrefs(freshPrefs);
    setActiveCategory('all');
    setSearch('');
    setStateFilter('all');
    setSeverityFilter('all');
    setPageIndex(0);
    setSelectedNotifId(null);
    showToast('Notifications restored to defaults');
  };

  const handleSavePrefs = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    setPrefs({
      ...draftPrefs,
      categories: { ...draftPrefs.categories },
    });
    showToast('Notification preferences saved');
  };

  const handleOpenModule = (pageKey) => {
    const dest = PAGE_ROUTES[pageKey] || '/';
    setSelectedNotifId(null);
    navigate(dest);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              ALERTS &amp; INBOX
            </span>
            <Badge variant="neutral">Live Synced · LocalStorage</Badge>
            <button
              type="button"
              onClick={handleResetInbox}
              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 transition ${
                resetArmed
                  ? 'bg-rose-500/15 border-rose-500/40 text-nexus-danger font-bold'
                  : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border hover:border-nexus-accent/50 text-nexus-muted hover:text-nexus-accent'
              }`}
            >
              <RotateCcw className="w-2.5 h-2.5" />
              {resetArmed ? 'Confirm Reset?' : 'Reset Inbox'}
            </button>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Notifications Center
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-2xl">
            Monitor System, Incident, API, and AI Model alerts, manage read states, and control delivery preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSimulateAlert}
            className="h-10 px-3.5 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center gap-1.5 transition"
          >
            <PlusCircle className="w-3.5 h-3.5 text-nexus-accent" />
            Simulate Alert
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All Read
          </button>
        </div>
      </div>

      {/* 4 NOTIFICATION KPIS (CONSISTENT SINGLE-COLUMN MOBILE STACK) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Total Notifications</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {totalCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">All recorded alerts</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Unread Alerts</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-danger tabular-nums mt-2">
            {unreadCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Awaiting review</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Critical &amp; Warnings</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-amber tabular-nums mt-2">
            {criticalAndWarningCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">High-priority items</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Read / Reviewed</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {readCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Acknowledged items</div>
        </article>
      </div>

      {/* MAIN GRID: INBOX (8 COLS) + PREFERENCES (4 COLS) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* INBOX CARD */}
        <section className="xl:col-span-8 rounded-2xl bg-nexus-panel border border-nexus-border shadow-lg overflow-hidden">
          {/* Category Tabs with Unread Counts */}
          <div
            className="p-4 border-b border-nexus-border flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Notification categories"
          >
            {['all', ...CATEGORIES].map((cat) => {
              const isAct = activeCategory === cat;
              const catUnread = items.filter(
                (n) => !n.read && (cat === 'all' || n.category === cat)
              ).length;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isAct}
                  onClick={() => {
                    setActiveCategory(cat);
                    setPageIndex(0);
                  }}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    isAct
                      ? 'border-nexus-accent/50 bg-nexus-accent/15 text-nexus-accent'
                      : 'border-nexus-border bg-nexus-raised text-nexus-muted hover:text-nexus-text'
                  }`}
                >
                  <span>{cat === 'all' ? 'All' : cat}</span>
                  {catUnread > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-nexus-danger/20 text-nexus-danger text-[10px] font-bold tabular-nums leading-none">
                      {catUnread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search & Filter Toolbar (Full-Height h-10 Grid) */}
          <div className="p-4 border-b border-nexus-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="notifSearchInput"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Search Alerts
              </label>
              <input
                id="notifSearchInput"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPageIndex(0);
                }}
                placeholder="Search title, source or message..."
                autoComplete="off"
                className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label
                htmlFor="notifStateFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Read State
              </label>
              <select
                id="notifStateFilter"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setPageIndex(0);
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All States</option>
                <option value="unread">Unread Only</option>
                <option value="read">Read Only</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="notifSeverityFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Severity
              </label>
              <select
                id="notifSeverityFilter"
                value={severityFilter}
                onChange={(e) => {
                  setSeverityFilter(e.target.value);
                  setPageIndex(0);
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Severities</option>
                {SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                disabled={!hasFilters}
                onClick={handleResetFilters}
                className="w-full h-10 px-3 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            </div>
          </div>

          {/* Meta Bar */}
          <div className="px-4 py-3 border-b border-nexus-border flex flex-wrap items-center justify-between gap-2 text-xs text-nexus-muted">
            <span className="font-semibold text-nexus-text inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-nexus-accent" />
              {filteredTotal} {filteredTotal === 1 ? 'notification' : 'notifications'}
            </span>
            <span>Tap any item to inspect details</span>
          </div>

          {/* Notification List */}
          <div>
            {pageSlice.length ? (
              pageSlice.map((n) => (
                <article
                  key={n.id}
                  className={`p-4 border-b border-nexus-border/60 last:border-b-0 ${
                    n.read
                      ? 'hover:bg-white/[0.02]'
                      : 'bg-nexus-accent/[0.04] hover:bg-nexus-accent/[0.07]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenNotif(n)}
                      className="flex-1 min-w-0 text-left group"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {n.read ? (
                          <span
                            className="w-2 h-2 rounded-full bg-slate-600 shrink-0"
                            title="Read"
                          />
                        ) : (
                          <span
                            className="w-2 h-2 rounded-full bg-nexus-accent shrink-0 shadow-[0_0_8px_rgba(83,229,194,0.6)]"
                            title="Unread"
                          />
                        )}
                        <Badge variant={getCategoryVariant(n.category)}>
                          {n.category}
                        </Badge>
                        <Badge variant={getSeverityVariant(n.severity)}>
                          {n.severity}
                        </Badge>
                        <span className="font-mono text-[10px] text-nexus-muted tabular-nums">
                          {formatNotifDateTime(n.timestamp)}
                        </span>
                      </div>

                      <h3
                        className={`text-xs sm:text-sm font-semibold mt-2 leading-snug group-hover:text-nexus-accent transition ${
                          n.read ? 'text-nexus-text/85' : 'text-nexus-text'
                        }`}
                      >
                        {n.title}
                      </h3>
                      <p className="text-[11px] text-nexus-muted mt-1 line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="text-[10px] font-mono text-slate-400 mt-2">
                        {n.source} · {n.workspace?.name || workspaceName}
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-nexus-border/50">
                      <button
                        type="button"
                        onClick={() => handleToggleRead(n)}
                        className="h-8 px-2.5 rounded-lg bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-[11px] font-semibold text-nexus-text inline-flex items-center gap-1 transition"
                      >
                        {n.read ? (
                          <>
                            <Mail className="w-3 h-3" /> Unread
                          </>
                        ) : (
                          <>
                            <MailOpen className="w-3 h-3 text-nexus-accent" /> Mark Read
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotif(n.id)}
                        aria-label="Delete notification"
                        className="h-8 w-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger inline-flex items-center justify-center transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-nexus-muted">
                No notifications match your active filters.
              </div>
            )}
          </div>

          {/* Pagination */}
          <div className="px-4 py-3.5 border-t border-nexus-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-nexus-muted">
            <span>
              {filteredTotal === 0
                ? 'Showing 0–0 of 0'
                : `Showing ${startIdx}–${endIdx} of ${filteredTotal}`}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Items per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPageIndex(0);
                }}
                className="nexus-select h-9 px-2.5 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
              </select>

              <button
                type="button"
                disabled={safePageIndex === 0}
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                className="h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text font-semibold hover:border-nexus-accent/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>

              <span className="tabular-nums px-1">
                Page {safePageIndex + 1} of {pageCount}
              </span>

              <button
                type="button"
                disabled={safePageIndex >= pageCount - 1}
                onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
                className="h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text font-semibold hover:border-nexus-accent/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* NOTIFICATION PREFERENCES CARD */}
        <aside className="xl:col-span-4 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg h-fit">
          <div className="pb-4 mb-4 border-b border-nexus-border">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              PREFERENCES
            </span>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-nexus-accent" />
              Notification Preferences
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Choose inbox categories and simulated alert routing. Synced live with Settings.
            </p>
          </div>

          <form onSubmit={handleSavePrefs} className="space-y-4">
            {/* Inbox Categories */}
            <div className="space-y-2.5 text-xs">
              <div className="text-[10px] font-bold tracking-wider uppercase text-nexus-muted">
                INBOX CATEGORIES
              </div>

              {[
                {
                  key: 'System',
                  title: 'System Notifications',
                  desc: 'Security, workspace & maintenance',
                },
                {
                  key: 'Incident',
                  title: 'Incident Notifications',
                  desc: 'Outages, SLA & workflow updates',
                },
                {
                  key: 'API',
                  title: 'API Notifications',
                  desc: 'API keys & gateway activity',
                },
                {
                  key: 'AI Model',
                  title: 'AI Model Notifications',
                  desc: 'Model health, providers & deployments',
                },
              ].map((cat) => (
                <label
                  key={cat.key}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-nexus-raised border border-nexus-border cursor-pointer"
                >
                  <span className="min-w-0">
                    <strong className="block text-nexus-text">{cat.title}</strong>
                    <span className="text-[11px] text-nexus-muted">{cat.desc}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(draftPrefs.categories[cat.key])}
                    onChange={(e) =>
                      setDraftPrefs((prev) => ({
                        ...prev,
                        categories: {
                          ...prev.categories,
                          [cat.key]: e.target.checked,
                        },
                      }))
                    }
                    className="accent-[#53e5c2] w-4 h-4 shrink-0"
                  />
                </label>
              ))}

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-nexus-raised border border-nexus-border cursor-pointer">
                <span className="min-w-0">
                  <strong className="block text-nexus-text">
                    API Error Alerts (4xx / 5xx)
                  </strong>
                  <span className="text-[11px] text-nexus-muted">
                    Rate limits, timeouts &amp; server errors
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(draftPrefs.apiErrorAlerts)}
                  onChange={(e) =>
                    setDraftPrefs((prev) => ({
                      ...prev,
                      apiErrorAlerts: e.target.checked,
                    }))
                  }
                  className="accent-[#53e5c2] w-4 h-4 shrink-0"
                />
              </label>
            </div>

            {/* Settings Alerts & Simulated Routing */}
            <div className="pt-3 border-t border-nexus-border/70 space-y-2 text-xs">
              <div className="text-[10px] font-bold tracking-wider uppercase text-nexus-muted">
                SETTINGS ALERTS &amp; SIMULATED ROUTING
              </div>

              {[
                { key: 'incidentAlerts', label: 'Incident Alerts (Workspace)' },
                { key: 'modelWarnings', label: 'Model Health Warnings' },
                { key: 'loginAlerts', label: 'New Device Login Alerts' },
                { key: 'maintNotices', label: 'Maintenance Notices' },
                { key: 'weeklyDigest', label: 'Weekly Intelligence Digest' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 cursor-pointer py-1"
                >
                  <span className="text-nexus-text">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draftPrefs[item.key])}
                    onChange={(e) =>
                      setDraftPrefs((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="accent-[#53e5c2] w-4 h-4 shrink-0"
                  />
                </label>
              ))}

              <p className="text-[10px] font-mono text-nexus-muted pt-1 leading-relaxed break-words">
                Simulated target: {draftPrefs.recoveryEmail} · Local preview only (no real email sent until Phase 6).
              </p>
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs transition"
            >
              Save Preferences
            </button>
          </form>
        </aside>
      </div>

      {/* NOTIFICATION DETAIL MODAL */}
      <Modal
        open={Boolean(selectedNotif)}
        onClose={() => setSelectedNotifId(null)}
        eyebrow={selectedNotif ? `NOTIFICATION · ${selectedNotif.id}` : 'NOTIFICATION'}
        title={selectedNotif ? selectedNotif.title : ''}
        maxWidth="max-w-lg"
      >
        {selectedNotif && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-nexus-accent">
                {selectedNotif.id}
              </span>
              <Badge variant={getCategoryVariant(selectedNotif.category)}>
                {selectedNotif.category}
              </Badge>
              <Badge variant={getSeverityVariant(selectedNotif.severity)}>
                {selectedNotif.severity}
              </Badge>
              <Badge variant={selectedNotif.read ? 'neutral' : 'danger'}>
                {selectedNotif.read ? 'Read' : 'Unread'}
              </Badge>
            </div>

            <p className="text-xs text-nexus-text leading-relaxed p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
              {selectedNotif.message || 'No additional details provided.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Source</span>
                <strong className="block text-nexus-text mt-1">
                  {selectedNotif.source}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Workspace
                </span>
                <strong className="block text-nexus-text mt-1">
                  {selectedNotif.workspace?.name || workspaceName}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border sm:col-span-2">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Received At
                </span>
                <strong className="block font-mono text-[11px] text-nexus-text tabular-nums mt-1">
                  {formatNotifDateTime(selectedNotif.timestamp)}
                </strong>
                <span className="block font-mono text-[10px] text-nexus-muted mt-0.5">
                  {selectedNotif.timestamp}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-nexus-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleRead(selectedNotif)}
                  className="h-9 px-3.5 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs transition"
                >
                  {selectedNotif.read ? 'Mark as Unread' : 'Mark as Read'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNotif(selectedNotif.id)}
                  className="h-9 px-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-xs transition"
                >
                  Delete
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleOpenModule(selectedNotif.targetPage)}
                className="h-9 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs inline-flex items-center gap-1.5 transition"
              >
                Open Module
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
