import { getActiveIdentity, hydrateIdentityData } from '../lib/accountIdentity';
import { useState, useMemo, useEffect, useRef } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
} from '@tanstack/react-table';
import {
  History,
  Download,
  FileText,
  RotateCcw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  PlusCircle,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

const AUDIT_STORAGE_KEY = 'nexusCoreAuditTrail_v1';
const AUDIT_MAX_RECORDS = 250;

const ACTION_TYPES = [
  'Create',
  'Update',
  'Delete',
  'Switch',
  'Role Change',
  'Permission Change',
  'Invite',
  'Status Change',
  'Security Policy',
  'Rotate',
  'Revoke',
  'Reset',
];

const RESOURCE_TYPES = [
  'Workspace',
  'Member',
  'Invitation',
  'Permissions',
  'General Settings',
  'Account',
  'User Profile',
  'Appearance',
  'Notification Settings',
  'Security',
  'Security Session',
  'API Key',
  'Incident',
  'Infrastructure',
  'AI Model',
  'AI Provider',
  'Integration',
];

const SECURITY_RESOURCES = new Set([
  'Security',
  'Security Session',
  'Permissions',
  'Member',
  'Invitation',
  'API Key',
  'Account',
]);

function createDefaultAuditLogs(...args) { return hydrateIdentityData(_raw_createDefaultAuditLogs(...args)); }
function _raw_createDefaultAuditLogs() {
  const now = Date.now();
  const ws = { id: 'ws_northstar_9f42a', name: 'Northstar Labs' };
  const owner = {
    name: 'Mohd Arif',
    email: 'arif@northstarlabs.io',
    role: 'Owner',
    identityMode: 'Simulated (Phase 5)',
  };
  const admin = {
    name: 'Sarah Jenkins',
    email: 'sarah@northstarlabs.io',
    role: 'Admin',
    identityMode: 'Simulated (Phase 5)',
  };

  return [
    {
      id: 'AUD-1008',
      timestamp: new Date(now - 9 * 60000).toISOString(),
      actor: owner,
      workspace: ws,
      actionType: 'Security Policy',
      resource: 'Security',
      resourceId: 'sec_policy',
      summary: 'Verified Two-Factor Authentication (2FA) and CIDR IP Allowlist policy',
      before: { twoFactor: false, sessionTimeout: '1h' },
      after: { twoFactor: true, sessionTimeout: '30m' },
    },
    {
      id: 'AUD-1007',
      timestamp: new Date(now - 24 * 60000).toISOString(),
      actor: owner,
      workspace: ws,
      actionType: 'Status Change',
      resource: 'Incident',
      resourceId: 'INC-1004',
      summary: 'INC-1004 transitioned from Open to Investigating (Analytics Engine APAC)',
      before: { status: 'Open', severity: 'Critical' },
      after: { status: 'Investigating', severity: 'Critical' },
    },
    {
      id: 'AUD-1006',
      timestamp: new Date(now - 52 * 60000).toISOString(),
      actor: admin,
      workspace: ws,
      actionType: 'Create',
      resource: 'API Key',
      resourceId: 'KEY-102',
      summary: 'Created Staging API key "Analytics Ingestion Pipeline"',
      before: null,
      after: {
        name: 'Analytics Ingestion Pipeline',
        env: 'Staging',
        scopes: 'read:metrics, write:events',
        status: 'Active',
      },
    },
    {
      id: 'AUD-1005',
      timestamp: new Date(now - 2 * 3600000).toISOString(),
      actor: owner,
      workspace: ws,
      actionType: 'Permission Change',
      resource: 'Permissions',
      resourceId: 'Manager:team',
      summary: 'Updated Manager permission on Teams & Access module',
      before: { 'Manager · Teams & Access': 'None' },
      after: { 'Manager · Teams & Access': 'View' },
    },
    {
      id: 'AUD-1004',
      timestamp: new Date(now - 4 * 3600000).toISOString(),
      actor: admin,
      workspace: ws,
      actionType: 'Invite',
      resource: 'Invitation',
      resourceId: 'daniel@northstarlabs.io',
      summary: 'Invited Daniel Morales (daniel@northstarlabs.io) as Viewer',
      before: null,
      after: {
        name: 'Daniel Morales',
        email: 'daniel@northstarlabs.io',
        role: 'Viewer',
        status: 'Pending',
      },
    },
    {
      id: 'AUD-1003',
      timestamp: new Date(now - 7 * 3600000).toISOString(),
      actor: owner,
      workspace: { id: 'ws_atlas_4d81e', name: 'Atlas Core AI' },
      actionType: 'Create',
      resource: 'Workspace',
      resourceId: 'ws_atlas_4d81e',
      summary: 'Provisioned workspace "Atlas Core AI" in US-East (Virginia)',
      before: null,
      after: { name: 'Atlas Core AI', region: 'us-east-1', status: 'Active' },
    },
    {
      id: 'AUD-1002',
      timestamp: new Date(now - 16 * 3600000).toISOString(),
      actor: owner,
      workspace: ws,
      actionType: 'Update',
      resource: 'General Settings',
      resourceId: 'general_prefs',
      summary: 'Configured platform timezone and Live Telemetry Sync preference',
      before: { timezone: 'UTC', autoSync: false },
      after: { timezone: 'Asia/Kolkata', autoSync: true },
    },
    {
      id: 'AUD-1001',
      timestamp: new Date(now - 26 * 3600000).toISOString(),
      actor: admin,
      workspace: ws,
      actionType: 'Revoke',
      resource: 'API Key',
      resourceId: 'KEY-103',
      summary: 'Revoked legacy Development API key "Legacy Audit Export Script"',
      before: { status: 'Active' },
      after: { status: 'Revoked' },
    },
  ];
}

function loadInitialAuditState(...args) { return hydrateIdentityData(_raw_loadInitialAuditState(...args)); }
function _raw_loadInitialAuditState() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.logs) && parsed.logs.length) {
        const valid = parsed.logs
          .filter(
            (item) =>
              item &&
              typeof item === 'object' &&
              item.id &&
              item.timestamp &&
              !Number.isNaN(new Date(item.timestamp).getTime())
          )
          .slice(0, AUDIT_MAX_RECORDS);
        if (valid.length) {
          const maxNum = valid.reduce((mx, ev) => {
            const m = String(ev.id).match(/^AUD-(\d+)$/);
            return m ? Math.max(mx, Number(m[1])) : mx;
          }, 1000);
          return {
            logs: valid,
            seq: Math.max(Number(parsed.seq) || 1009, maxNum + 1),
          };
        }
      }
    }
  } catch {
    // fallback to defaults
  }
  return { logs: createDefaultAuditLogs(), seq: 1009 };
}

function formatAuditTime(iso) {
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

function getActionBadgeVariant(...args) { return hydrateIdentityData(_raw_getActionBadgeVariant(...args)); }
function _raw_getActionBadgeVariant(actionType) {
  if (['Create', 'Invite', 'Invite Accepted', 'Invite Renewed'].includes(actionType)) {
    return 'success';
  }
  if (['Delete', 'Revoke', 'Reset', 'Invite Expired'].includes(actionType)) {
    return 'danger';
  }
  if (
    ['Security Policy', 'Role Change', 'Permission Change', 'Status Change', 'Rotate'].includes(
      actionType
    )
  ) {
    return 'warning';
  }
  return 'info';
}

function formatDiffValue(val) {
  if (val === undefined || val === null || val === '') return '—';
  if (Array.isArray(val)) return val.length ? val.join(', ') : '[]';
  if (typeof val === 'boolean') return val ? 'Enabled (true)' : 'Disabled (false)';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function downloadFile(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AuditTrail() {
  const { showToast, workspaceName, workspaceId, accountPaused } = useNexus();

  const initialState = useMemo(() => loadInitialAuditState(), []);
  const [logs, setLogs] = useState(initialState.logs);
  const [seqCounter, setSeqCounter] = useState(initialState.seq);

  // Filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [resourceFilter, setResourceFilter] = useState('all');
  const [actorFilter, setActorFilter] = useState('all');
  const [workspaceFilter, setWorkspaceFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // TanStack Table state (default: Timestamp desc, 10 rows/page)
  const [sorting, setSorting] = useState([{ id: 'timestamp', desc: true }]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });

  // Detail Modal & 2-step reset
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [resetArmed, setResetArmed] = useState(false);
  const resetTimerRef = useRef(null);
  const sampleIdxRef = useRef(0);

  const resetPage = () => setPagination((prev) => ({ ...prev, pageIndex: 0 }));

  useEffect(() => {
    try {
      localStorage.setItem(
        AUDIT_STORAGE_KEY,
        JSON.stringify({ seq: seqCounter, logs })
      );
    } catch {
      // ignore storage errors
    }
  }, [logs, seqCounter]);

  const guardPaused = () => {
    if (accountPaused) {
      showToast('Account is paused — reactivate your account to make changes', 'error');
      return true;
    }
    return false;
  };

  // Dynamic Actor & Workspace options
  const actorOptions = useMemo(
    () => Array.from(new Set(logs.map((e) => e.actor?.name).filter(Boolean))).sort(),
    [logs]
  );

  const workspaceOptions = useMemo(
    () =>
      Array.from(
        new Set([workspaceName, ...logs.map((e) => e.workspace?.name)].filter(Boolean))
      ).sort(),
    [logs, workspaceName]
  );

  // 4 Audit KPIs
  const totalEvents = logs.length;
  const todayEvents = useMemo(() => {
    const cutoff = Date.now() - 24 * 3600000;
    return logs.filter((e) => new Date(e.timestamp).getTime() >= cutoff).length;
  }, [logs]);
  const securityEvents = useMemo(
    () => logs.filter((e) => SECURITY_RESOURCES.has(e.resource)).length,
    [logs]
  );
  const uniqueActorsCount = useMemo(
    () => new Set(logs.map((e) => e.actor?.email || e.actor?.name)).size,
    [logs]
  );

  // Filtered records
  const { filteredLogs, isInvalidRange } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const parsedFrom = dateFrom ? new Date(dateFrom).getTime() : NaN;
    const parsedTo = dateTo ? new Date(dateTo).getTime() : NaN;
    const fromMs = Number.isNaN(parsedFrom) ? null : parsedFrom;
    const toMs = Number.isNaN(parsedTo)
      ? null
      : dateTo.length === 16
      ? parsedTo + 59999
      : parsedTo;
    const invalid = fromMs !== null && toMs !== null && fromMs > toMs;

    const list = logs.filter((ev) => {
      const evMs = new Date(ev.timestamp).getTime();
      const blob =
        `${ev.id} ${ev.actor?.name} ${ev.actor?.email} ${ev.actor?.role} ${ev.actionType} ${ev.resource} ${ev.resourceId} ${ev.workspace?.name} ${ev.summary} ${JSON.stringify(ev.before)} ${JSON.stringify(ev.after)}`.toLowerCase();
      const matchQ = !q || blob.includes(q);
      const matchAction =
        actionFilter === 'all' ||
        ev.actionType === actionFilter ||
        (actionFilter === 'Invite' && String(ev.actionType).startsWith('Invite'));
      const matchRes = resourceFilter === 'all' || ev.resource === resourceFilter;
      const matchActor = actorFilter === 'all' || ev.actor?.name === actorFilter;
      const matchWs = workspaceFilter === 'all' || ev.workspace?.name === workspaceFilter;
      const matchFrom = fromMs === null || evMs >= fromMs;
      const matchTo = toMs === null || evMs <= toMs;
      return (
        matchQ &&
        matchAction &&
        matchRes &&
        matchActor &&
        matchWs &&
        matchFrom &&
        matchTo
      );
    });

    return { filteredLogs: list, isInvalidRange: invalid };
  }, [
    logs,
    search,
    actionFilter,
    resourceFilter,
    actorFilter,
    workspaceFilter,
    dateFrom,
    dateTo,
  ]);

  const columns = useMemo(
    () => [
      {
        id: 'timestamp',
        accessorFn: (row) => new Date(row.timestamp).getTime(),
        header: 'Timestamp',
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <div className="font-mono text-[11px] text-nexus-text tabular-nums">
              {formatAuditTime(row.original.timestamp)}
            </div>
            <div className="font-mono text-[10px] text-nexus-accent mt-0.5">
              {row.original.id}
            </div>
          </div>
        ),
      },
      {
        id: 'actor',
        accessorFn: (row) => row.actor?.name || '',
        header: 'Actor & Role',
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <div className="font-semibold text-nexus-text">
              {row.original.actor?.name || 'Unknown'}
            </div>
            <div className="text-[10px] text-nexus-muted mt-0.5">
              {row.original.actor?.role} · {row.original.actor?.email}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'actionType',
        header: 'Action Type',
        cell: (info) => (
          <Badge variant={getActionBadgeVariant(info.getValue())}>
            {info.getValue()}
          </Badge>
        ),
      },
      {
        accessorKey: 'resource',
        header: 'Resource',
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <div className="font-medium text-nexus-text">{row.original.resource}</div>
            <div className="font-mono text-[10px] text-nexus-muted mt-0.5 truncate max-w-[160px]">
              {row.original.resourceId}
            </div>
          </div>
        ),
      },
      {
        id: 'workspace',
        accessorFn: (row) => row.workspace?.name || '',
        header: 'Workspace',
        cell: (info) => (
          <span className="whitespace-nowrap text-xs text-nexus-muted">
            {info.getValue()}
          </span>
        ),
      },
      {
        accessorKey: 'summary',
        header: 'Change Summary',
        enableSorting: false,
        cell: (info) => (
          <div className="text-xs text-nexus-text max-w-[300px] leading-snug line-clamp-2">
            {info.getValue()}
          </div>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: filteredLogs,
    columns,
    state: {
      sorting,
      pagination,
    },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const sortedRows = table.getSortedRowModel().rows;
  const totalFiltered = sortedRows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const currentPage = pagination.pageIndex + 1;
  const startIdx =
    totalFiltered === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const endIdx = Math.min(
    (pagination.pageIndex + 1) * pagination.pageSize,
    totalFiltered
  );

  const hasFilters = Boolean(
    search.trim() ||
      actionFilter !== 'all' ||
      resourceFilter !== 'all' ||
      actorFilter !== 'all' ||
      workspaceFilter !== 'all' ||
      dateFrom ||
      dateTo
  );

  const handleResetFilters = () => {
    setSearch('');
    setActionFilter('all');
    setResourceFilter('all');
    setActorFilter('all');
    setWorkspaceFilter('all');
    setDateFrom('');
    setDateTo('');
    resetPage();
    showToast('Audit filters reset');
  };

  const handleResetAuditData = () => {
    if (guardPaused()) return;
    if (!resetArmed) {
      setResetArmed(true);
      showToast('Tap "Confirm Reset?" within 4s to restore default audit data');
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setResetArmed(false), 4000);
      return;
    }
    setResetArmed(false);
    clearTimeout(resetTimerRef.current);
    setLogs(createDefaultAuditLogs());
    setSeqCounter(1009);
    handleResetFilters();
    showToast('Audit Trail restored to default records');
  };

  const handleRecordSampleEvent = () => {
    if (guardPaused()) return;
    const templates = [
      {
        actionType: 'Rotate',
        resource: 'API Key',
        resourceId: 'KEY-101',
        summary: 'Rotated secret for Production API key "Primary Production Gateway"',
        before: { maskedKey: 'nxc_live_98a4••••••••••••7c21' },
        after: { maskedKey: 'nxc_live_4f1b••••••••••••9d02' },
      },
      {
        actionType: 'Role Change',
        resource: 'Member',
        resourceId: 'marcus@northstarlabs.io',
        summary: 'Updated Marcus Chen workspace role from Manager to Admin',
        before: { role: 'Manager' },
        after: { role: 'Admin' },
      },
      {
        actionType: 'Update',
        resource: 'AI Model',
        resourceId: 'NXC-MOD-001',
        summary: 'Updated Nexus Language Core inference strategy to low-latency',
        before: { strategy: 'balanced', deployment: 'Production' },
        after: { strategy: 'low-latency', deployment: 'Production' },
      },
    ];
    const tpl = templates[sampleIdxRef.current % templates.length];
    sampleIdxRef.current += 1;

    const newEntry = {
      id: `AUD-${seqCounter}`,
      timestamp: new Date().toISOString(),
      actor: {
        name: 'Mohd Arif',
        email: 'arif@northstarlabs.io',
        role: 'Owner',
        identityMode: 'Simulated (Phase 5)',
      },
      workspace: {
        id: workspaceId || 'ws_northstar_9f42a',
        name: workspaceName || getActiveIdentity().workspaceName,
      },
      ...tpl,
    };

    setLogs((prev) => [newEntry, ...prev].slice(0, AUDIT_MAX_RECORDS));
    setSeqCounter((s) => s + 1);
    resetPage();
    showToast(`Recorded ${newEntry.id} (${newEntry.actionType} · ${newEntry.resource})`);
  };

  const handleExportCSV = () => {
    if (!sortedRows.length) {
      showToast('No matching audit records to export', 'error');
      return;
    }
    const headers = [
      'Audit ID',
      'Timestamp',
      'Actor',
      'Role',
      'Email',
      'Action Type',
      'Resource',
      'Resource ID',
      'Workspace',
      'Summary',
      'Before',
      'After',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = sortedRows.map((row) => {
      const ev = row.original;
      return [
        ev.id,
        ev.timestamp,
        ev.actor?.name,
        ev.actor?.role,
        ev.actor?.email,
        ev.actionType,
        ev.resource,
        ev.resourceId,
        ev.workspace?.name,
        ev.summary,
        ev.before === null ? 'null' : JSON.stringify(ev.before),
        ev.after === null ? 'null' : JSON.stringify(ev.after),
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.map(esc).join(','), ...rows].join('\r\n');
    downloadFile(
      csv,
      'text/csv;charset=utf-8;',
      `nexus-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(`Exported ${sortedRows.length} audit records as CSV`);
  };

  const handleExportJSON = () => {
    if (!sortedRows.length) {
      showToast('No matching audit records to export', 'error');
      return;
    }
    const payload = sortedRows.map((row) => row.original);
    downloadFile(
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8;',
      `nexus-audit-trail-${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast(`Exported ${sortedRows.length} audit records as JSON`);
  };

  // Diff keys for selected modal event
  const diffRows = useMemo(() => {
    if (!selectedEvent) return [];
    const beforeObj =
      selectedEvent.before &&
      typeof selectedEvent.before === 'object' &&
      !Array.isArray(selectedEvent.before)
        ? selectedEvent.before
        : {};
    const afterObj =
      selectedEvent.after &&
      typeof selectedEvent.after === 'object' &&
      !Array.isArray(selectedEvent.after)
        ? selectedEvent.after
        : {};
    const keys = Array.from(
      new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)])
    );
    return keys.map((k) => ({
      field: k,
      beforeVal: Object.prototype.hasOwnProperty.call(beforeObj, k)
        ? formatDiffValue(beforeObj[k])
        : '—',
      afterVal: Object.prototype.hasOwnProperty.call(afterObj, k)
        ? formatDiffValue(afterObj[k])
        : '—',
    }));
  }, [selectedEvent]);

  const handleCopyAuditJson = () => {
    if (!selectedEvent) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(JSON.stringify(selectedEvent, null, 2))
        .catch(() => {});
    }
    setCopiedId(selectedEvent.id);
    showToast(`Copied JSON for ${selectedEvent.id}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              COMPLIANCE &amp; GOVERNANCE
            </span>
            <Badge variant="neutral">Simulated · LocalStorage</Badge>
            <button
              type="button"
              onClick={handleResetAuditData}
              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 transition ${
                resetArmed
                  ? 'bg-rose-500/15 border-rose-500/40 text-nexus-danger font-bold'
                  : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border hover:border-nexus-accent/50 text-nexus-muted hover:text-nexus-accent'
              }`}
            >
              <RotateCcw className="w-2.5 h-2.5" />
              {resetArmed ? 'Confirm Reset?' : 'Reset Audit Data'}
            </button>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Audit Trail
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-2xl">
            Central chronological log of administrative actions, actor identity, and before/after change history across all workspaces.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRecordSampleEvent}
            className="h-10 px-3.5 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center gap-1.5 transition"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Log Sample Event
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-10 px-3.5 rounded-xl bg-nexus-accent/10 hover:bg-nexus-accent/20 border border-nexus-accent/35 text-nexus-accent font-semibold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="h-10 px-3.5 rounded-xl bg-nexus-blue/10 hover:bg-nexus-blue/20 border border-nexus-blue/35 text-nexus-blue font-semibold text-xs inline-flex items-center gap-1.5 transition"
          >
            <FileText className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* 4 AUDIT KPIS (CONSISTENT SINGLE-COLUMN MOBILE STACK) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Total Audit Events</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {totalEvents}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Persisted central records</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Events Today</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {todayEvents}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Recorded in last 24h</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Security &amp; Access</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-amber tabular-nums mt-2">
            {securityEvents}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Roles, RBAC, Keys &amp; Policy</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Unique Actors</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-blue tabular-nums mt-2">
            {uniqueActorsCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Identified workspace users</div>
        </article>
      </div>

      {/* AUDIT TRAIL TABLE & FILTERS */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border shadow-lg overflow-hidden">
        {/* 2-ROW FILTER TOOLBAR */}
        <div className="p-4 sm:p-5 border-b border-nexus-border space-y-3.5">
          {/* Row 1: Search, Action Type, Resource, User / Actor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="auditSearchInput"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Search Audit Trail
              </label>
              <input
                id="auditSearchInput"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  resetPage();
                }}
                placeholder="Search ID, actor, action, resource or diff..."
                autoComplete="off"
                className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label
                htmlFor="auditActionFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Action Type
              </label>
              <select
                id="auditActionFilter"
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Action Types</option>
                {ACTION_TYPES.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="auditResourceFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Resource
              </label>
              <select
                id="auditResourceFilter"
                value={resourceFilter}
                onChange={(e) => {
                  setResourceFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Resources</option>
                {RESOURCE_TYPES.map((res) => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="auditActorFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                User / Actor
              </label>
              <select
                id="auditActorFilter"
                value={actorFilter}
                onChange={(e) => {
                  setActorFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Users</option>
                {actorOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Workspace, From Date & Time, To Date & Time, Reset Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="auditWorkspaceFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Workspace
              </label>
              <select
                id="auditWorkspaceFilter"
                value={workspaceFilter}
                onChange={(e) => {
                  setWorkspaceFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Workspaces</option>
                {workspaceOptions.map((ws) => (
                  <option key={ws} value={ws}>
                    {ws}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="auditDateFrom"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                From Date &amp; Time
              </label>
              <input
                id="auditDateFrom"
                type="datetime-local"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  resetPage();
                }}
                className="nexus-datetime w-full h-10 pl-3 pr-9 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs [color-scheme:dark] focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label
                htmlFor="auditDateTo"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                To Date &amp; Time
              </label>
              <input
                id="auditDateTo"
                type="datetime-local"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  resetPage();
                }}
                className="nexus-datetime w-full h-10 pl-3 pr-9 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs [color-scheme:dark] focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <button
                type="button"
                disabled={!hasFilters}
                onClick={handleResetFilters}
                className="w-full h-10 px-4 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            </div>
          </div>
        </div>

        {/* META BAR */}
        <div className="px-4 sm:px-5 py-3 border-b border-nexus-border flex flex-wrap items-center justify-between gap-2 text-xs text-nexus-muted">
          <span className="font-semibold text-nexus-text inline-flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-nexus-accent" />
            {totalFiltered} {totalFiltered === 1 ? 'record' : 'records'}
          </span>
          <span>Tap any row to inspect actor metadata &amp; Before / After diff</span>
        </div>

        {/* SORTABLE TABLE (NO divide-y OR tr transition -> ZERO WHITE LINE FLASH) */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse text-[13px]">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="bg-white/[0.02] border-b border-nexus-border text-[11px] font-semibold uppercase tracking-wider text-nexus-muted"
                >
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        onClick={
                          canSort
                            ? header.column.getToggleSortingHandler()
                            : undefined
                        }
                        className={`px-4 py-3.5 select-none ${
                          canSort ? 'cursor-pointer hover:text-nexus-accent' : ''
                        }`}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {canSort &&
                            (sorted === 'asc' ? (
                              <ArrowUp className="w-3.5 h-3.5 text-nexus-accent" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="w-3.5 h-3.5 text-nexus-accent" />
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-50" />
                            ))}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedEvent(row.original)}
                    tabIndex={0}
                    role="button"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedEvent(row.original);
                      }
                    }}
                    className="border-b border-nexus-border/70 last:border-b-0 hover:bg-white/[0.03] cursor-pointer"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3.5">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-nexus-muted"
                  >
                    {isInvalidRange
                      ? 'Invalid date/time range: "From" is later than "To".'
                      : 'No matching audit records found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-nexus-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-nexus-muted">
          <span>
            {totalFiltered === 0
              ? 'Showing 0–0 of 0 records'
              : `Showing ${startIdx}–${endIdx} of ${totalFiltered} records`}
          </span>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="auditPageSizeSelect">Rows</label>
              <select
                id="auditPageSizeSelect"
                value={pagination.pageSize}
                onChange={(e) => table.setPageSize(Number(e.target.value))}
                className="nexus-select h-9 px-2.5 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text font-semibold hover:border-nexus-accent/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Previous
            </button>

            <span className="tabular-nums px-1">
              Page {currentPage} of {pageCount}
            </span>

            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text font-semibold hover:border-nexus-accent/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* AUDIT DETAIL & BEFORE / AFTER DIFF MODAL */}
      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        eyebrow={selectedEvent ? `AUDIT EVENT · ${selectedEvent.id}` : 'AUDIT EVENT'}
        title={
          selectedEvent
            ? `${selectedEvent.actionType} · ${selectedEvent.resource}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {selectedEvent && (
          <div className="space-y-4 text-xs">
            {/* Badges & Copy Action */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-nexus-accent">
                  {selectedEvent.id}
                </span>
                <Badge variant={getActionBadgeVariant(selectedEvent.actionType)}>
                  {selectedEvent.actionType}
                </Badge>
                <Badge variant="neutral">{selectedEvent.resource}</Badge>
              </div>
              <button
                type="button"
                onClick={handleCopyAuditJson}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-nexus-accent hover:underline"
              >
                {copiedId === selectedEvent.id ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied JSON
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Audit JSON
                  </>
                )}
              </button>
            </div>

            {/* 4 Actor & Event Metadata Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Actor (User &amp; Role)
                </span>
                <strong className="block text-nexus-text mt-1">
                  {selectedEvent.actor?.name} ({selectedEvent.actor?.role})
                </strong>
                <span className="block text-[11px] text-nexus-muted mt-0.5">
                  {selectedEvent.actor?.email} ·{' '}
                  {selectedEvent.actor?.identityMode || 'Simulated (Phase 5)'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Workspace Context
                </span>
                <strong className="block text-nexus-text mt-1">
                  {selectedEvent.workspace?.name}
                </strong>
                <span className="block font-mono text-[10px] text-nexus-accent mt-0.5">
                  {selectedEvent.workspace?.id}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Resource &amp; Target ID
                </span>
                <strong className="block text-nexus-text mt-1">
                  {selectedEvent.resource} · {selectedEvent.resourceId}
                </strong>
              </div>

              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">
                  Standardized Timestamp
                </span>
                <strong className="block font-mono text-[11px] text-nexus-text tabular-nums mt-1">
                  {formatAuditTime(selectedEvent.timestamp)}
                </strong>
                <span className="block font-mono text-[10px] text-nexus-muted mt-0.5">
                  {selectedEvent.timestamp}
                </span>
              </div>
            </div>

            {/* Action Description */}
            <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1">
                Action Description
              </span>
              <p className="text-xs text-nexus-text leading-relaxed">
                {selectedEvent.summary}
              </p>
            </div>

            {/* Complete Change Tracking: Before -> After */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted">
                  Complete Change Tracking (Before → After)
                </span>
                <span className="font-mono text-[10px] text-nexus-accent tabular-nums">
                  {diffRows.length} {diffRows.length === 1 ? 'field' : 'fields'}
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-nexus-border">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-white/[0.02] border-b border-nexus-border text-[10px] font-bold uppercase tracking-wider text-nexus-muted">
                      <th className="px-3.5 py-2.5">Field</th>
                      <th className="px-3.5 py-2.5">Before Value</th>
                      <th className="px-3.5 py-2.5">After Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffRows.length ? (
                      diffRows.map((row) => (
                        <tr
                          key={row.field}
                          className="border-b border-nexus-border/60 last:border-b-0"
                        >
                          <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-nexus-text whitespace-nowrap">
                            {row.field}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-nexus-danger break-all">
                            {row.beforeVal}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-nexus-accent break-all">
                            {row.afterVal}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-3.5 py-4 text-center text-nexus-muted"
                        >
                          No field-level diff recorded for this event.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Raw JSON Snapshots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5">
                  Before Snapshot (JSON)
                </div>
                <pre className="p-3 rounded-xl bg-nexus-bg border border-nexus-border text-[11px] text-nexus-muted overflow-x-auto font-mono">
                  {selectedEvent.before === null
                    ? 'null (New Record)'
                    : JSON.stringify(selectedEvent.before, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5">
                  After Snapshot (JSON)
                </div>
                <pre className="p-3 rounded-xl bg-nexus-bg border border-nexus-border text-[11px] text-nexus-accent overflow-x-auto font-mono">
                  {selectedEvent.after === null
                    ? 'null (Removed)'
                    : JSON.stringify(selectedEvent.after, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
