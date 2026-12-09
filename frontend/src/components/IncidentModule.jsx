import { useState, useEffect, useMemo } from 'react';
import { Plus, RotateCcw, Pencil, Send, AlertTriangle } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from './ui/Badge';
import Modal from './ui/Modal';

const STORAGE_KEY = 'nexusCoreInfraIncidents_v1';
const WORKFLOW_STEPS = ['Open', 'Investigating', 'Identified', 'Resolved'];
const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

function getAllowedNextStatus(currentStatus) {
  const idx = WORKFLOW_STEPS.indexOf(currentStatus);
  if (idx === -1) return 'Open';
  return idx < WORKFLOW_STEPS.length - 1 ? WORKFLOW_STEPS[idx + 1] : 'Open';
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
}

function createDefaultIncidents() {
  const now = Date.now();
  return [
    {
      id: 'INC-1004',
      title: 'Elevated query latency on Analytics Engine APAC',
      description:
        'Read replica saturation in Singapore zone caused p95 query latency to exceed 180 ms and 1 node to drop offline. Traffic rerouting and auto-scaling are underway.',
      severity: 'Critical',
      status: 'Investigating',
      serviceId: 'SVC-ANL-03',
      createdAt: new Date(now - 24 * 60000).toISOString(),
      updatedAt: new Date(now - 8 * 60000).toISOString(),
      resolvedAt: null,
      timeline: [
        {
          type: 'created',
          label: 'Incident Created',
          detail: 'Automated health alert triggered (184 ms latency, 11/12 active nodes).',
          at: new Date(now - 24 * 60000).toISOString(),
        },
        {
          type: 'status',
          label: 'Open → Investigating',
          detail: 'On-call SRE acknowledged alert and began Singapore read-replica diagnostics.',
          at: new Date(now - 18 * 60000).toISOString(),
        },
        {
          type: 'note',
          label: 'Investigation Update',
          detail: 'Auto-scaling initiated for two additional read replicas; partial traffic shifted to backup pool.',
          at: new Date(now - 8 * 60000).toISOString(),
        },
      ],
    },
    {
      id: 'INC-1003',
      title: 'Intermittent spike in ingestion queue lag (US-West)',
      description:
        'Batch ingestion workers experienced brief backlog growth during peak telemetry flush window. Root cause traced to worker memory ceiling.',
      severity: 'High',
      status: 'Identified',
      serviceId: 'SVC-PIP-05',
      createdAt: new Date(now - 95 * 60000).toISOString(),
      updatedAt: new Date(now - 32 * 60000).toISOString(),
      resolvedAt: null,
      timeline: [
        {
          type: 'created',
          label: 'Incident Created',
          detail: 'Queue lag threshold crossed 45s on US-West ingestion pipeline.',
          at: new Date(now - 95 * 60000).toISOString(),
        },
        {
          type: 'status',
          label: 'Open → Investigating',
          detail: 'Telemetry team inspected partition throughput and consumer memory metrics.',
          at: new Date(now - 70 * 60000).toISOString(),
        },
        {
          type: 'status',
          label: 'Investigating → Identified',
          detail: 'Root cause identified: memory limit throttling batch worker concurrency; patch queued.',
          at: new Date(now - 32 * 60000).toISOString(),
        },
      ],
    },
    {
      id: 'INC-1002',
      title: 'Transient gateway rate-limit counter drift',
      description:
        'Short-lived Redis sync delay caused minor rate-limit header drift on secondary US-East gateway pods without dropping valid traffic.',
      severity: 'Medium',
      status: 'Open',
      serviceId: 'SVC-GW-02',
      createdAt: new Date(now - 140 * 60000).toISOString(),
      updatedAt: new Date(now - 140 * 60000).toISOString(),
      resolvedAt: null,
      timeline: [
        {
          type: 'created',
          label: 'Incident Created',
          detail: 'Detected minor quota counter sync delay across US-East edge pods.',
          at: new Date(now - 140 * 60000).toISOString(),
        },
      ],
    },
    {
      id: 'INC-1001',
      title: 'Scheduled TLS certificate rotation verification',
      description:
        'Zero-downtime TLS certificate rotation across 12 global edge PoPs completed with brief synthetic probe jitter during reload.',
      severity: 'Low',
      status: 'Resolved',
      serviceId: 'SVC-EDG-06',
      createdAt: new Date(now - 22 * 3600000).toISOString(),
      updatedAt: new Date(now - 20 * 3600000).toISOString(),
      resolvedAt: new Date(now - 20 * 3600000).toISOString(),
      timeline: [
        {
          type: 'created',
          label: 'Incident Created',
          detail: 'Logged synthetic handshake jitter during TLS rotation rollout.',
          at: new Date(now - 22 * 3600000).toISOString(),
        },
        {
          type: 'status',
          label: 'Open → Investigating',
          detail: 'Verified handshake metrics across EU, US, and APAC edge nodes.',
          at: new Date(now - 21.5 * 3600000).toISOString(),
        },
        {
          type: 'status',
          label: 'Investigating → Identified',
          detail: 'Confirmed expected 2-second certificate cache refresh behavior.',
          at: new Date(now - 21 * 3600000).toISOString(),
        },
        {
          type: 'status',
          label: 'Identified → Resolved',
          detail: 'Zero-downtime rotation verified healthy across all 36 global edge nodes.',
          at: new Date(now - 20 * 3600000).toISOString(),
        },
      ],
    },
  ];
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { seq: 1005, incidents: createDefaultIncidents() };
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.incidents)) {
      return { seq: 1005, incidents: createDefaultIncidents() };
    }
    const clean = parsed.incidents
      .filter((item) => item && item.id && item.title)
      .map((item) => ({
        id: String(item.id),
        title: String(item.title),
        description: String(item.description || ''),
        severity: SEVERITIES.includes(item.severity) ? item.severity : 'Medium',
        status: WORKFLOW_STEPS.includes(item.status) ? item.status : 'Open',
        serviceId: String(item.serviceId || 'SVC-INF-01'),
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: item.updatedAt || new Date().toISOString(),
        resolvedAt: item.status === 'Resolved' ? item.resolvedAt || new Date().toISOString() : null,
        timeline: Array.isArray(item.timeline) ? item.timeline : [],
      }));
    const maxNum = clean.reduce((mx, item) => {
      const m = String(item.id).match(/(\d+)$/);
      return m ? Math.max(mx, Number(m[1])) : mx;
    }, 1000);
    return {
      seq: Math.max(Number(parsed.seq) || 1005, maxNum + 1),
      incidents: clean,
    };
  } catch {
    return { seq: 1005, incidents: createDefaultIncidents() };
  }
}

export default function IncidentModule({ services = [], selectedServiceId = 'SVC-INF-01' }) {
  const { accountPaused, showToast } = useNexus();

  const initial = useMemo(() => loadInitialState(), []);
  const [incidents, setIncidents] = useState(initial.incidents);
  const [seq, setSeq] = useState(initial.seq);
  const [selectedId, setSelectedId] = useState(initial.incidents[0]?.id || null);

  // Filters
  const [search, setSearch] = useState('');
  const [sevFilter, setSevFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [serviceFilter, setServiceFilter] = useState('all');

  // Timeline & Note
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  // Reset 2-step arm
  const [resetArmed, setResetArmed] = useState(false);

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSeverity, setFormSeverity] = useState('High');
  const [formStatus, setFormStatus] = useState('Open');
  const [formServiceId, setFormServiceId] = useState(selectedServiceId);
  const [formDesc, setFormDesc] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ seq, incidents }));
    } catch {
      // ignore storage errors
    }
  }, [seq, incidents]);

  useEffect(() => {
    if (!resetArmed) return;
    const t = setTimeout(() => setResetArmed(false), 4000);
    return () => clearTimeout(t);
  }, [resetArmed]);

  const getServiceLabel = (svcId) => {
    const found = services.find((s) => s.id === svcId);
    return found ? `${found.name} (${found.id})` : svcId || 'Unknown Service';
  };

  const guardPaused = () => {
    if (accountPaused) {
      showToast('Account is paused — reactivate your account to manage incidents', 'error');
      return true;
    }
    return false;
  };

  const filteredIncidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((inc) => {
      const svcLabel = getServiceLabel(inc.serviceId).toLowerCase();
      const matchQ = !q || `${inc.id} ${inc.title} ${inc.description} ${svcLabel}`.toLowerCase().includes(q);
      const matchSev = sevFilter === 'all' || inc.severity === sevFilter;
      const matchSt = statusFilter === 'all' || inc.status === statusFilter;
      const matchSvc = serviceFilter === 'all' || inc.serviceId === serviceFilter;
      return matchQ && matchSev && matchSt && matchSvc;
    });
  }, [incidents, search, sevFilter, statusFilter, serviceFilter, services]);

  const activeIncident =
    filteredIncidents.find((i) => i.id === selectedId) || filteredIncidents[0] || null;

  // KPIs
  const totalCount = incidents.length;
  const activeCount = incidents.filter((i) => i.status !== 'Resolved').length;
  const criticalActiveCount = incidents.filter((i) => i.status !== 'Resolved' && i.severity === 'Critical').length;
  const resolvedCount = totalCount - activeCount;
  const hasFilters = Boolean(search.trim() || sevFilter !== 'all' || statusFilter !== 'all' || serviceFilter !== 'all');

  const openCreateModal = () => {
    if (guardPaused()) return;
    setEditingId(null);
    setFormTitle('');
    setFormSeverity('High');
    setFormStatus('Open');
    setFormServiceId(selectedServiceId || services[0]?.id || 'SVC-INF-01');
    setFormDesc('');
    setModalOpen(true);
  };

  const openEditModal = (inc) => {
    if (guardPaused() || !inc) return;
    setEditingId(inc.id);
    setFormTitle(inc.title);
    setFormSeverity(inc.severity);
    setFormStatus(inc.status);
    setFormServiceId(inc.serviceId);
    setFormDesc(inc.description);
    setModalOpen(true);
  };

  const handleWorkflowTransition = (inc, nextStatus) => {
    if (guardPaused() || !inc) return;
    if (inc.status === nextStatus) return;
    const allowedNext = getAllowedNextStatus(inc.status);
    if (nextStatus !== allowedNext) {
      showToast(`Strict workflow: next allowed step is ${allowedNext}`, 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const prevStatus = inc.status;
    const isReopen = prevStatus === 'Resolved' && nextStatus === 'Open';
    const label = isReopen ? `Reopened (${prevStatus} → ${nextStatus})` : `${prevStatus} → ${nextStatus}`;
    const detail =
      nextStatus === 'Resolved'
        ? 'Incident marked resolved; service stability verified.'
        : isReopen
        ? 'Incident reopened for further investigation.'
        : `Workflow progressed from ${prevStatus} to ${nextStatus}.`;

    setIncidents((prev) =>
      prev.map((item) =>
        item.id !== inc.id
          ? item
          : {
              ...item,
              status: nextStatus,
              updatedAt: nowIso,
              resolvedAt: nextStatus === 'Resolved' ? nowIso : null,
              timeline: [...item.timeline, { type: 'status', label, detail, at: nowIso }],
            }
      )
    );
    showToast(`${inc.id}: ${prevStatus} → ${nextStatus}`);
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (guardPaused() || !activeIncident) return;
    const note = noteInput.trim();
    if (!note) {
      showToast('Please enter an investigation note first', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((item) =>
        item.id !== activeIncident.id
          ? item
          : {
              ...item,
              updatedAt: nowIso,
              timeline: [
                ...item.timeline,
                { type: 'note', label: 'Investigation Update', detail: note, at: nowIso },
              ],
            }
      )
    );
    setNoteInput('');
    if (document.activeElement) document.activeElement.blur();
    showToast(`Update added to ${activeIncident.id}`);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    const title = formTitle.trim();
    const description = formDesc.trim();
    if (!title || !description) return;
    const nowIso = new Date().toISOString();

    if (editingId) {
      const target = incidents.find((i) => i.id === editingId);
      if (!target) return;
      const statusChanged = target.status !== formStatus;
      if (statusChanged && formStatus !== getAllowedNextStatus(target.status)) {
        showToast(`Strict workflow: next allowed step is ${getAllowedNextStatus(target.status)}`, 'error');
        return;
      }

      const changes = [];
      if (target.title !== title) changes.push('Title updated');
      if (target.description !== description) changes.push('Description updated');
      if (target.severity !== formSeverity) changes.push(`Severity: ${target.severity} → ${formSeverity}`);
      if (target.serviceId !== formServiceId) {
        changes.push(`Affected service changed to ${getServiceLabel(formServiceId)}`);
      }

      const extraEvents = [];
      if (changes.length) {
        extraEvents.push({
          type: 'edit',
          label: 'Incident Details Updated',
          detail: changes.join(' · '),
          at: nowIso,
        });
      }
      if (statusChanged) {
        extraEvents.push({
          type: 'status',
          label: `${target.status} → ${formStatus}`,
          detail: 'Status updated via incident editor.',
          at: nowIso,
        });
      }

      setIncidents((prev) =>
        prev.map((item) =>
          item.id !== editingId
            ? item
            : {
                ...item,
                title,
                description,
                severity: formSeverity,
                serviceId: formServiceId,
                status: formStatus,
                updatedAt: nowIso,
                resolvedAt: formStatus === 'Resolved' ? item.resolvedAt || nowIso : null,
                timeline: [...item.timeline, ...extraEvents],
              }
        )
      );
      setModalOpen(false);
      showToast(`Updated ${editingId}`);
    } else {
      const newId = `INC-${seq}`;
      const created = {
        id: newId,
        title,
        description,
        severity: formSeverity,
        status: 'Open',
        serviceId: formServiceId,
        createdAt: nowIso,
        updatedAt: nowIso,
        resolvedAt: null,
        timeline: [
          {
            type: 'created',
            label: 'Incident Created',
            detail: `Logged as ${formSeverity} severity affecting ${getServiceLabel(formServiceId)}.`,
            at: nowIso,
          },
        ],
      };
      setIncidents((prev) => [created, ...prev]);
      setSeq((s) => s + 1);
      setSelectedId(newId);
      setTimelineExpanded(false);
      setSearch('');
      setSevFilter('all');
      setStatusFilter('all');
      setServiceFilter('all');
      setModalOpen(false);
      showToast(`Incident ${newId} created`);
    }
  };

  const handleResetData = () => {
    if (guardPaused()) return;
    if (!resetArmed) {
      setResetArmed(true);
      showToast('Tap "Confirm Reset?" within 4s to reset incident data');
      return;
    }
    setResetArmed(false);
    const fresh = createDefaultIncidents();
    setIncidents(fresh);
    setSeq(1005);
    setSelectedId(fresh[0].id);
    setTimelineExpanded(false);
    setSearch('');
    setSevFilter('all');
    setStatusFilter('all');
    setServiceFilter('all');
    showToast('Incident data reset');
  };

  const editingIncident = editingId ? incidents.find((i) => i.id === editingId) : null;
  const allowedModalStatuses = editingIncident
    ? [editingIncident.status, getAllowedNextStatus(editingIncident.status)]
    : ['Open'];

  const orderedTimeline = useMemo(() => {
    if (!activeIncident) return [];
    return [...activeIncident.timeline]
      .sort((a, b) => new Date(a.at) - new Date(b.at))
      .map((ev, idx) => ({ ...ev, num: idx + 1 }))
      .reverse();
  }, [activeIncident]);

  const visibleTimeline = timelineExpanded ? orderedTimeline : orderedTimeline.slice(0, 5);

  const curIdx = activeIncident ? WORKFLOW_STEPS.indexOf(activeIncident.status) : -1;
  const allowedNext = activeIncident ? getAllowedNextStatus(activeIncident.status) : 'Open';

  return (
    <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 sm:p-6 shadow-lg space-y-5">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-nexus-border">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              INCIDENT MANAGEMENT
            </span>
            <Badge>Strict Workflow · LocalStorage</Badge>
            <button
              type="button"
              onClick={handleResetData}
              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 transition ${
                resetArmed
                  ? 'bg-rose-500/15 border-rose-500/40 text-nexus-danger font-bold'
                  : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border text-nexus-muted hover:text-nexus-accent'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              {resetArmed ? 'Confirm Reset?' : 'Reset Data'}
            </button>
          </div>
          <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-nexus-text mt-1.5 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-nexus-amber shrink-0" />
            Incidents &amp; Response Workflow
          </h2>
          <p className="text-xs text-nexus-muted mt-1">
            Create, filter, progress strict status workflows, and record chronological investigation updates.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Incident
        </button>
      </div>

      {/* 4 INCIDENT KPIS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border">
          <div className="text-[11px] text-nexus-muted">Total Incidents</div>
          <div className="font-display font-bold text-2xl text-nexus-text tabular-nums mt-1">
            {totalCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border">
          <div className="text-[11px] text-nexus-muted">Active / Open</div>
          <div className="font-display font-bold text-2xl text-nexus-amber tabular-nums mt-1">
            {activeCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border">
          <div className="text-[11px] text-nexus-muted">Critical Active</div>
          <div className="font-display font-bold text-2xl text-nexus-danger tabular-nums mt-1">
            {criticalActiveCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border">
          <div className="text-[11px] text-nexus-muted">Resolved</div>
          <div className="font-display font-bold text-2xl text-nexus-accent tabular-nums mt-1">
            {resolvedCount}
          </div>
        </div>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2.5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search INC ID, title, service..."
          className="xl:col-span-4 h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
        />
        <select
          aria-label="Filter by severity"
          value={sevFilter}
          onChange={(e) => setSevFilter(e.target.value)}
          className="nexus-select xl:col-span-2 h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
        >
          <option value="all">All Severities</option>
          {SEVERITIES.map((sv) => (
            <option key={sv} value={sv}>
              {sv}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="nexus-select xl:col-span-2 h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
        >
          <option value="all">All Statuses</option>
          {WORKFLOW_STEPS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by affected service"
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="nexus-select xl:col-span-2 h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
        >
          <option value="all">All Services</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!hasFilters}
          onClick={() => {
            setSearch('');
            setSevFilter('all');
            setStatusFilter('all');
            setServiceFilter('all');
            showToast('Incident filters reset');
          }}
          className="xl:col-span-2 h-10 px-3 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          Reset Filters
        </button>
      </div>

      {/* MASTER-DETAIL SPLIT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT: INCIDENT LIST */}
        <div className="xl:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-nexus-muted">
            <span className="font-semibold text-nexus-text">
              Showing {filteredIncidents.length} of {incidents.length}{' '}
              {incidents.length === 1 ? 'incident' : 'incidents'}
            </span>
            <span>Tap to inspect</span>
          </div>

          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
            {filteredIncidents.length ? (
              filteredIncidents.map((inc) => {
                const isSel = activeIncident && inc.id === activeIncident.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(inc.id);
                      setTimelineExpanded(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition ${
                      isSel
                        ? 'bg-nexus-accent/10 border-nexus-accent/50'
                        : 'bg-nexus-raised hover:bg-[#1a2535] border-nexus-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-nexus-accent">
                        {inc.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge>{inc.severity}</Badge>
                        <Badge dot>{inc.status}</Badge>
                      </div>
                    </div>
                    <div className="font-semibold text-xs sm:text-sm text-nexus-text mt-2 leading-snug">
                      {inc.title}
                    </div>
                    <div className="flex flex-col gap-1 mt-2 text-[10px] text-nexus-muted">
                      <span>{getServiceLabel(inc.serviceId)}</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {fmtDateTime(inc.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-6 rounded-xl bg-nexus-raised/50 border border-nexus-border text-center text-xs text-nexus-muted">
                No incidents match the active filters.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: INCIDENT DETAILS + WORKFLOW + TIMELINE */}
        <div className="xl:col-span-7 rounded-2xl bg-nexus-raised/50 border border-nexus-border p-4 sm:p-5 space-y-5">
          {activeIncident ? (
            <>
              {/* Top Detail Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-nexus-border">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-nexus-accent">
                      {activeIncident.id}
                    </span>
                    <Badge>{activeIncident.severity}</Badge>
                    <Badge dot>{activeIncident.status}</Badge>
                  </div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-nexus-text mt-2 leading-snug">
                    {activeIncident.title}
                  </h3>
                  <p className="text-xs text-nexus-muted mt-1.5 leading-relaxed">
                    {activeIncident.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal(activeIncident)}
                  className="h-9 px-3.5 rounded-xl bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-nexus-panel border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Affected Service</span>
                  <strong className="block text-nexus-text mt-1">
                    {getServiceLabel(activeIncident.serviceId)}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-nexus-panel border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Created At</span>
                  <strong className="block font-mono text-[11px] text-nexus-text tabular-nums mt-1">
                    {fmtDateTime(activeIncident.createdAt)}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-nexus-panel border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Last Updated</span>
                  <strong className="block font-mono text-[11px] text-nexus-text tabular-nums mt-1">
                    {fmtDateTime(activeIncident.updatedAt)}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-nexus-panel border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Resolved At</span>
                  <strong
                    className={`block font-mono text-[11px] tabular-nums mt-1 ${
                      activeIncident.resolvedAt ? 'text-nexus-accent' : 'text-nexus-muted'
                    }`}
                  >
                    {activeIncident.resolvedAt ? fmtDateTime(activeIncident.resolvedAt) : 'Not resolved yet'}
                  </strong>
                </div>
              </div>

              {/* Strict Workflow Stepper */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold tracking-[1.6px] text-nexus-muted uppercase">
                      INCIDENT WORKFLOW
                    </div>
                    <div className="text-[11px] text-nexus-muted mt-0.5">
                      Strict progression: Open → Investigating → Identified → Resolved
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleWorkflowTransition(activeIncident, allowedNext)}
                    className="h-8 px-3.5 rounded-lg bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-[11px] transition"
                  >
                    {activeIncident.status === 'Resolved'
                      ? '↺ Reopen Incident'
                      : `Move to ${allowedNext} →`}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {WORKFLOW_STEPS.map((step, idx) => {
                    const isCurrent = idx === curIdx;
                    const isDone = idx < curIdx;
                    const canMove = step === allowedNext;
                    const activeStyles = {
                      Open: 'border-rose-500/45 bg-rose-500/15 text-nexus-danger',
                      Investigating: 'border-amber-500/45 bg-amber-500/15 text-nexus-amber',
                      Identified: 'border-blue-500/45 bg-blue-500/15 text-nexus-blue',
                      Resolved: 'border-emerald-500/45 bg-emerald-500/15 text-nexus-accent',
                    };
                    const cls = isCurrent
                      ? `${activeStyles[step]} ring-1 ring-nexus-accent cursor-default`
                      : canMove
                      ? 'border-nexus-border bg-nexus-panel hover:border-nexus-accent text-nexus-text cursor-pointer'
                      : isDone
                      ? 'border-emerald-500/30 bg-emerald-500/5 text-nexus-text/80 cursor-default'
                      : 'border-nexus-border bg-nexus-panel/40 text-nexus-muted opacity-50 cursor-not-allowed';

                    return (
                      <button
                        key={step}
                        type="button"
                        disabled={!canMove}
                        onClick={() => handleWorkflowTransition(activeIncident, step)}
                        className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold flex items-center justify-between gap-1 text-left transition ${cls}`}
                      >
                        <span className="truncate">
                          {isDone ? '✓' : `${idx + 1}.`} {step}
                        </span>
                        {isCurrent && (
                          <span className="text-[9px] uppercase tracking-wider shrink-0">Now</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chronological Timeline + Update Form */}
              <div className="space-y-3 pt-3 border-t border-nexus-border">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold tracking-[1.6px] text-nexus-muted uppercase">
                    CHRONOLOGICAL TIMELINE
                  </span>
                  <span className="font-mono text-[11px] text-nexus-muted tabular-nums">
                    {orderedTimeline.length} {orderedTimeline.length === 1 ? 'event' : 'events'}
                  </span>
                </div>

                <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Post an investigation note or status update..."
                    className="w-full sm:flex-1 h-10 px-3.5 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-xl bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-accent font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Add Update
                  </button>
                </form>

                <ul className="space-y-2">
                  {visibleTimeline.map((ev, i) => {
                    const isReopen = /reopened/i.test(ev.label);
                    const isResolved = /→\s*resolved/i.test(ev.label);
                    const dotCls =
                      ev.type === 'created' || isReopen
                        ? 'bg-nexus-danger'
                        : isResolved
                        ? 'bg-nexus-accent'
                        : ev.type === 'status' || ev.type === 'edit'
                        ? 'bg-nexus-blue'
                        : 'bg-nexus-amber';
                    return (
                      <li
                        key={`${ev.at}-${i}`}
                        className="p-3 rounded-xl bg-nexus-panel border border-nexus-border"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
                            <strong className="text-nexus-text text-xs">
                              {ev.num}. {ev.label}
                            </strong>
                          </div>
                          <span className="font-mono text-[10px] text-nexus-muted tabular-nums">
                            {fmtDateTime(ev.at)}
                          </span>
                        </div>
                        <p className="text-[11px] text-nexus-muted mt-1.5 leading-relaxed">
                          {ev.detail}
                        </p>
                      </li>
                    );
                  })}
                </ul>

                {orderedTimeline.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setTimelineExpanded((v) => !v)}
                    className="w-full h-8 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-xs font-semibold text-nexus-accent transition"
                  >
                    {timelineExpanded
                      ? 'Show latest 5 events'
                      : `Show all ${orderedTimeline.length} events`}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-nexus-muted">
              No incidents match your active filters. Reset filters or create a new incident.
            </div>
          )}
        </div>
      </div>

      {/* CREATE / EDIT INCIDENT MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow={editingId ? 'UPDATE INCIDENT' : 'INCIDENT RESPONSE'}
        title={editingId ? `Edit Incident · ${editingId}` : 'Create New Incident'}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
          <div>
            <label htmlFor="incFormTitle" className="block text-nexus-muted mb-1.5">
              Incident Title
            </label>
            <input
              id="incFormTitle"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Elevated error rate on API Gateway US-East"
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="incFormSeverity" className="block text-nexus-muted mb-1.5">
                Severity
              </label>
              <select
                id="incFormSeverity"
                value={formSeverity}
                onChange={(e) => setFormSeverity(e.target.value)}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                {SEVERITIES.map((sv) => (
                  <option key={sv} value={sv}>
                    {sv}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="incFormStatus" className="block text-nexus-muted mb-1.5">
                Workflow Status
              </label>
              <select
                id="incFormStatus"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                {WORKFLOW_STEPS.map((st) => (
                  <option key={st} value={st} disabled={!allowedModalStatuses.includes(st)}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="incFormService" className="block text-nexus-muted mb-1.5">
              Affected Service
            </label>
            <select
              id="incFormService"
              value={formServiceId}
              onChange={(e) => setFormServiceId(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.region})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="incFormDesc" className="block text-nexus-muted mb-1.5">
              Impact &amp; Description
            </label>
            <textarea
              id="incFormDesc"
              required
              rows={3}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="Describe impact, symptoms, and initial root cause observations..."
              className="w-full p-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent resize-none"
            />
          </div>

          <div className="pt-3 border-t border-nexus-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text font-semibold text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition"
            >
              {editingId ? 'Save Changes' : 'Create Incident'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
