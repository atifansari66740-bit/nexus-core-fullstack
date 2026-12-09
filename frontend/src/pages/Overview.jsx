import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  RefreshCw,
  ArrowUpRight,
  Server,
  Sparkles,
  Terminal,
  AlertTriangle,
  Activity,
  Hexagon,
  Waves,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import {
  OVERVIEW_RANGES,
  INITIAL_INFRA_SERVICES,
  INITIAL_INCIDENTS,
  INITIAL_AI_MODELS,
  INITIAL_PROVIDER_STATUS,
  INITIAL_API_LOGS,
} from '../data/nexusData';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="px-3 py-2 rounded-xl bg-[#1b2635] border border-nexus-border text-nexus-text text-xs shadow-xl">
      <div className="font-semibold text-nexus-accent">{label}</div>
      <div className="tabular-nums mt-0.5">
        {Number(payload[0].value).toLocaleString('en-US')} events
      </div>
    </div>
  );
}

function makeActivityItems() {
  const code = () => Math.random().toString(36).substring(2, 7).toUpperCase();
  return [
    {
      id: 1,
      icon: ArrowUpRight,
      title: 'Pipeline batch completed',
      meta: `PIPE-${code()} · Analytics ingestion`,
      ago: `${Math.floor(1 + Math.random() * 3)} min ago`,
    },
    {
      id: 2,
      icon: Sparkles,
      title: 'Model evaluation recorded',
      meta: `MOD-${code()} · Model evaluation`,
      ago: `${Math.floor(5 + Math.random() * 5)} min ago`,
    },
    {
      id: 3,
      icon: Hexagon,
      title: 'Regional health check completed',
      meta: `REG-${code()} · Service status check`,
      ago: `${Math.floor(11 + Math.random() * 7)} min ago`,
    },
    {
      id: 4,
      icon: Waves,
      title: 'API event ingested',
      meta: `EVT-${code()} · Gateway request record`,
      ago: `${Math.floor(19 + Math.random() * 11)} min ago`,
    },
  ];
}

export default function Overview() {
  const { timeRange, setTimeRange, showToast } = useNexus();
  const navigate = useNavigate();

  const [jitter, setJitter] = useState(1);
  const [updatedLabel, setUpdatedLabel] = useState('Sample metrics');
  const [recentActivities, setRecentActivities] = useState(() => makeActivityItems());
  const [healthFilter, setHealthFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');

  const baseRange = OVERVIEW_RANGES[timeRange] || OVERVIEW_RANGES['24h'];

  const chartData = useMemo(
    () =>
      baseRange.labels.map((label, idx) => ({
        name: label,
        events: Math.round(baseRange.counts[idx] * jitter),
      })),
    [baseRange, jitter]
  );

  const handleRefresh = () => {
    const nextFactor = 0.94 + Math.random() * 0.12;
    setJitter(nextFactor);
    setRecentActivities(makeActivityItems());
    setUpdatedLabel(`Updated at ${new Date().toLocaleTimeString()}`);
    showToast('Platform telemetry refreshed');
  };

  // Consolidated summaries
  const healthySvc = INITIAL_INFRA_SERVICES.filter((s) => s.status === 'Healthy').length;
  const degradedSvc = INITIAL_INFRA_SERVICES.filter((s) => s.status === 'Degraded').length;
  const downSvc = INITIAL_INFRA_SERVICES.filter((s) => s.status === 'Down').length;
  const activeNodes = INITIAL_INFRA_SERVICES.reduce((a, s) => a + s.activeNodes, 0);
  const totalNodes = INITIAL_INFRA_SERVICES.reduce((a, s) => a + s.totalNodes, 0);
  const avgCpu = Math.round(
    INITIAL_INFRA_SERVICES.reduce((a, s) => a + s.cpuPct, 0) / INITIAL_INFRA_SERVICES.length
  );
  const avgMem = Math.round(
    INITIAL_INFRA_SERVICES.reduce((a, s) => a + s.memPct, 0) / INITIAL_INFRA_SERVICES.length
  );

  const activeModels = INITIAL_AI_MODELS.filter((m) => m.status === 'Active');
  const okApi = INITIAL_API_LOGS.filter((l) => l.status < 300).length;
  const failApi = INITIAL_API_LOGS.length - okApi;
  const avgApiLat = Math.round(
    INITIAL_API_LOGS.reduce((a, l) => a + l.latency, 0) / INITIAL_API_LOGS.length
  );

  const activeIncidents = INITIAL_INCIDENTS.filter((i) => i.status !== 'Resolved');
  const resolvedIncidents = INITIAL_INCIDENTS.length - activeIncidents.length;

  const filteredServices = INITIAL_INFRA_SERVICES.filter(
    (s) => healthFilter === 'all' || s.status === healthFilter
  );

  const operationalFeed = [
    {
      id: 'EV-1',
      source: 'incident',
      tag: 'Incident · INC-1004',
      title: 'Elevated query latency on Analytics Engine APAC',
      detail: 'Singapore read replica latency at 184 ms (11/12 active nodes).',
      time: '8 mins ago',
    },
    {
      id: 'EV-2',
      source: 'api',
      tag: 'API Gateway',
      title: 'POST /v1/inference/chat · HTTP 503',
      detail: 'REQ-1046 · Client: edge-worker-eu · Latency: 284 ms',
      time: '19 mins ago',
    },
    {
      id: 'EV-3',
      source: 'ai',
      tag: 'AI Model · NXC-MOD-002',
      title: 'Nexus Vision Engine utilization at 81%',
      detail: 'Google · Production deployment · 214 ms avg response',
      time: '34 mins ago',
    },
    {
      id: 'EV-4',
      source: 'infra',
      tag: 'Infrastructure',
      title: 'Inference Cluster EU-West · 24/24 nodes Healthy',
      detail: 'Latency: 42 ms · Uptime: 99.99% · Error rate: 0.08%',
      time: '45 mins ago',
    },
  ].filter((ev) => eventFilter === 'all' || ev.source === eventFilter);

  const workloads = [
    { name: 'Inference cluster', pct: Math.min(95, Math.round(72 * jitter)), bar: 'bg-nexus-blue' },
    { name: 'Data pipelines', pct: Math.min(95, Math.round(58 * jitter)), bar: 'bg-nexus-accent' },
    { name: 'API gateway', pct: Math.min(95, Math.round(41 * jitter)), bar: 'bg-nexus-purple' },
    { name: 'Analytics engine', pct: Math.min(95, Math.round(86 * jitter)), bar: 'bg-nexus-amber' },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div>
          <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
            EXECUTIVE WORKSPACE
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Command Center
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-xl">
            A unified view of platform activity, operational metrics and infrastructure indicators.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5 flex-1 sm:flex-none">
            <label htmlFor="timeRangeSelect" className="text-[11px] font-semibold text-nexus-muted">
              Time range
            </label>
            <select
              id="timeRangeSelect"
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="nexus-select h-10 min-w-[155px] px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs font-medium focus:outline-none focus:border-nexus-accent"
            >
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh data
          </button>
        </div>
      </div>

      {/* PLATFORM OVERVIEW SUBHEADER */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display font-bold text-[15px] text-nexus-text">Platform overview</h2>
        <span className="text-[11px] text-nexus-muted">{updatedLabel}</span>
      </div>

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-gradient-to-br from-[#111925] to-[#0e141e] border border-nexus-border hover:border-[#3b4a60] p-5 transition">
          <div className="text-xs text-nexus-muted">Processed events</div>
          <div className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-nexus-text tabular-nums mt-3 mb-2">
            {(baseRange.eventsM * jitter).toFixed(2)}M
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-nexus-accent font-semibold">↗ {baseRange.eventsTrend}</span>
            <span className="text-nexus-muted">vs. prior period</span>
          </div>
          <div className="h-1 mt-4 rounded-full bg-[#263343] overflow-hidden">
            <div className="h-full bg-nexus-accent rounded-full" style={{ width: '78%' }} />
          </div>
        </article>

        <article className="rounded-2xl bg-gradient-to-br from-[#111925] to-[#0e141e] border border-nexus-border hover:border-[#3b4a60] p-5 transition">
          <div className="text-xs text-nexus-muted">API success rate</div>
          <div className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-nexus-text tabular-nums mt-3 mb-2">
            {baseRange.successRate}%
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-nexus-accent font-semibold">Within target</span>
            <span className="text-nexus-muted">SLO target</span>
          </div>
          <div className="h-1 mt-4 rounded-full bg-[#263343] overflow-hidden">
            <div className="h-full bg-nexus-accent rounded-full" style={{ width: '99%' }} />
          </div>
        </article>

        <article className="rounded-2xl bg-gradient-to-br from-[#111925] to-[#0e141e] border border-nexus-border hover:border-[#3b4a60] p-5 transition">
          <div className="text-xs text-nexus-muted">Median latency</div>
          <div className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-nexus-text tabular-nums mt-3 mb-2">
            {Math.round(baseRange.latency * jitter)} ms
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-nexus-accent font-semibold">−{baseRange.latencyTrend}</span>
            <span className="text-nexus-muted">vs. prior period</span>
          </div>
          <div className="h-1 mt-4 rounded-full bg-[#263343] overflow-hidden">
            <div className="h-full bg-nexus-accent rounded-full" style={{ width: '42%' }} />
          </div>
        </article>

        <article className="rounded-2xl bg-gradient-to-br from-[#111925] to-[#0e141e] border border-nexus-border hover:border-[#3b4a60] p-5 transition">
          <div className="text-xs text-nexus-muted">Active workloads</div>
          <div className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-nexus-text tabular-nums mt-3 mb-2">
            {baseRange.workloads}
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-nexus-blue font-semibold">● 12 regions</span>
            <span className="text-nexus-muted">Sample data</span>
          </div>
          <div className="h-1 mt-4 rounded-full bg-[#263343] overflow-hidden">
            <div className="h-full bg-nexus-blue rounded-full" style={{ width: '64%' }} />
          </div>
        </article>
      </div>

      {/* LOWER GRID: RECHARTS EVENT THROUGHPUT + WORKLOAD UTILIZATION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 xl:col-span-8 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-bold text-sm text-nexus-text">Event throughput</h3>
              <p className="text-[11px] text-nexus-muted mt-0.5">
                Interactive Recharts telemetry (tap or hover bars)
              </p>
            </div>
            <Badge variant="success">Recharts Live</Badge>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#273142" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#8b9ab0', fontSize: 10 }}
                  axisLine={{ stroke: '#273142' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8b9ab0', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : `${Math.round(v / 1000)}k`
                  }
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(83, 229, 194, 0.08)' }} />
                <Bar dataKey="events" fill="#53e5c2" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg flex flex-col justify-between">
          <div className="mb-5">
            <h3 className="font-display font-bold text-sm text-nexus-text">Workload utilization</h3>
            <p className="text-[11px] text-nexus-muted mt-0.5">Resource allocation overview</p>
          </div>

          <div className="space-y-5 my-auto">
            {workloads.map((w) => (
              <div key={w.name}>
                <div className="flex justify-between text-xs mb-2">
                  <span className="text-nexus-text font-medium">{w.name}</span>
                  <span className="text-nexus-muted tabular-nums">{w.pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#253041] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${w.bar}`}
                    style={{ width: `${w.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* RECENT PLATFORM ACTIVITY */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display font-bold text-sm text-nexus-text">
              Recent platform activity
            </h3>
            <p className="text-[11px] text-nexus-muted mt-0.5">Recent platform events</p>
          </div>
          <span className="text-[11px] text-nexus-muted">Last 4 events</span>
        </div>

        <div className="divide-y divide-[#202a38]">
          {recentActivities.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.id} className="flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-1">
                <div className="w-8 h-8 rounded-lg bg-[#172a2a] text-nexus-accent flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <strong className="block text-xs font-semibold text-nexus-text">
                    {item.title}
                  </strong>
                  <p className="text-[11px] text-nexus-muted mt-0.5 font-mono">{item.meta}</p>
                </div>
                <span className="text-[10px] text-nexus-muted whitespace-nowrap tabular-nums">
                  {item.ago}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* CONSOLIDATED OPERATIONAL COMMAND VIEW */}
      <section className="pt-6 border-t border-nexus-border space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                CONSOLIDATED OPERATIONS
              </span>
              <Badge variant="success">Live Synced</Badge>
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-nexus-text mt-1">
              Operational Command View
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Unified summary across Infrastructure, AI Intelligence, API Gateway, and Incidents.
            </p>
          </div>
        </div>

        {/* 3 SUMMARY CARDS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[1.6px] text-nexus-accent uppercase">
                  <Server className="w-3.5 h-3.5" /> INFRASTRUCTURE
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/infrastructure')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-nexus-muted hover:text-nexus-accent transition"
                >
                  Open <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="font-display font-bold text-2xl text-nexus-text tabular-nums mt-2">
                {healthySvc} / {INITIAL_INFRA_SERVICES.length} Healthy
              </div>
              <div className="text-xs text-nexus-muted mt-1">
                {degradedSvc} degraded monitored across regional clusters
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-nexus-border/70 text-xs">
              <div className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Nodes Online</span>
                <strong className="block font-mono text-xs text-nexus-text tabular-nums mt-0.5">
                  {activeNodes} / {totalNodes}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Avg CPU / Mem</span>
                <strong className="block font-mono text-xs text-nexus-accent tabular-nums mt-0.5">
                  {avgCpu}% / {avgMem}%
                </strong>
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[1.6px] text-nexus-blue uppercase">
                  <Sparkles className="w-3.5 h-3.5" /> AI INTELLIGENCE
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/ai')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-nexus-muted hover:text-nexus-accent transition"
                >
                  Open <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="font-display font-bold text-2xl text-nexus-text tabular-nums mt-2">
                98.6% Health
              </div>
              <div className="text-xs text-nexus-muted mt-1">
                {activeModels.length} active · {INITIAL_AI_MODELS.length - activeModels.length} inactive of {INITIAL_AI_MODELS.length} models
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-nexus-border/70 text-xs">
              <div className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Available</span>
                <strong className="block font-mono text-xs text-nexus-accent tabular-nums mt-0.5">
                  3 Production
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Providers Up</span>
                <strong className="block font-mono text-xs text-nexus-text tabular-nums mt-0.5">
                  {Object.keys(INITIAL_PROVIDER_STATUS).length} / 4 Operational
                </strong>
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[1.6px] text-nexus-purple uppercase">
                  <Terminal className="w-3.5 h-3.5" /> API &amp; GATEWAY
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/logs')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-nexus-muted hover:text-nexus-accent transition"
                >
                  Open <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="font-display font-bold text-2xl text-nexus-text tabular-nums mt-2">
                {((okApi / INITIAL_API_LOGS.length) * 100).toFixed(1)}% Success
              </div>
              <div className="text-xs text-nexus-muted mt-1">
                {okApi} of {INITIAL_API_LOGS.length} recorded requests returned 2xx
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-nexus-border/70 text-xs">
              <div className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Failed (4xx/5xx)</span>
                <strong className="block font-mono text-xs text-nexus-danger tabular-nums mt-0.5">
                  {failApi} errors
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Avg Latency</span>
                <strong className="block font-mono text-xs text-nexus-blue tabular-nums mt-0.5">
                  {avgApiLat} ms
                </strong>
              </div>
            </div>
          </article>
        </div>

        {/* SERVICE HEALTH + INCIDENTS */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <article className="xl:col-span-7 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display font-bold text-sm text-nexus-text">
                  Consolidated Service Health
                </h3>
                <p className="text-[11px] text-nexus-muted mt-0.5">
                  Filter live status across all regional clusters
                </p>
              </div>
              <Badge variant="warning" dot>
                {degradedSvc} Degraded · {downSvc} Down
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mb-4">
              {['all', 'Healthy', 'Degraded', 'Down'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHealthFilter(st)}
                  className={`h-7 px-3 rounded-lg border text-[11px] font-semibold transition ${
                    healthFilter === st
                      ? 'border-nexus-accent/50 bg-nexus-accent/15 text-nexus-accent'
                      : 'border-nexus-border bg-nexus-raised text-nexus-muted hover:text-nexus-text'
                  }`}
                >
                  {st === 'all' ? 'All Services' : st}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredServices.length ? (
                filteredServices.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => navigate('/infrastructure')}
                    className="w-full text-left p-3 rounded-xl bg-nexus-raised hover:bg-[#1a2535] border border-nexus-border hover:border-nexus-accent/45 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-nexus-text truncate">{s.name}</div>
                        <div className="text-[10px] font-mono text-nexus-muted mt-0.5">
                          {s.region} · {s.activeNodes}/{s.totalNodes} nodes
                        </div>
                      </div>
                      <Badge dot>{s.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-nexus-border/50 text-[10px] font-mono text-nexus-muted tabular-nums">
                      <span>{s.latencyMs} ms</span>
                      <span>{s.uptimePct.toFixed(2)}% up</span>
                      <span>{s.errorRatePct.toFixed(2)}% err</span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="sm:col-span-2 p-5 rounded-xl bg-nexus-raised/50 border border-nexus-border text-center text-xs text-nexus-muted">
                  No services currently in {healthFilter} state.
                </div>
              )}
            </div>
          </article>

          <article className="xl:col-span-5 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display font-bold text-sm text-nexus-text flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-nexus-amber" />
                    Consolidated Incident Summary
                  </h3>
                  <p className="text-[11px] text-nexus-muted mt-0.5">
                    Active queue &amp; resolution status
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/infrastructure')}
                  className="text-[11px] font-semibold text-nexus-accent hover:underline"
                >
                  Workflow →
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mb-4">
                <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Total</span>
                  <strong className="block font-display text-xl font-bold text-nexus-text tabular-nums mt-0.5">
                    {INITIAL_INCIDENTS.length}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Active</span>
                  <strong className="block font-display text-xl font-bold text-nexus-amber tabular-nums mt-0.5">
                    {activeIncidents.length}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                  <span className="block text-[10px] text-nexus-muted uppercase">Resolved</span>
                  <strong className="block font-display text-xl font-bold text-nexus-accent tabular-nums mt-0.5">
                    {resolvedIncidents}
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                {activeIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => navigate('/infrastructure')}
                    className="w-full text-left p-3 rounded-xl bg-nexus-raised hover:bg-[#1a2535] border border-nexus-border transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-nexus-accent">
                        {inc.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge>{inc.severity}</Badge>
                        <Badge dot>{inc.status}</Badge>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-nexus-text mt-1.5 truncate">
                      {inc.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </article>
        </div>

        {/* OPERATIONAL EVENTS FEED */}
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
            <div>
              <h3 className="font-display font-bold text-sm text-nexus-text flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-nexus-accent" />
                Operational Events Feed
              </h3>
              <p className="text-[11px] text-nexus-muted mt-0.5">
                Unified telemetry stream across Infrastructure, Incidents, API &amp; AI
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'infra', label: 'Infrastructure' },
                { id: 'incident', label: 'Incidents' },
                { id: 'api', label: 'API Logs' },
                { id: 'ai', label: 'AI Models' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEventFilter(tab.id)}
                  className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition ${
                    eventFilter === tab.id
                      ? 'border-nexus-accent/50 bg-nexus-accent/15 text-nexus-accent'
                      : 'border-nexus-border bg-nexus-raised text-nexus-muted hover:text-nexus-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {operationalFeed.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl bg-nexus-raised border border-nexus-border text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="info">{ev.tag}</Badge>
                  <span className="font-mono text-[10px] text-nexus-muted">{ev.time}</span>
                </div>
                <div className="font-semibold text-nexus-text mt-1.5">{ev.title}</div>
                <p className="text-[11px] text-nexus-muted mt-1">{ev.detail}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
