import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import IncidentModule from '../components/IncidentModule';


const SIM_30D_MINUTES = 30 * 24 * 60;
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const calcSimUptimePct = (downtimeMins) =>
  Number(clamp(((SIM_30D_MINUTES - Math.max(0, downtimeMins)) / SIM_30D_MINUTES) * 100, 0, 100).toFixed(2));

function buildInitialHistory(baseLatency, status, latencyMs, errorRatePct, degradedIndices = []) {
  const nowMs = Date.now();
  return Array.from({ length: 30 }, (_, idx) => {
    const isLast = idx === 29;
    const st = isLast ? status : degradedIndices.includes(idx) ? 'Degraded' : 'Healthy';
    const lat = isLast
      ? latencyMs
      : st === 'Down'
      ? Math.round(rand(360, 480))
      : st === 'Degraded'
      ? Math.round(rand(165, 225))
      : Math.max(12, Math.round(baseLatency + rand(-5, 8)));
    const err = isLast
      ? errorRatePct
      : st === 'Down'
      ? Number(rand(6.0, 12.0).toFixed(2))
      : st === 'Degraded'
      ? Number(rand(1.2, 3.1).toFixed(2))
      : Number(rand(0.02, 0.25).toFixed(2));
    return {
      idx: idx + 1,
      status: st,
      latencyMs: lat,
      errorRatePct: err,
      at: new Date(nowMs - (29 - idx) * 10000).toLocaleTimeString(),
    };
  });
}

function createInitialServices() {
  const nowStr = new Date().toLocaleTimeString();
  return [
    {
      id: 'SVC-INF-01',
      name: 'Inference Cluster EU-West',
      region: 'EU',
      zone: 'eu-west-1a',
      endpoint: 'https://inference-eu.nexuscore.internal/health',
      status: 'Healthy',
      baseLatency: 42,
      latencyMs: 42,
      uptimePct: calcSimUptimePct(4.3),
      slaTarget: 99.95,
      uptimeSeconds: 18 * 86400 + 7 * 3600 + 42 * 60 + 15,
      downtimeMinutes30d: 4.3,
      activeNodes: 24,
      totalNodes: 24,
      cpuPct: 68,
      memPct: 62,
      errorRatePct: 0.08,
      lastChecked: nowStr,
      checkCount: 1,
      uptimeHistory: buildInitialHistory(42, 'Healthy', 42, 0.08, []),
      statusHistory: [{ from: 'Init', to: 'Healthy', reason: 'Initial cluster probe passed (24/24 nodes)', at: nowStr }],
    },
    {
      id: 'SVC-GW-02',
      name: 'API Gateway US-East',
      region: 'US',
      zone: 'us-east-1b',
      endpoint: 'https://gateway-us.nexuscore.internal/health',
      status: 'Healthy',
      baseLatency: 31,
      latencyMs: 31,
      uptimePct: calcSimUptimePct(4.3),
      slaTarget: 99.95,
      uptimeSeconds: 24 * 86400 + 14 * 3600 + 19 * 60 + 8,
      downtimeMinutes30d: 4.3,
      activeNodes: 18,
      totalNodes: 18,
      cpuPct: 54,
      memPct: 49,
      errorRatePct: 0.05,
      lastChecked: nowStr,
      checkCount: 1,
      uptimeHistory: buildInitialHistory(31, 'Healthy', 31, 0.05, []),
      statusHistory: [{ from: 'Init', to: 'Healthy', reason: 'Initial gateway probe passed (18/18 nodes)', at: nowStr }],
    },
    {
      id: 'SVC-ANL-03',
      name: 'Analytics Engine APAC',
      region: 'APAC',
      zone: 'ap-southeast-1c',
      endpoint: 'https://analytics-apac.nexuscore.internal/health',
      status: 'Degraded',
      baseLatency: 92,
      latencyMs: 184,
      uptimePct: calcSimUptimePct(77.8),
      slaTarget: 99.9,
      uptimeSeconds: 2 * 86400 + 5 * 3600 + 11 * 60 + 30,
      downtimeMinutes30d: 77.8,
      activeNodes: 11,
      totalNodes: 12,
      cpuPct: 84,
      memPct: 79,
      errorRatePct: 1.85,
      lastChecked: nowStr,
      checkCount: 1,
      uptimeHistory: buildInitialHistory(92, 'Degraded', 184, 1.85, [14, 27, 28]),
      statusHistory: [{ from: 'Healthy', to: 'Degraded', reason: 'High latency (184 ms) & 1 node offline', at: nowStr }],
    },
    {
      id: 'SVC-VEC-04',
      name: 'Vector Store EU-Central',
      region: 'EU',
      zone: 'eu-central-1a',
      endpoint: 'https://vector-eu.nexuscore.internal/health',
      status: 'Healthy',
      baseLatency: 28,
      latencyMs: 28,
      uptimePct: calcSimUptimePct(8.6),
      slaTarget: 99.9,
      uptimeSeconds: 11 * 86400 + 19 * 3600 + 4 * 60 + 52,
      downtimeMinutes30d: 8.6,
      activeNodes: 16,
      totalNodes: 16,
      cpuPct: 59,
      memPct: 66,
      errorRatePct: 0.06,
      lastChecked: nowStr,
      checkCount: 1,
      uptimeHistory: buildInitialHistory(28, 'Healthy', 28, 0.06, []),
      statusHistory: [{ from: 'Init', to: 'Healthy', reason: 'Initial vector cluster probe passed (16/16 nodes)', at: nowStr }],
    },
    {
      id: 'SVC-PIP-05',
      name: 'Ingestion Pipelines US-West',
      region: 'US',
      zone: 'us-west-2a',
      endpoint: 'https://pipelines-us.nexuscore.internal/health',
      status: 'Healthy',
      baseLatency: 54,
      latencyMs: 54,
      uptimePct: calcSimUptimePct(13.0),
      slaTarget: 99.9,
      uptimeSeconds: 9 * 86400 + 3 * 3600 + 28 * 60 + 41,
      downtimeMinutes30d: 13.0,
      activeNodes: 20,
      totalNodes: 20,
      cpuPct: 63,
      memPct: 57,
      errorRatePct: 0.14,
      lastChecked: nowStr,
      checkCount: 1,
      uptimeHistory: buildInitialHistory(54, 'Healthy', 54, 0.14, [11]),
      statusHistory: [{ from: 'Init', to: 'Healthy', reason: 'Initial pipeline probe passed (20/20 nodes)', at: nowStr }],
    },
    {
      id: 'SVC-EDG-06',
      name: 'Auth & Edge Proxy Global',
      region: 'Global',
      zone: 'global-anycast',
      endpoint: 'https://edge-auth.nexuscore.internal/health',
      status: 'Healthy',
      baseLatency: 19,
      latencyMs: 19,
      uptimePct: calcSimUptimePct(0),
      slaTarget: 99.99,
      uptimeSeconds: 30 * 86400 + 12,
      downtimeMinutes30d: 0,
      activeNodes: 36,
      totalNodes: 36,
      cpuPct: 46,
      memPct: 41,
      errorRatePct: 0.02,
      lastChecked: nowStr,
      checkCount: 1,
      uptimeHistory: buildInitialHistory(19, 'Healthy', 19, 0.02, []),
      statusHistory: [{ from: 'Init', to: 'Healthy', reason: 'All global edge nodes nominal (36/36)', at: nowStr }],
    },
  ];
}

function formatUptimeDuration(totalSeconds) {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (d > 0) return `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`;
  if (h > 0) return `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
  return `${m}m ${pad(s)}s`;
}

function formatDowntime(minutes) {
  const mins = Math.max(0, Number(minutes) || 0);
  if (mins === 0) return '0 min';
  const totalSeconds = Math.round(mins * 60);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  if (mins < 60) return `${mins.toFixed(1)} min`;
  const hrs = Math.floor(mins / 60);
  const rem = Math.round(mins % 60);
  return `${hrs}h ${rem}m`;
}

function evaluateHealth(s) {
  if (s.activeNodes === 0 || s.latencyMs >= 320 || s.errorRatePct >= 5) return 'Down';
  if (s.activeNodes < s.totalNodes || s.latencyMs >= 150 || s.errorRatePct >= 1) return 'Degraded';
  return 'Healthy';
}

function getHealthReason(s, status) {
  if (status === 'Down') {
    if (s.activeNodes === 0) return `All nodes unreachable (0/${s.totalNodes} online)`;
    if (s.errorRatePct >= 5) return `Critical error rate (${s.errorRatePct.toFixed(2)}%)`;
    return `Timeout threshold exceeded (${s.latencyMs} ms)`;
  }
  if (status === 'Degraded') {
    if (s.activeNodes < s.totalNodes) return `Node capacity reduced (${s.activeNodes}/${s.totalNodes} active)`;
    if (s.errorRatePct >= 1) return `Elevated error rate (${s.errorRatePct.toFixed(2)}%)`;
    return `Elevated response time (${s.latencyMs} ms)`;
  }
  return `Recovered — all ${s.totalNodes}/${s.totalNodes} nodes & thresholds nominal`;
}

function probeSingleService(s) {
  const nowStr = new Date().toLocaleTimeString();
  const next = { ...s };
  const prevStatus = s.status;
  const roll = Math.random();

  if (s.status === 'Down') {
    if (roll < 0.55) {
      next.activeNodes = Math.max(1, s.totalNodes - 1);
      next.latencyMs = Math.round(rand(165, 225));
      next.errorRatePct = Number(rand(1.4, 2.8).toFixed(2));
      next.cpuPct = Math.round(rand(76, 88));
      next.memPct = Math.round(rand(72, 84));
    } else {
      next.activeNodes = 0;
      next.latencyMs = Math.round(rand(360, 540));
      next.errorRatePct = Number(rand(6.5, 14.0).toFixed(2));
      next.cpuPct = 0;
      next.memPct = Math.round(rand(8, 18));
    }
  } else if (s.status === 'Degraded') {
    if (roll < 0.4) {
      next.activeNodes = s.totalNodes;
      next.latencyMs = Math.round(s.baseLatency + rand(-6, 12));
      next.errorRatePct = Number(rand(0.04, 0.25).toFixed(2));
      next.cpuPct = Math.round(rand(48, 66));
      next.memPct = Math.round(rand(46, 64));
    } else if (roll > 0.9) {
      next.activeNodes = 0;
      next.latencyMs = Math.round(rand(350, 520));
      next.errorRatePct = Number(rand(6.0, 12.5).toFixed(2));
      next.cpuPct = 0;
      next.memPct = Math.round(rand(10, 20));
    } else {
      next.activeNodes = Math.max(1, s.totalNodes - 1);
      next.latencyMs = Math.round(clamp(s.latencyMs + rand(-18, 24), 155, 275));
      next.errorRatePct = Number(clamp(s.errorRatePct + rand(-0.35, 0.45), 1.05, 4.2).toFixed(2));
      next.cpuPct = Math.round(clamp(s.cpuPct + rand(-5, 6), 72, 93));
      next.memPct = Math.round(clamp(s.memPct + rand(-4, 5), 68, 90));
    }
  } else {
    if (roll < 0.08) {
      next.activeNodes = Math.max(1, s.totalNodes - 1);
      next.latencyMs = Math.round(rand(160, 235));
      next.errorRatePct = Number(rand(1.2, 2.9).toFixed(2));
      next.cpuPct = Math.round(rand(78, 91));
      next.memPct = Math.round(rand(72, 86));
    } else {
      next.activeNodes = s.totalNodes;
      next.latencyMs = Math.round(clamp(s.baseLatency + rand(-7, 11), 12, 125));
      next.errorRatePct = Number(clamp(s.errorRatePct + rand(-0.04, 0.05), 0.01, 0.45).toFixed(2));
      next.cpuPct = Math.round(clamp(s.cpuPct + rand(-5, 5), 34, 76));
      next.memPct = Math.round(clamp(s.memPct + rand(-4, 4), 32, 74));
    }
  }

  next.status = evaluateHealth(next);
  if (next.status === 'Down') next.uptimeSeconds = 0;
  next.lastChecked = nowStr;
  next.checkCount = s.checkCount + 1;

  const history = [
    ...s.uptimeHistory.slice(1),
    {
      idx: s.uptimeHistory.length + 1,
      status: next.status,
      latencyMs: next.latencyMs,
      errorRatePct: next.errorRatePct,
      at: nowStr,
    },
  ].map((pt, i) => ({ ...pt, idx: i + 1 }));
  next.uptimeHistory = history;

  if (prevStatus !== next.status) {
    next.statusHistory = [
      { from: prevStatus, to: next.status, reason: getHealthReason(next, next.status), at: nowStr },
      ...s.statusHistory,
    ].slice(0, 8);
  }
  return next;
}

function getSlaInfo(s) {
  if (s.status === 'Down' || s.uptimePct < s.slaTarget) {
    return { label: 'SLA Breached', variant: 'danger', met: false };
  }
  if (s.status === 'Degraded' || s.uptimePct < s.slaTarget + 0.03) {
    return { label: 'SLA At Risk', variant: 'warning', met: true };
  }
  return { label: 'Within SLA', variant: 'success', met: true };
}

function getLatencyMeta(ms) {
  if (ms >= 320) return { label: 'Critical (≥320 ms)', short: 'Critical', variant: 'danger', textCls: 'text-nexus-danger', color: '#ff7f91' };
  if (ms >= 150) return { label: 'Elevated (150–319 ms)', short: 'Elevated', variant: 'warning', textCls: 'text-nexus-amber', color: '#e7b86c' };
  return { label: 'Optimal (<150 ms)', short: 'Optimal', variant: 'success', textCls: 'text-nexus-text', color: '#53e5c2' };
}

function getErrorMeta(pct) {
  if (pct >= 5) return { label: 'Critical (≥5%)', short: 'Critical', variant: 'danger', textCls: 'text-nexus-danger', color: '#ff7f91' };
  if (pct >= 1) return { label: 'Elevated (1–4.99%)', short: 'Elevated', variant: 'warning', textCls: 'text-nexus-amber', color: '#e7b86c' };
  return { label: 'Nominal (<1%)', short: 'Nominal', variant: 'success', textCls: 'text-nexus-accent', color: '#53e5c2' };
}

function ProbeTooltip({ active, payload, unit }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0].payload;
  return (
    <div className="px-3 py-2 rounded-xl bg-[#1b2635] border border-nexus-border text-nexus-text text-[11px] shadow-xl">
      <div className="font-mono text-nexus-accent">Probe #{pt.idx} · {pt.at}</div>
      <div className="mt-0.5 tabular-nums font-semibold">
        {unit === 'ms' ? `${pt.latencyMs} ms` : `${pt.errorRatePct.toFixed(2)}% err`} ({pt.status})
      </div>
    </div>
  );
}

export default function Infrastructure() {
  const { showToast } = useNexus();

  const [services, setServices] = useState(() => createInitialServices());
  const [selectedId, setSelectedId] = useState('SVC-INF-01');
  const [regionFilter, setRegionFilter] = useState('all');
  const [autoCheck, setAutoCheck] = useState(true);
  const [probeCycle, setProbeCycle] = useState(1);
  const [lastCheckStr, setLastCheckStr] = useState(() => new Date().toLocaleTimeString());
  const [inspectedProbe, setInspectedProbe] = useState(null);

  // Live 1-second continuous uptime ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setServices((prev) =>
        prev.map((s) => {
          if (s.status === 'Down') {
            const nextDown = Math.min(SIM_30D_MINUTES, s.downtimeMinutes30d + 1 / 60);
            return { ...s, uptimeSeconds: 0, downtimeMinutes30d: nextDown, uptimePct: calcSimUptimePct(nextDown) };
          }
          let nextDown = s.downtimeMinutes30d;
          if (s.status === 'Degraded') {
            const offlineRatio = s.totalNodes > 0 ? (s.totalNodes - s.activeNodes) / s.totalNodes : 0;
            nextDown = Math.min(SIM_30D_MINUTES, nextDown + (1 / 60) * Math.max(0.25, offlineRatio));
          }
          return {
            ...s,
            uptimeSeconds: s.uptimeSeconds + 1,
            downtimeMinutes30d: nextDown,
            uptimePct: calcSimUptimePct(nextDown),
          };
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const runAllChecks = useCallback(
    (isManual = false) => {
      setServices((prev) => prev.map(probeSingleService));
      setProbeCycle((c) => {
        const nextC = c + 1;
        if (isManual) showToast(`Health check #${nextC} completed (6 services)`);
        return nextC;
      });
      setLastCheckStr(new Date().toLocaleTimeString());
    },
    [showToast]
  );

  // Auto health check every 10s
  useEffect(() => {
    if (!autoCheck) return;
    const timer = setInterval(() => {
      if (!document.hidden) runAllChecks(false);
    }, 10000);
    return () => clearInterval(timer);
  }, [autoCheck, runAllChecks]);

  const handleProbeSingle = () => {
    setServices((prev) =>
      prev.map((s) => {
        if (s.id !== selectedId) return s;
        const updated = probeSingleService(s);
        showToast(`Probed ${updated.name}: ${updated.status} (${updated.latencyMs} ms)`);
        return updated;
      })
    );
  };

  const handleLifecycleChange = (targetStatus) => {
    setServices((prev) =>
      prev.map((s) => {
        if (s.id !== selectedId) return s;
        if (s.status === targetStatus) {
          showToast(`${s.name} is already ${targetStatus}`);
          return s;
        }
        const nowStr = new Date().toLocaleTimeString();
        const next = { ...s };
        const prevStatus = s.status;

        if (targetStatus === 'Down') {
          next.activeNodes = 0;
          next.latencyMs = Math.round(rand(380, 520));
          next.errorRatePct = Number(rand(7.5, 13.5).toFixed(2));
          next.cpuPct = 0;
          next.memPct = Math.round(rand(10, 18));
          next.uptimeSeconds = 0;
        } else if (targetStatus === 'Degraded') {
          next.activeNodes = Math.max(1, s.totalNodes - 1);
          next.latencyMs = Math.round(rand(175, 245));
          next.errorRatePct = Number(rand(1.6, 3.4).toFixed(2));
          next.cpuPct = Math.round(rand(82, 92));
          next.memPct = Math.round(rand(76, 87));
        } else {
          next.activeNodes = s.totalNodes;
          next.latencyMs = Math.round(s.baseLatency + rand(-4, 8));
          next.errorRatePct = Number(rand(0.03, 0.18).toFixed(2));
          next.cpuPct = Math.round(rand(45, 65));
          next.memPct = Math.round(rand(42, 62));
        }

        next.status = evaluateHealth(next);
        next.lastChecked = nowStr;
        next.checkCount = s.checkCount + 1;
        next.statusHistory = [
          { from: prevStatus, to: next.status, reason: `Manual lifecycle change: ${getHealthReason(next, next.status)}`, at: nowStr },
          ...s.statusHistory,
        ].slice(0, 8);
        next.uptimeHistory = [
          ...s.uptimeHistory.slice(1),
          { idx: 30, status: next.status, latencyMs: next.latencyMs, errorRatePct: next.errorRatePct, at: nowStr },
        ].map((pt, i) => ({ ...pt, idx: i + 1 }));

        showToast(`${s.name}: ${prevStatus} → ${next.status}`);
        return next;
      })
    );
  };

  // Aggregates
  const regions = useMemo(() => Array.from(new Set(services.map((s) => s.region))), [services]);
  const activeRegions = regions.filter((reg) => services.some((s) => s.region === reg && s.status !== 'Down'));
  const avgUptime = services.reduce((sum, s) => sum + s.uptimePct, 0) / services.length;
  const slaMetCount = services.filter((s) => getSlaInfo(s).met).length;
  const avgCpu = Math.round(services.reduce((sum, s) => sum + s.cpuPct, 0) / services.length);
  const avgMem = Math.round(services.reduce((sum, s) => sum + s.memPct, 0) / services.length);

  const healthyCount = services.filter((s) => s.status === 'Healthy').length;
  const degradedCount = services.filter((s) => s.status === 'Degraded').length;
  const downCount = services.filter((s) => s.status === 'Down').length;
  const alertsCount = degradedCount + downCount;

  const activeNodesTotal = services.reduce((sum, s) => sum + s.activeNodes, 0);
  const totalNodesAll = services.reduce((sum, s) => sum + s.totalNodes, 0);
  const nodeAvailPct = totalNodesAll ? (activeNodesTotal / totalNodesAll) * 100 : 0;

  const filteredServices = services.filter((s) => regionFilter === 'all' || s.region === regionFilter);
  const selected = services.find((s) => s.id === selectedId) || services[0];

  // Selected service stats
  const selSla = getSlaInfo(selected);
  const selRtMeta = getLatencyMeta(selected.latencyMs);
  const selErrMeta = getErrorMeta(selected.errorRatePct);
  const selNodePct = selected.totalNodes ? (selected.activeNodes / selected.totalNodes) * 100 : 0;

  const latValues = selected.uptimeHistory.map((p) => p.latencyMs);
  const rtAvg = Math.round(latValues.reduce((a, b) => a + b, 0) / latValues.length);
  const sortedLat = [...latValues].sort((a, b) => a - b);
  const rtP95 = sortedLat[Math.min(sortedLat.length - 1, Math.ceil(sortedLat.length * 0.95) - 1)];
  const rtMin = sortedLat[0];
  const rtPeak = sortedLat[sortedLat.length - 1];
  const rtDelta = selected.latencyMs - selected.baseLatency;

  const errValues = selected.uptimeHistory.map((p) => p.errorRatePct);
  const errAvg = Number((errValues.reduce((a, b) => a + b, 0) / errValues.length).toFixed(2));
  const errPeak = Number(Math.max(...errValues).toFixed(2));
  const errSpikes = errValues.filter((v) => v >= 1).length;
  const errDelta = Number((selected.errorRatePct - errAvg).toFixed(2));
  const healthyProbes = selected.uptimeHistory.filter((p) => p.status === 'Healthy').length;

  const overallAvailBadge =
    downCount > 0
      ? { label: `Service Outage · ${nodeAvailPct.toFixed(1)}%`, variant: 'danger' }
      : degradedCount > 0
      ? { label: `Partial Degradation · ${nodeAvailPct.toFixed(1)}%`, variant: 'warning' }
      : { label: `Full Availability · ${nodeAvailPct.toFixed(1)}%`, variant: 'success' };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              OBSERVABILITY
            </span>
            <Badge>Simulated Telemetry</Badge>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Infrastructure
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-xl">
            Simulated service health checks, regional cluster telemetry, compute load, and incident tracking.
          </p>
          <div className="inline-flex items-center gap-2 mt-2.5 text-[11px] text-nexus-muted tabular-nums">
            <span className={`w-1.5 h-1.5 rounded-full ${autoCheck ? 'bg-nexus-accent animate-pulse' : 'bg-slate-500'}`} />
            <span>
              Simulated cluster check: {lastCheckStr} · Probe #{probeCycle}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setAutoCheck((prev) => {
                const next = !prev;
                showToast(next ? 'Auto health checks resumed (every 10s)' : 'Auto health checks paused');
                return next;
              });
            }}
            className={`h-10 px-3.5 rounded-xl border font-semibold text-xs inline-flex items-center gap-2 transition ${
              autoCheck
                ? 'bg-[#14251f] border-[#28453b] text-nexus-accent'
                : 'bg-nexus-raised border-nexus-border text-nexus-muted'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autoCheck ? 'bg-nexus-accent' : 'bg-slate-500'}`} />
            {autoCheck ? 'Auto-Check: ON (10s)' : 'Auto-Check: PAUSED'}
          </button>
          <button
            type="button"
            onClick={() => runAllChecks(true)}
            className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Run Health Check
          </button>
        </div>
      </div>

      {/* 4 INFRASTRUCTURE KPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Active Regions</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {activeRegions.length} / {regions.length}
          </div>
          <div className="text-[11px] text-nexus-accent mt-2">
            {regions.join(' · ')} ({services.length} services)
          </div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Cluster Uptime (Sim. 30d)</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {avgUptime.toFixed(2)}%
          </div>
          <div className={`text-[11px] mt-2 ${slaMetCount === services.length ? 'text-nexus-accent' : 'text-nexus-amber'}`}>
            {slaMetCount} / {services.length} within SLA · Sim. 30d
          </div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">CPU / Memory Load</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-blue tabular-nums mt-2">
            {avgCpu}% <span className="text-lg text-nexus-muted font-semibold">/ {avgMem}%</span>
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">
            {avgCpu >= 75 || avgMem >= 75 ? 'Elevated cluster load detected' : 'Balanced across nodes'}
          </div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Service Alerts</div>
          <div
            className={`font-display font-bold text-2xl sm:text-3xl tabular-nums mt-2 ${
              downCount > 0 ? 'text-nexus-danger' : degradedCount > 0 ? 'text-nexus-amber' : 'text-nexus-accent'
            }`}
          >
            {alertsCount}
          </div>
          <div
            className={`text-[11px] mt-2 ${
              downCount > 0 ? 'text-nexus-danger' : degradedCount > 0 ? 'text-nexus-amber' : 'text-nexus-accent'
            }`}
          >
            {downCount > 0
              ? `${downCount} down${degradedCount ? ` · ${degradedCount} degraded` : ''}`
              : degradedCount > 0
              ? `${degradedCount} degraded ${degradedCount === 1 ? 'service' : 'services'} monitored`
              : 'All services healthy'}
          </div>
        </article>
      </div>

      {/* AVAILABILITY MONITORING OVERVIEW */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
          <div>
            <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              AVAILABILITY MONITORING
            </div>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1">
              Service &amp; Regional Availability
            </h2>
          </div>
          <Badge variant={overallAvailBadge.variant} dot>
            {overallAvailBadge.label}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-4">
          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-medium text-nexus-muted">Available</span>
              <span className="block text-[10px] font-mono text-nexus-accent mt-0.5">
                {Math.round((healthyCount / services.length) * 100)}% of services
              </span>
            </div>
            <strong className="font-display text-2xl font-bold text-nexus-accent tabular-nums">
              {healthyCount}
            </strong>
          </div>

          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-medium text-nexus-muted">Partial (Degraded)</span>
              <span className="block text-[10px] font-mono text-nexus-amber mt-0.5">
                {Math.round((degradedCount / services.length) * 100)}% of services
              </span>
            </div>
            <strong className="font-display text-2xl font-bold text-nexus-amber tabular-nums">
              {degradedCount}
            </strong>
          </div>

          <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-medium text-nexus-muted">Unavailable (Down)</span>
              <span className="block text-[10px] font-mono text-nexus-danger mt-0.5">
                {Math.round((downCount / services.length) * 100)}% of services
              </span>
            </div>
            <strong className="font-display text-2xl font-bold text-nexus-danger tabular-nums">
              {downCount}
            </strong>
          </div>
        </div>

        <div className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
            <span className="text-nexus-muted">Global Node Availability</span>
            <strong className="font-mono text-nexus-text tabular-nums">
              {activeNodesTotal} / {totalNodesAll} nodes online ({nodeAvailPct.toFixed(1)}%)
            </strong>
          </div>
          <div className="h-2 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                downCount > 0 || nodeAvailPct < 85
                  ? 'bg-nexus-danger'
                  : degradedCount > 0
                  ? 'bg-nexus-amber'
                  : 'bg-nexus-accent'
              }`}
              style={{ width: `${nodeAvailPct.toFixed(1)}%` }}
            />
          </div>
        </div>

        <div className="pt-4 border-t border-nexus-border">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-semibold text-nexus-text">
              Regional Availability Breakdown
            </span>
            <span className="text-[10px] text-nexus-muted">Tap a region to filter inventory</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {regions.map((reg) => {
              const list = services.filter((s) => s.region === reg);
              const rActive = list.reduce((sum, s) => sum + s.activeNodes, 0);
              const rTotal = list.reduce((sum, s) => sum + s.totalNodes, 0);
              const rPct = rTotal ? (rActive / rTotal) * 100 : 0;
              const hasDown = list.some((s) => s.status === 'Down');
              const hasDeg = list.some((s) => s.status === 'Degraded');
              const isSelected = regionFilter === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter((prev) => (prev === reg ? 'all' : reg))}
                  className={`p-3 rounded-xl border text-left transition ${
                    isSelected
                      ? 'bg-nexus-accent/10 border-nexus-accent/50'
                      : 'bg-nexus-raised hover:bg-[#1a2535] border-nexus-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-nexus-text">{reg}</span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                        hasDown ? 'text-nexus-danger' : hasDeg ? 'text-nexus-amber' : 'text-nexus-accent'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          hasDown ? 'bg-nexus-danger' : hasDeg ? 'bg-nexus-amber' : 'bg-nexus-accent'
                        }`}
                      />
                      {hasDown ? 'Outage' : hasDeg ? 'Partial' : 'Available'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mt-1.5">
                    <strong className="font-display text-sm font-bold text-nexus-text tabular-nums">
                      {rPct.toFixed(1)}%
                    </strong>
                    <span className="text-[10px] font-mono text-nexus-muted tabular-nums">
                      {rActive}/{rTotal} nodes
                    </span>
                  </div>
                  <div className="h-1 mt-2 rounded-full bg-nexus-bg overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        hasDown ? 'bg-nexus-danger' : hasDeg ? 'bg-nexus-amber' : 'bg-nexus-accent'
                      }`}
                      style={{ width: `${rPct.toFixed(1)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* SERVICE INVENTORY & HEALTH TABLE */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border shadow-lg overflow-hidden">
        <div className="p-5 border-b border-nexus-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-[15px] text-nexus-text">
              Service Inventory &amp; Health
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Tap any service row to inspect live telemetry below
            </p>
          </div>
          <select
            aria-label="Filter services by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="nexus-select h-9 w-full sm:w-48 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
          >
            <option value="all">All Regions</option>
            <option value="EU">Europe (EU)</option>
            <option value="US">United States (US)</option>
            <option value="APAC">Asia-Pacific (APAC)</option>
            <option value="Global">Global Edge</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-white/[0.02] border-b border-nexus-border text-[11px] font-semibold uppercase tracking-wider text-nexus-muted">
                <th className="px-5 py-3.5">Service</th>
                <th className="px-5 py-3.5">Region</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Latency</th>
                <th className="px-5 py-3.5">Uptime (Sim. 30d)</th>
                <th className="px-5 py-3.5">Availability</th>
                <th className="px-5 py-3.5">Error Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nexus-border/70">
              {filteredServices.map((s) => {
                const isSel = s.id === selected.id;
                const rt = getLatencyMeta(s.latencyMs);
                const err = getErrorMeta(s.errorRatePct);
                const sla = getSlaInfo(s);
                const nodePct = s.totalNodes ? ((s.activeNodes / s.totalNodes) * 100).toFixed(1) : '0.0';
                const availLabel = s.status === 'Down' ? 'Unavailable' : s.status === 'Degraded' ? 'Partial' : 'Available';
                return (
                  <tr
                    key={s.id}
                    onClick={() => {
                      setSelectedId(s.id);
                      setInspectedProbe(null);
                    }}
                    className={`cursor-pointer transition ${
                      isSel ? 'bg-nexus-accent/10 border-l-2 border-l-nexus-accent' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-nexus-text">{s.name}</div>
                      <div className="text-[10px] font-mono text-nexus-muted mt-0.5">
                        {s.id} · Checked {s.lastChecked}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-nexus-muted">{s.region}</td>
                    <td className="px-5 py-3.5">
                      <Badge dot>{s.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <div className={`font-semibold ${rt.textCls}`}>{s.latencyMs} ms</div>
                      <div className="text-[10px] font-mono text-nexus-muted mt-0.5">{rt.short}</div>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <div className={`font-semibold ${sla.met ? 'text-nexus-accent' : 'text-nexus-danger'}`}>
                        {s.uptimePct.toFixed(2)}%
                      </div>
                      <div className={`text-[10px] font-mono mt-0.5 ${s.status === 'Down' ? 'text-nexus-danger' : 'text-nexus-muted'}`}>
                        {s.status === 'Down' ? 'Offline · timer paused' : `Up ${formatUptimeDuration(s.uptimeSeconds)}`}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <div className={`font-semibold ${s.status === 'Down' ? 'text-nexus-danger' : s.status === 'Degraded' ? 'text-nexus-amber' : 'text-nexus-accent'}`}>
                        {nodePct}% · {availLabel}
                      </div>
                      <div className="text-[10px] font-mono text-nexus-muted mt-0.5">
                        {s.activeNodes} / {s.totalNodes} nodes
                      </div>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <div className={`font-semibold ${err.textCls}`}>{s.errorRatePct.toFixed(2)}%</div>
                      <div className="text-[10px] font-mono text-nexus-muted mt-0.5">{err.short}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SERVICE DETAILS INTERFACE (INSPECTION + LIFECYCLE + UPTIME + RESPONSE TIME + ERROR RATE) */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-nexus-border">
          <div className="min-w-0">
            <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              SERVICE INSPECTION
            </div>
            <div className="flex flex-wrap items-center gap-2.5 mt-1">
              <h2 className="font-display font-bold text-base text-nexus-text">{selected.name}</h2>
              <Badge dot>{selected.status}</Badge>
            </div>
            <p className="text-xs text-nexus-muted mt-1">
              Live health telemetry, status lifecycle, uptime probes, response latency, and error ratio.
            </p>
          </div>
          <button
            type="button"
            onClick={handleProbeSingle}
            className="h-9 px-3.5 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Probe Service
          </button>
        </div>

        {/* Metadata + Live Resource Bars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 divide-y divide-nexus-border/60 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-nexus-muted">Service ID</span>
              <strong className="font-mono text-nexus-accent">{selected.id}</strong>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-nexus-muted">Region &amp; Zone</span>
              <strong className="text-nexus-text">{selected.region} · {selected.zone}</strong>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-nexus-muted">Health Endpoint</span>
              <strong className="font-mono text-[11px] text-nexus-text truncate max-w-[240px] sm:max-w-[320px]">
                {selected.endpoint}
              </strong>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-nexus-muted">Node Capacity</span>
              <strong className="tabular-nums text-nexus-text">
                {selected.activeNodes} / {selected.totalNodes} active ({selNodePct.toFixed(1)}%)
              </strong>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-nexus-muted">Last Health Probe</span>
              <strong className="tabular-nums text-nexus-text">{selected.lastChecked}</strong>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Response Time</span>
                <strong className={`block font-display text-lg font-bold tabular-nums mt-1 ${selRtMeta.textCls}`}>
                  {selected.latencyMs} ms
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Uptime (Sim. 30d)</span>
                <strong className={`block font-display text-lg font-bold tabular-nums mt-1 ${selSla.met ? 'text-nexus-accent' : 'text-nexus-danger'}`}>
                  {selected.uptimePct.toFixed(2)}%
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Error Rate</span>
                <strong className={`block font-display text-lg font-bold tabular-nums mt-1 ${selErrMeta.textCls}`}>
                  {selected.errorRatePct.toFixed(2)}%
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Total Probes</span>
                <strong className="block font-display text-lg font-bold text-nexus-blue tabular-nums mt-1">
                  #{selected.checkCount}
                </strong>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-nexus-muted">CPU Utilization</span>
                  <strong className="text-nexus-text tabular-nums">{selected.cpuPct}%</strong>
                </div>
                <div className="h-1.5 rounded-full bg-nexus-raised overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${selected.cpuPct >= 80 ? 'bg-nexus-amber' : 'bg-nexus-blue'}`}
                    style={{ width: `${selected.cpuPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-nexus-muted">Memory Utilization</span>
                  <strong className="text-nexus-text tabular-nums">{selected.memPct}%</strong>
                </div>
                <div className="h-1.5 rounded-full bg-nexus-raised overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${selected.memPct >= 80 ? 'bg-nexus-amber' : 'bg-nexus-accent'}`}
                    style={{ width: `${selected.memPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STATUS LIFECYCLE & TRANSITION HISTORY */}
        <div className="pt-4 border-t border-nexus-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <div className="text-[10px] font-bold tracking-[1.8px] text-nexus-muted uppercase">
                STATUS LIFECYCLE
              </div>
              <div className="text-xs text-nexus-muted mt-0.5">
                Live state machine across Healthy, Degraded, and Down thresholds.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleLifecycleChange('Healthy')}
                className="h-8 px-2.5 rounded-lg bg-[#14251f] hover:brightness-110 border border-[#28453b] text-nexus-accent text-[11px] font-semibold transition"
              >
                Set Healthy
              </button>
              <button
                type="button"
                onClick={() => handleLifecycleChange('Degraded')}
                className="h-8 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-nexus-amber text-[11px] font-semibold transition"
              >
                Simulate Degraded
              </button>
              <button
                type="button"
                onClick={() => handleLifecycleChange('Down')}
                className="h-8 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger text-[11px] font-semibold transition"
              >
                Simulate Down
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
            {[
              { key: 'Healthy', desc: '<150 ms · <1% err · all nodes', activeCls: 'border-emerald-500/50 bg-emerald-500/15 text-nexus-accent', dot: 'bg-nexus-accent' },
              { key: 'Degraded', desc: '150–319 ms · 1–5% err / reduced nodes', activeCls: 'border-amber-500/50 bg-amber-500/15 text-nexus-amber', dot: 'bg-nexus-amber' },
              { key: 'Down', desc: '≥320 ms · ≥5% err / 0 nodes', activeCls: 'border-rose-500/50 bg-rose-500/15 text-nexus-danger', dot: 'bg-nexus-danger' },
            ].map((st) => {
              const isCur = selected.status === st.key;
              return (
                <div
                  key={st.key}
                  className={`rounded-xl border px-3 py-2.5 transition ${
                    isCur ? st.activeCls : 'border-nexus-border bg-nexus-raised/40 text-nexus-muted opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <span className={`w-2 h-2 rounded-full ${isCur ? st.dot : 'bg-slate-600'}`} />
                      {st.key}
                    </span>
                    {isCur && <span className="text-[9px] font-bold uppercase tracking-wider">Active</span>}
                  </div>
                  <div className="text-[10px] mt-1 opacity-85">{st.desc}</div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-nexus-raised/60 border border-nexus-border p-3">
            <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-nexus-muted mb-2">
              <span>Recent State Transitions</span>
              <span className="tabular-nums">{selected.statusHistory.length} events</span>
            </div>
            <div className="space-y-1.5 text-xs">
              {selected.statusHistory.slice(0, 4).map((ev, i) => (
                <div
                  key={`${ev.at}-${i}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-b border-nexus-border/50 last:border-b-0"
                >
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="font-mono text-[10px] text-nexus-muted tabular-nums">{ev.at}</span>
                    <span className="text-nexus-muted">{ev.from} →</span>
                    <Badge dot>{ev.to}</Badge>
                  </div>
                  <span className="text-[11px] text-nexus-muted">{ev.reason}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* UPTIME MONITORING & 30-PROBE STRIP */}
        <div className="pt-4 border-t border-nexus-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
            <div>
              <div className="text-[10px] font-bold tracking-[1.8px] text-nexus-muted uppercase">
                UPTIME MONITORING · SIMULATED
              </div>
              <div className="text-xs text-nexus-muted mt-0.5">
                Live session elapsed counter &amp; rolling 30-probe availability strip.
              </div>
            </div>
            <Badge variant={selSla.variant} dot>{selSla.label}</Badge>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3.5">
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Continuous Uptime</span>
              <strong className={`block font-mono text-xs sm:text-sm font-bold tabular-nums mt-1 ${selected.status === 'Down' ? 'text-nexus-danger' : 'text-nexus-accent'}`}>
                {selected.status === 'Down' ? '0m 00s (Offline)' : formatUptimeDuration(selected.uptimeSeconds)}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">SLA Target</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-text tabular-nums mt-1">
                {selected.slaTarget.toFixed(2)}%
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Downtime (Sim. 30d)</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-text tabular-nums mt-1">
                {formatDowntime(selected.downtimeMinutes30d)}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Healthy Probes (30p)</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-blue tabular-nums mt-1">
                {healthyProbes} / 30 ({Math.round((healthyProbes / 30) * 100)}%)
              </strong>
            </div>
          </div>

          <div className="rounded-xl bg-nexus-raised/60 border border-nexus-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] mb-2.5">
              <span className="font-bold tracking-wider uppercase text-nexus-muted">
                30-Probe History (~5m Sim. Window)
              </span>
              <span className="font-mono text-nexus-muted tabular-nums">
                {inspectedProbe
                  ? `Interval #${inspectedProbe.idx} · ${inspectedProbe.at} · ${inspectedProbe.status} (${inspectedProbe.latencyMs} ms · ${inspectedProbe.errorRatePct.toFixed(2)}% err)`
                  : 'Tap any bar to inspect interval'}
              </span>
            </div>
            <div className="grid gap-1 h-8 items-end" style={{ gridTemplateColumns: 'repeat(30, minmax(0, 1fr))' }}>
              {selected.uptimeHistory.map((pt) => {
                const barCls =
                  pt.status === 'Down'
                    ? 'bg-nexus-danger h-3.5'
                    : pt.status === 'Degraded'
                    ? 'bg-nexus-amber h-5'
                    : 'bg-nexus-accent h-8';
                return (
                  <button
                    key={pt.idx}
                    type="button"
                    onClick={() => setInspectedProbe(pt)}
                    onMouseEnter={() => setInspectedProbe(pt)}
                    aria-label={`Probe ${pt.idx}: ${pt.status}`}
                    className={`w-full rounded-sm opacity-85 hover:opacity-100 transition ${barCls}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* RESPONSE TIME MONITORING (RECHARTS) */}
        <div className="pt-4 border-t border-nexus-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
            <div>
              <div className="text-[10px] font-bold tracking-[1.8px] text-nexus-muted uppercase">
                RESPONSE TIME MONITORING
              </div>
              <div className="text-xs text-nexus-muted mt-0.5">
                Live latency percentiles, baseline variance, and 30-probe trend.
              </div>
            </div>
            <Badge variant={selRtMeta.variant} dot>{selRtMeta.label}</Badge>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3.5">
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Current Latency</span>
              <strong className={`block font-display text-sm sm:text-base font-bold tabular-nums mt-1 ${selRtMeta.textCls}`}>
                {selected.latencyMs} ms
              </strong>
              <span className="block text-[10px] font-mono text-nexus-muted mt-0.5">
                {rtDelta > 0 ? `+${rtDelta}` : rtDelta} ms vs {selected.baseLatency} ms base
              </span>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Rolling Avg (30p)</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-blue tabular-nums mt-1">
                {rtAvg} ms
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">P95 Latency</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-text tabular-nums mt-1">
                {rtP95} ms
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Min / Peak</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-text tabular-nums mt-1">
                {rtMin} / {rtPeak} ms
              </strong>
            </div>
          </div>

          <div className="rounded-xl bg-nexus-raised/60 border border-nexus-border p-3">
            <div className="h-[130px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={selected.uptimeHistory} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <XAxis dataKey="idx" hide />
                  <YAxis tick={{ fill: '#8b9ab0', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ProbeTooltip unit="ms" />} />
                  <ReferenceLine y={150} stroke="#e7b86c" strokeDasharray="3 3" />
                  <Bar dataKey="latencyMs" radius={[3, 3, 0, 0]}>
                    {selected.uptimeHistory.map((pt) => (
                      <Cell key={pt.idx} fill={getLatencyMeta(pt.latencyMs).color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* ERROR RATE MONITORING (RECHARTS) */}
        <div className="pt-4 border-t border-nexus-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
            <div>
              <div className="text-[10px] font-bold tracking-[1.8px] text-nexus-muted uppercase">
                ERROR RATE MONITORING
              </div>
              <div className="text-xs text-nexus-muted mt-0.5">
                Live failure ratio, spike detection, and rolling 30-probe error trend.
              </div>
            </div>
            <Badge variant={selErrMeta.variant} dot>{selErrMeta.label}</Badge>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3.5">
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Current Error Rate</span>
              <strong className={`block font-display text-sm sm:text-base font-bold tabular-nums mt-1 ${selErrMeta.textCls}`}>
                {selected.errorRatePct.toFixed(2)}%
              </strong>
              <span className="block text-[10px] font-mono text-nexus-muted mt-0.5">
                {errDelta > 0 ? `+${errDelta.toFixed(2)}` : errDelta.toFixed(2)} pp vs avg
              </span>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Rolling Avg (30p)</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-blue tabular-nums mt-1">
                {errAvg.toFixed(2)}%
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Peak Error Rate</span>
              <strong className="block font-display text-sm sm:text-base font-bold text-nexus-text tabular-nums mt-1">
                {errPeak.toFixed(2)}%
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
              <span className="block text-[10px] text-nexus-muted uppercase">Elevated Spikes</span>
              <strong className={`block font-display text-sm sm:text-base font-bold tabular-nums mt-1 ${errSpikes > 0 ? 'text-nexus-amber' : 'text-nexus-accent'}`}>
                {errSpikes} / 30 probes
              </strong>
            </div>
          </div>

          <div className="rounded-xl bg-nexus-raised/60 border border-nexus-border p-3">
            <div className="h-[130px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={selected.uptimeHistory} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <XAxis dataKey="idx" hide />
                  <YAxis tick={{ fill: '#8b9ab0', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ProbeTooltip unit="%" />} />
                  <ReferenceLine y={1} stroke="#e7b86c" strokeDasharray="3 3" />
                  <Bar dataKey="errorRatePct" radius={[3, 3, 0, 0]}>
                    {selected.uptimeHistory.map((pt) => (
                      <Cell key={pt.idx} fill={getErrorMeta(pt.errorRatePct).color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>
            
      {/* INCIDENT MANAGEMENT & WORKFLOW MODULE */}
      <IncidentModule services={services} selectedServiceId={selected.id} />
    </div>
  );
}
