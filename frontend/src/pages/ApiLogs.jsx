import { getActiveIdentity, hydrateIdentityData } from '../lib/accountIdentity';
import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
} from '@tanstack/react-table';
import {
  Terminal,
  RefreshCw,
  RotateCcw,
  Copy,
  Check,
  PlusCircle,
  Download,
  FileText,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

const API_ENDPOINTS = [
  '/v1/inference/chat',
  '/v1/pipelines/ingest',
  '/v1/analytics/query',
  '/v1/models/status',
  '/v1/auth/token',
  '/v1/vectors/search',
];

const API_METHODS = ['POST', 'GET', 'POST', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const API_CLIENTS = ['sdk-node-2.4', 'web-console', 'edge-worker-eu', 'python-client', 'cron-sync'];
const API_CODES = [200, 200, 200, 201, 401, 403, 200, 400, 429, 404, 200, 500, 503];
const INITIAL_LATENCIES = [
  142, 78, 119, 64, 48, 86, 105, 72, 62, 91,
  134, 246, 284, 112, 95, 168, 83, 59, 198, 127,
];

function buildInitialApiLogs(...args) { return hydrateIdentityData(_raw_buildInitialApiLogs(...args)); }
function _raw_buildInitialApiLogs() {
  const now = Date.now();
  return Array.from({ length: 20 }, (_, i) => ({
    id: `REQ-${1040 + i}`,
    timeMs: now - (i * 4 + 1) * 60000,
    method: API_METHODS[i % API_METHODS.length],
    endpoint: API_ENDPOINTS[i % API_ENDPOINTS.length],
    status: API_CODES[i % API_CODES.length],
    latency: INITIAL_LATENCIES[i],
    client: API_CLIENTS[i % API_CLIENTS.length],
  }));
}

function formatTableTime(ms) {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function matchesApiStatus(code, filterVal) {
  if (filterVal === 'all') return true;
  if (filterVal === '2xx') return code >= 200 && code < 300;
  if (filterVal === '4xx') return code >= 400 && code < 500;
  if (filterVal === '5xx') return code >= 500 && code < 600;
  const exact = Number(filterVal);
  return !Number.isNaN(exact) && code === exact;
}

function getMethodVariant(...args) { return hydrateIdentityData(_raw_getMethodVariant(...args)); }
function _raw_getMethodVariant(method) {
  if (method === 'GET') return 'info';
  if (method === 'POST') return 'success';
  if (method === 'DELETE') return 'danger';
  return 'purple';
}

function getStatusVariant(...args) { return hydrateIdentityData(_raw_getStatusVariant(...args)); }
function _raw_getStatusVariant(code) {
  if (code < 300) return 'success';
  if (code < 500) return 'warning';
  return 'danger';
}

function splitDuration(total, weights) {
  const safeTotal = Math.max(0, Math.round(Number(total) || 0));
  if (safeTotal === 0 || !weights.length) return weights.map(() => 0);

  const weightSum = weights.reduce((sum, w) => sum + w, 0) || 1;
  const raw = weights.map((w) => (safeTotal * w) / weightSum);
  const parts = raw.map((v) => Math.floor(v));
  const remainder = safeTotal - parts.reduce((sum, v) => sum + v, 0);

  const order = raw
    .map((v, i) => ({ i, frac: v - parts[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < remainder; k++) {
    parts[order[k % order.length].i] += 1;
  }
  return parts;
}

function buildRequestLifecycle(...args) { return hydrateIdentityData(_raw_buildRequestLifecycle(...args)); }
function _raw_buildRequestLifecycle(log) {
  const total = Math.max(0, Math.round(Number(log.latency) || 0));
  const s = log.status;

  if (s === 401 || s === 403) {
    const [edge, auth, resp] = splitDuration(total, [0.25, 0.55, 0.20]);
    return [
      { step: 'Edge Gateway & TLS', state: 'Completed', ms: edge, detail: 'HTTPS handshake verified at eu-west-1 edge' },
      {
        step: 'Auth & RBAC Check',
        state: 'Failed',
        ms: auth,
        detail: s === 401
          ? 'HTTP 401 · Missing or expired bearer token'
          : 'HTTP 403 · Insufficient workspace role permissions',
      },
      { step: 'Rate Limit & Validation', state: 'Skipped', ms: 0, detail: 'Bypassed after authentication failure' },
      { step: 'Upstream Processing', state: 'Skipped', ms: 0, detail: 'Request blocked before reaching upstream service' },
      { step: 'Response Dispatched', state: 'Completed', ms: resp, detail: `Error response HTTP ${s} returned to ${log.client}` },
    ];
  }

  if (s === 400 || s === 429) {
    const [edge, auth, val, resp] = splitDuration(total, [0.18, 0.24, 0.43, 0.15]);
    return [
      { step: 'Edge Gateway & TLS', state: 'Completed', ms: edge, detail: 'HTTPS handshake verified at eu-west-1 edge' },
      { step: 'Auth & RBAC Check', state: 'Completed', ms: auth, detail: 'API token and workspace scope verified' },
      {
        step: 'Rate Limit & Validation',
        state: 'Failed',
        ms: val,
        detail: s === 400
          ? 'HTTP 400 · Request schema validation failed'
          : 'HTTP 429 · Workspace rate limit quota exceeded',
      },
      { step: 'Upstream Processing', state: 'Skipped', ms: 0, detail: 'Aborted prior to upstream invocation' },
      { step: 'Response Dispatched', state: 'Completed', ms: resp, detail: `Error response HTTP ${s} returned to ${log.client}` },
    ];
  }

  const [edge, auth, val, upstream, resp] = splitDuration(total, [0.12, 0.15, 0.13, 0.50, 0.10]);
  const upstreamFailed = s >= 300;
  const upstreamDetail = s === 404
    ? `HTTP 404 · Resource not found on ${log.endpoint}`
    : s === 503
    ? 'HTTP 503 · Service unavailable — upstream compute pool overloaded or undergoing failover'
    : s >= 500
    ? `HTTP ${s} · Upstream worker exception during execution`
    : `Executed ${log.method} ${log.endpoint} successfully`;

  return [
    { step: 'Edge Gateway & TLS', state: 'Completed', ms: edge, detail: 'HTTPS handshake verified at eu-west-1 edge' },
    { step: 'Auth & RBAC Check', state: 'Completed', ms: auth, detail: 'API token and workspace scope verified' },
    { step: 'Rate Limit & Validation', state: 'Completed', ms: val, detail: 'Quota check and input schema passed' },
    { step: 'Upstream Processing', state: upstreamFailed ? 'Failed' : 'Completed', ms: upstream, detail: upstreamDetail },
    { step: 'Response Dispatched', state: 'Completed', ms: resp, detail: `HTTP ${s} payload serialized and sent to ${log.client}` },
  ];
}

function getApiDiagnostics(...args) { return hydrateIdentityData(_raw_getApiDiagnostics(...args)); }
function _raw_getApiDiagnostics(log, workspaceName) {
  const s = Number(log.status) || 500;
  const numId = parseInt(String(log.id).replace(/\D/g, ''), 10) || 1040;
  const traceId = `trc_nxc_${(numId * 7919).toString(16).padStart(8, '0')}`;
  const edgeNode = `edge-fra-0${(numId % 4) + 1}`;
  const rateRemaining = s === 429 ? 0 : Math.max(12, 995 - (numId % 19) * 14);
  const wsName = workspaceName || getActiveIdentity().workspaceName;

  const statusMap = {
    200: { text: 'OK', severity: 'Healthy', errorCode: null, retryable: false, cause: 'Request authenticated, validated, and processed normally by upstream service.', action: 'No action required.' },
    201: { text: 'Created', severity: 'Healthy', errorCode: null, retryable: false, cause: 'New resource or batch record created successfully.', action: 'No action required.' },
    400: { text: 'Bad Request', severity: 'Client Error', errorCode: 'VALIDATION_ERROR', retryable: false, cause: 'Payload schema or query parameters failed gateway validation.', action: 'Verify required JSON fields and parameter types before resending.' },
    401: { text: 'Unauthorized', severity: 'Auth Error', errorCode: 'AUTH_TOKEN_EXPIRED', retryable: false, cause: 'Missing, malformed, or expired Bearer API token.', action: 'Refresh workspace credentials or rotate API key in Settings.' },
    403: { text: 'Forbidden', severity: 'Access Error', errorCode: 'RBAC_PERMISSION_DENIED', retryable: false, cause: 'Authenticated client lacks required role scope for this endpoint.', action: 'Grant endpoint scope or update member role in Teams & Access.' },
    404: { text: 'Not Found', severity: 'Client Error', errorCode: 'RESOURCE_NOT_FOUND', retryable: false, cause: `Requested resource on ${log.endpoint} does not exist in active workspace.`, action: 'Check resource identifier and API version path.' },
    429: { text: 'Too Many Requests', severity: 'Rate Limit', errorCode: 'RATE_LIMIT_EXCEEDED', retryable: true, cause: 'Client exceeded workspace burst quota (1,000 req/min).', action: 'Implement exponential backoff and honor Retry-After header (30s).' },
    500: { text: 'Internal Server Error', severity: 'Server Error', errorCode: 'UPSTREAM_WORKER_ERROR', retryable: true, cause: 'Unhandled exception in upstream compute worker during execution.', action: 'Retry with idempotency key and inspect regional cluster health.' },
    503: { text: 'Service Unavailable', severity: 'Service Outage', errorCode: 'UPSTREAM_UNAVAILABLE', retryable: true, cause: 'Upstream service or regional compute pool is temporarily overloaded or undergoing failover.', action: 'Retry with exponential backoff after Retry-After window and check Infrastructure status.' },
  };

  const info = statusMap[s] || {
    text: s < 300 ? 'OK' : s < 500 ? 'Client Error' : 'Server Error',
    severity: s < 300 ? 'Healthy' : s < 500 ? 'Client Error' : 'Server Error',
    errorCode: s < 300 ? null : `HTTP_${s}_ERROR`,
    retryable: s >= 500 || s === 429,
    cause: s < 300 ? 'Request completed normally.' : `Request failed with HTTP ${s}.`,
    action: s < 300 ? 'No action required.' : 'Inspect headers and upstream logs.',
  };

  const authHeader =
    s === 401
      ? 'Bearer [expired_token]'
      : s === 403
      ? 'Bearer nxc_ro_••••••••4a19'
      : 'Bearer nxc_live_••••••••7c21';

  const reqHeaders = {
    host: 'api.nexuscore.northstarlabs.io',
    'x-request-id': log.id,
    'x-trace-id': traceId,
    'x-client-id': log.client,
    authorization: authHeader,
    accept: 'application/json',
  };
  if (s === 403) {
    reqHeaders['x-auth-role'] = 'Analyst';
    reqHeaders['x-token-scope'] = 'read:only';
  }
  if (log.method !== 'GET') {
    reqHeaders['content-type'] = 'application/json';
  }

  const resHeaders = {
    'x-request-id': log.id,
    'x-trace-id': traceId,
    'content-type': 'application/json',
    'x-nexus-region': 'eu-west-1',
    'x-edge-node': edgeNode,
    'x-ratelimit-limit': '1000',
    'x-ratelimit-remaining': String(rateRemaining),
    'cache-control': 'no-store',
  };
  if (s === 401) resHeaders['www-authenticate'] = 'Bearer realm="nexus-core", error="invalid_token"';
  if (s === 429) resHeaders['retry-after'] = '30';
  if (s === 503) resHeaders['retry-after'] = '15';

  const payload =
    s < 300
      ? {
          request_id: log.id,
          trace_id: traceId,
          workspace: wsName,
          endpoint: log.endpoint,
          status: 'ok',
          latency_ms: log.latency,
          message: info.cause,
        }
      : {
          request_id: log.id,
          trace_id: traceId,
          workspace: wsName,
          endpoint: log.endpoint,
          status: 'error',
          error_code: info.errorCode,
          retryable: info.retryable,
          latency_ms: log.latency,
          message: info.cause,
          recommended_action: info.action,
        };

  return {
    statusText: info.text,
    severity: info.severity,
    errorCode: info.errorCode,
    retryable: info.retryable,
    cause: info.cause,
    action: info.action,
    traceId,
    region: 'eu-west-1',
    edgeNode,
    protocol: 'HTTP/2 · TLS 1.3',
    rateRemaining,
    reqHeaders,
    resHeaders,
    payload,
  };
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

export default function ApiLogs() {
  const { showToast, workspaceName } = useNexus();

  const [logs, setLogs] = useState(() => buildInitialApiLogs());
  const [search, setSearch] = useState('');
  const [endpointFilter, setEndpointFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [timeRange, setTimeRange] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 5 });

  const [selectedLog, setSelectedLog] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const resetPage = () => setPagination((prev) => ({ ...prev, pageIndex: 0 }));

  const totalRecorded = logs.length;
  const okCount = logs.filter((l) => l.status < 300).length;
  const failCount = totalRecorded - okCount;
  const avgLatency = totalRecorded
    ? Math.round(logs.reduce((s, l) => s + l.latency, 0) / totalRecorded)
    : 0;

  const { filteredLogs, isInvalidRange } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const rangeMsMap = {
      '15m': 15 * 60000,
      '30m': 30 * 60000,
      '1h': 60 * 60000,
      '24h': 24 * 60 * 60000,
    };
    const cutoffMs = rangeMsMap[timeRange] ? nowMs - rangeMsMap[timeRange] : null;
    const parsedFrom = dateFrom ? new Date(dateFrom).getTime() : NaN;
    const parsedTo = dateTo ? new Date(dateTo).getTime() : NaN;
    const fromMs = Number.isNaN(parsedFrom) ? null : parsedFrom;
    const toMs = Number.isNaN(parsedTo)
      ? null
      : dateTo.length === 16
      ? parsedTo + 59999
      : parsedTo;

    const invalid = fromMs !== null && toMs !== null && fromMs > toMs;

    const list = logs.filter((l) => {
      const matchQ =
        !q ||
        `${l.id} ${l.endpoint} ${l.client} ${l.method} ${l.status}`
          .toLowerCase()
          .includes(q);
      const matchE = endpointFilter === 'all' || l.endpoint === endpointFilter;
      const matchM = methodFilter === 'all' || l.method === methodFilter;
      const matchS = matchesApiStatus(l.status, statusFilter);
      const matchRange = cutoffMs === null || l.timeMs >= cutoffMs;
      const matchFrom = fromMs === null || l.timeMs >= fromMs;
      const matchTo = toMs === null || l.timeMs <= toMs;
      return matchQ && matchE && matchM && matchS && matchRange && matchFrom && matchTo;
    });

    return { filteredLogs: list, isInvalidRange: invalid };
  }, [logs, search, endpointFilter, methodFilter, statusFilter, timeRange, dateFrom, dateTo]);

  const columns = useMemo(
    () => [
      {
        accessorKey: 'id',
        header: 'Request ID',
        cell: (info) => (
          <span className="font-mono text-xs text-nexus-accent whitespace-nowrap">
            {info.getValue()}
          </span>
        ),
      },
      {
        accessorKey: 'timeMs',
        header: 'Timestamp',
        cell: (info) => (
          <span className="text-xs text-nexus-muted tabular-nums whitespace-nowrap">
            {formatTableTime(info.getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'method',
        header: 'Method',
        cell: (info) => (
          <Badge variant={getMethodVariant(info.getValue())}>{info.getValue()}</Badge>
        ),
      },
      {
        accessorKey: 'endpoint',
        header: 'Endpoint',
        cell: (info) => (
          <span className="font-mono text-xs text-nexus-text whitespace-nowrap">
            {info.getValue()}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'HTTP Status',
        cell: (info) => (
          <Badge variant={getStatusVariant(info.getValue())} dot>
            {info.getValue()}
          </Badge>
        ),
      },
      {
        accessorKey: 'latency',
        header: 'Latency',
        cell: (info) => (
          <span className="font-mono text-xs text-nexus-text tabular-nums whitespace-nowrap">
            {info.getValue()} ms
          </span>
        ),
      },
      {
        accessorKey: 'client',
        header: 'Client',
        cell: (info) => (
          <span className="text-xs text-nexus-muted whitespace-nowrap">
            {info.getValue()}
          </span>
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
      endpointFilter !== 'all' ||
      methodFilter !== 'all' ||
      statusFilter !== 'all' ||
      timeRange !== 'all' ||
      dateFrom ||
      dateTo
  );

  const handleResetFilters = () => {
    setSearch('');
    setEndpointFilter('all');
    setMethodFilter('all');
    setStatusFilter('all');
    setTimeRange('all');
    setDateFrom('');
    setDateTo('');
    resetPage();
    showToast('API log filters reset');
  };

  const handleEmitSampleRequest = () => {
    const method = API_METHODS[Math.floor(Math.random() * API_METHODS.length)];
    const endpoint = API_ENDPOINTS[Math.floor(Math.random() * API_ENDPOINTS.length)];
    const client = API_CLIENTS[Math.floor(Math.random() * API_CLIENTS.length)];
    const status = API_CODES[Math.floor(Math.random() * API_CODES.length)];
    const latency = Math.floor(48 + Math.random() * 237);
    const nextNum = 1040 + logs.length;

    const fresh = {
      id: `REQ-${nextNum}`,
      timeMs: Date.now(),
      method,
      endpoint,
      status,
      latency,
      client,
    };
    setLogs((prev) => [fresh, ...prev]);
    resetPage();
    showToast(`Captured ${fresh.id} (${fresh.method} ${fresh.endpoint} · ${fresh.status})`);
  };

  const handleExportCSV = () => {
    if (!sortedRows.length) {
      showToast('No matching logs to export', 'error');
      return;
    }
    const headers = [
      'Request ID',
      'Timestamp',
      'Method',
      'Endpoint',
      'HTTP Status',
      'Latency (ms)',
      'Client',
    ];
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = sortedRows.map((row) => {
      const l = row.original;
      return [
        l.id,
        new Date(l.timeMs).toISOString(),
        l.method,
        l.endpoint,
        l.status,
        l.latency,
        l.client,
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.map(esc).join(','), ...rows].join('\r\n');
    downloadFile(
      csv,
      'text/csv;charset=utf-8;',
      `nexus-api-logs-${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(`Exported ${sortedRows.length} logs as CSV`);
  };

  const handleExportJSON = () => {
    if (!sortedRows.length) {
      showToast('No matching logs to export', 'error');
      return;
    }
    const payload = sortedRows.map((row) => {
      const l = row.original;
      return {
        request_id: l.id,
        timestamp: new Date(l.timeMs).toISOString(),
        method: l.method,
        endpoint: l.endpoint,
        http_status: l.status,
        latency_ms: l.latency,
        client: l.client,
      };
    });
    downloadFile(
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8;',
      `nexus-api-logs-${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast(`Exported ${sortedRows.length} logs as JSON`);
  };

  const modalDiag = useMemo(
    () => (selectedLog ? getApiDiagnostics(selectedLog, workspaceName) : null),
    [selectedLog, workspaceName]
  );

  const modalLifecycle = useMemo(
    () => (selectedLog ? buildRequestLifecycle(selectedLog) : []),
    [selectedLog]
  );

  const modalLifecycleTotal = modalLifecycle.reduce((sum, st) => sum + st.ms, 0);

  const handleCopyFullJson = () => {
    if (!selectedLog || !modalDiag) return;
    const text = JSON.stringify(
      {
        request_id: selectedLog.id,
        method: selectedLog.method,
        endpoint: selectedLog.endpoint,
        status: `${selectedLog.status} ${modalDiag.statusText}`,
        latency_ms: selectedLog.latency,
        client: selectedLog.client,
        timestamp: new Date(selectedLog.timeMs).toISOString(),
        lifecycle: modalLifecycle,
        request_headers: modalDiag.reqHeaders,
        response_headers: modalDiag.resHeaders,
        payload: modalDiag.payload,
      },
      null,
      2
    );
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(selectedLog.id);
    showToast(`Copied full diagnostics JSON for ${selectedLog.id}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              DEVELOPER OPERATIONS
            </span>
            <Badge variant="neutral">Simulated Stream</Badge>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            API &amp; Event Logs
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-xl">
            Monitor API traffic, inspect request outcomes and investigate response diagnostics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleEmitSampleRequest}
            className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Emit Sample Request
          </button>
          <button
            type="button"
            onClick={() => {
              setLogs(buildInitialApiLogs());
              resetPage();
              showToast('API log stream synchronized (20 sample logs)');
            }}
            className="h-10 px-3.5 rounded-xl bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync
          </button>
        </div>
      </div>

      {/* 4 API KPIS (CONSISTENT SINGLE-COLUMN MOBILE STACK) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Total Requests</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {totalRecorded}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">All recorded requests</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Successful Requests</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {okCount}
          </div>
          <div className="text-[11px] text-nexus-accent mt-2">
            {totalRecorded ? ((okCount / totalRecorded) * 100).toFixed(1) : '0.0'}% HTTP 2xx responses
          </div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Failed Requests</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-danger tabular-nums mt-2">
            {failCount}
          </div>
          <div className="text-[11px] text-nexus-danger mt-2">HTTP 4xx &amp; 5xx responses</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Average Response Time</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-blue tabular-nums mt-2">
            {avgLatency} ms
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Across recorded requests</div>
        </article>
      </div>

      {/* API LOGS TABLE CARD */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border shadow-lg overflow-hidden">
        {/* 2-ROW FILTER TOOLBAR */}
        <div className="p-4 sm:p-5 border-b border-nexus-border space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="apiLogSearch"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Search Logs
              </label>
              <input
                id="apiLogSearch"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  resetPage();
                }}
                placeholder="Search Request ID, endpoint or client..."
                autoComplete="off"
                className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label
                htmlFor="apiEndpointFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Endpoint
              </label>
              <select
                id="apiEndpointFilter"
                value={endpointFilter}
                onChange={(e) => {
                  setEndpointFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Endpoints</option>
                {API_ENDPOINTS.map((ep) => (
                  <option key={ep} value={ep}>
                    {ep}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="apiMethodFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                HTTP Method
              </label>
              <select
                id="apiMethodFilter"
                value={methodFilter}
                onChange={(e) => {
                  setMethodFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Methods</option>
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="apiStatusFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                HTTP Status
              </label>
              <select
                id="apiStatusFilter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All HTTP Statuses</option>
                <optgroup label="Status Groups">
                  <option value="2xx">2xx Success</option>
                  <option value="4xx">4xx Client Error</option>
                  <option value="5xx">5xx Server Error</option>
                </optgroup>
                <optgroup label="Exact Status Codes">
                  <option value="200">200 OK</option>
                  <option value="201">201 Created</option>
                  <option value="400">400 Bad Request</option>
                  <option value="401">401 Unauthorized</option>
                  <option value="403">403 Forbidden</option>
                  <option value="404">404 Not Found</option>
                  <option value="429">429 Too Many Requests</option>
                  <option value="500">500 Internal Server Error</option>
                  <option value="503">503 Service Unavailable</option>
                </optgroup>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="apiTimeRangeFilter"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                Quick Time Window
              </label>
              <select
                id="apiTimeRangeFilter"
                value={timeRange}
                onChange={(e) => {
                  const val = e.target.value;
                  setTimeRange(val);
                  if (val !== 'all') {
                    setDateFrom('');
                    setDateTo('');
                  }
                  resetPage();
                }}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value="all">All Time</option>
                <option value="15m">Last 15 Minutes</option>
                <option value="30m">Last 30 Minutes</option>
                <option value="1h">Last 1 Hour</option>
                <option value="24h">Last 24 Hours</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="apiDateFrom"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                From Date &amp; Time
              </label>
              <input
                id="apiDateFrom"
                type="datetime-local"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  if (e.target.value) setTimeRange('all');
                  resetPage();
                }}
                className="nexus-datetime w-full h-10 pl-3 pr-9 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs [color-scheme:dark] focus:outline-none focus:border-nexus-accent"
              />
            </div>

            <div>
              <label
                htmlFor="apiDateTo"
                className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
              >
                To Date &amp; Time
              </label>
              <input
                id="apiDateTo"
                type="datetime-local"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  if (e.target.value) setTimeRange('all');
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

        {/* META & EXPORT BAR */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-nexus-border flex flex-wrap items-center justify-between gap-3 text-xs text-nexus-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-nexus-text inline-flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-nexus-accent" />
              {totalFiltered} {totalFiltered === 1 ? 'log' : 'logs'}
            </span>
            <span>Tap any row for lifecycle &amp; diagnostics</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 px-3.5 rounded-lg bg-nexus-accent/10 hover:bg-nexus-accent/20 border border-nexus-accent/35 text-nexus-accent font-semibold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="h-9 px-3.5 rounded-lg bg-nexus-blue/10 hover:bg-nexus-blue/20 border border-nexus-blue/35 text-nexus-blue font-semibold text-xs inline-flex items-center gap-1.5 transition"
            >
              <FileText className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {/* TANSTACK SORTABLE TABLE (CONSISTENT WITH DATA EXPLORER · ZERO WHITE LINE FLASH) */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse text-[13px]">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="bg-white/[0.02] border-b border-nexus-border text-[11px] font-semibold uppercase tracking-wider text-nexus-muted"
                >
                  {headerGroup.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        onClick={header.column.getToggleSortingHandler()}
                        className="px-4 py-3.5 cursor-pointer hover:text-nexus-accent select-none"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {sorted === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-nexus-accent" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="w-3.5 h-3.5 text-nexus-accent" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-50" />
                          )}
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
                    onClick={() => setSelectedLog(row.original)}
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
                    colSpan={7}
                    className="px-4 py-8 text-center text-nexus-muted"
                  >
                    {isInvalidRange
                      ? 'Invalid date/time range: "From" is later than "To".'
                      : 'No matching API logs found.'}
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
              ? 'Showing 0–0 of 0 logs'
              : `Showing ${startIdx}–${endIdx} of ${totalFiltered} logs`}
          </span>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="apiPageSizeSelect">Rows</label>
              <select
                id="apiPageSizeSelect"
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

      {/* FULL REQUEST DIAGNOSTICS & LIFECYCLE MODAL */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        eyebrow="REQUEST DIAGNOSTICS"
        title={selectedLog ? `${selectedLog.method} ${selectedLog.endpoint}` : ''}
        maxWidth="max-w-xl"
      >
        {selectedLog && modalDiag && (
          <div className="space-y-4 text-xs">
            {/* Top 3 Summary Cards (Mobile-Friendly Stack) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[10px] text-nexus-muted uppercase block">Status</span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedLog.status)} dot>
                    {selectedLog.status} {modalDiag.statusText}
                  </Badge>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[10px] text-nexus-muted uppercase block">Latency</span>
                <strong className="block font-mono text-sm text-nexus-text tabular-nums mt-1">
                  {selectedLog.latency} ms
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[10px] text-nexus-muted uppercase block">Client</span>
                <strong className="block text-sm text-nexus-text truncate mt-1">
                  {selectedLog.client}
                </strong>
              </div>
            </div>

            {/* 5-Stage Request Lifecycle Waterfall */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted">
                  Request Lifecycle
                </span>
                <span className="text-[10px] font-mono text-nexus-muted tabular-nums">
                  {modalLifecycleTotal} ms total
                </span>
              </div>
              <ol className="space-y-2">
                {modalLifecycle.map((st, idx) => {
                  const stVariant =
                    st.state === 'Completed'
                      ? 'success'
                      : st.state === 'Failed'
                      ? 'danger'
                      : 'neutral';
                  const barCls =
                    st.state === 'Failed'
                      ? 'bg-nexus-danger'
                      : st.state === 'Skipped'
                      ? 'bg-slate-600'
                      : 'bg-nexus-accent';
                  const pct =
                    modalLifecycleTotal > 0 && st.ms > 0
                      ? Math.max(4, Math.min(100, Math.round((st.ms / modalLifecycleTotal) * 100)))
                      : 0;
                  return (
                    <li
                      key={st.step}
                      className="p-3 rounded-xl bg-nexus-raised border border-nexus-border"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-nexus-bg border border-nexus-border text-[10px] font-mono text-nexus-muted flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <strong className="text-nexus-text text-xs truncate">
                            {st.step}
                          </strong>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[11px] text-nexus-muted tabular-nums">
                            {st.ms} ms
                          </span>
                          <Badge variant={stVariant}>{st.state}</Badge>
                        </div>
                      </div>
                      <p className="text-[11px] text-nexus-muted mt-1.5">{st.detail}</p>
                      <div className="h-1 mt-2 rounded-full bg-nexus-bg overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barCls}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Diagnostic Analysis */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-2">
                Diagnostic Analysis
              </div>
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={getStatusVariant(selectedLog.status)}>
                      {modalDiag.severity}
                    </Badge>
                    <span className="font-mono text-[10px] text-nexus-muted">
                      {modalDiag.errorCode || 'NO_ERROR'}
                    </span>
                  </div>
                  <p className="text-xs text-nexus-text leading-relaxed">
                    <strong className="text-nexus-muted font-semibold">Root Cause:</strong>{' '}
                    {modalDiag.cause}
                  </p>
                  <p className="text-[11px] text-nexus-muted leading-relaxed">
                    <strong className="text-nexus-text font-semibold">Action:</strong>{' '}
                    {modalDiag.action}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                    <span className="block text-[10px] text-nexus-muted uppercase">
                      Request / Trace ID
                    </span>
                    <strong className="block font-mono text-[11px] text-nexus-accent mt-1 truncate">
                      {selectedLog.id} · {modalDiag.traceId}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                    <span className="block text-[10px] text-nexus-muted uppercase">
                      Region &amp; Edge Node
                    </span>
                    <strong className="block font-mono text-[11px] text-nexus-text mt-1 truncate">
                      {modalDiag.region} · {modalDiag.edgeNode}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                    <span className="block text-[10px] text-nexus-muted uppercase">
                      Protocol &amp; Retry
                    </span>
                    <strong className="block text-[11px] text-nexus-text mt-1">
                      {modalDiag.protocol} ·{' '}
                      {modalDiag.retryable ? 'Retryable' : 'Non-retryable'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                    <span className="block text-[10px] text-nexus-muted uppercase">
                      Recorded At
                    </span>
                    <strong className="block text-[11px] text-nexus-text tabular-nums mt-1">
                      {new Date(selectedLog.timeMs).toLocaleString()}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Request Headers */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5">
                Request Headers
              </div>
              <pre className="p-3.5 rounded-xl bg-nexus-bg border border-nexus-border text-[11px] text-slate-300 overflow-x-auto font-mono">
                {JSON.stringify(modalDiag.reqHeaders, null, 2)}
              </pre>
            </div>

            {/* Response Headers */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5">
                Response Headers
              </div>
              <pre className="p-3.5 rounded-xl bg-nexus-bg border border-nexus-border text-[11px] text-slate-300 overflow-x-auto font-mono">
                {JSON.stringify(modalDiag.resHeaders, null, 2)}
              </pre>
            </div>

            {/* Simulated JSON Payload */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-nexus-muted">
                  Simulated JSON Payload
                </span>
                <button
                  type="button"
                  onClick={handleCopyFullJson}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-nexus-accent hover:underline"
                >
                  {copiedId === selectedLog.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied Full JSON
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy Full JSON
                    </>
                  )}
                </button>
              </div>
              <pre
                className={`p-3.5 rounded-xl bg-nexus-bg border border-nexus-border text-[11px] overflow-x-auto font-mono ${
                  selectedLog.status < 300
                    ? 'text-nexus-accent'
                    : selectedLog.status < 500
                    ? 'text-nexus-amber'
                    : 'text-nexus-danger'
                }`}
              >
                {JSON.stringify(modalDiag.payload, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
