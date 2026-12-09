import { useState, useMemo, useEffect } from 'react';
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
  Sparkles,
  Play,
  Power,
  Sliders,
  RefreshCw,
  CheckCircle2,
  Cpu,
  Activity,
  FileText,
  Save,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';

const INITIAL_MODELS = [
  {
    id: 'NXC-MOD-001',
    name: 'Nexus Language Core',
    provider: 'Northstar AI',
    version: '2.4.1',
    type: 'Language',
    status: 'Active',
    deployment: 'Production',
    description: 'General-purpose language model for platform workloads.',
    requests: 128450,
    responseTime: 168,
    latency: 142,
    success: 99.4,
    error: 0.6,
    utilization: 72,
    strategy: 'balanced',
  },
  {
    id: 'NXC-MOD-002',
    name: 'Nexus Vision Engine',
    provider: 'Google',
    version: '1.8.2',
    type: 'Vision',
    status: 'Active',
    deployment: 'Production',
    description: 'Image understanding and visual analysis workloads.',
    requests: 96420,
    responseTime: 214,
    latency: 186,
    success: 98.9,
    error: 1.1,
    utilization: 81,
    strategy: 'high-throughput',
  },
  {
    id: 'NXC-MOD-003',
    name: 'Claude Reasoning',
    provider: 'Anthropic',
    version: '3.2.0',
    type: 'Reasoning',
    status: 'Active',
    deployment: 'Production',
    description: 'Advanced reasoning and complex task processing.',
    requests: 87310,
    responseTime: 247,
    latency: 215,
    success: 99.1,
    error: 0.9,
    utilization: 64,
    strategy: 'balanced',
  },
  {
    id: 'NXC-MOD-004',
    name: 'GPT Intelligence',
    provider: 'OpenAI',
    version: '5.1.0',
    type: 'Language',
    status: 'Active',
    deployment: 'Staging',
    description: 'Language generation and intelligent task assistance.',
    requests: 112680,
    responseTime: 156,
    latency: 128,
    success: 99.7,
    error: 0.3,
    utilization: 76,
    strategy: 'low-latency',
  },
  {
    id: 'NXC-MOD-005',
    name: 'Nexus Embedding',
    provider: 'Northstar AI',
    version: '1.2.0',
    type: 'Embedding',
    status: 'Inactive',
    deployment: 'Development',
    description: 'Semantic vector representation for data retrieval.',
    requests: 45200,
    responseTime: 121,
    latency: 94,
    success: 97.8,
    error: 2.2,
    utilization: 0,
    strategy: 'high-throughput',
  },
  {
    id: 'NXC-MOD-006',
    name: 'Gemini Data Analyst',
    provider: 'Google',
    version: '2.0.1',
    type: 'Analytics',
    status: 'Inactive',
    deployment: 'Development',
    description: 'Structured data interpretation and analytical workloads.',
    requests: 38250,
    responseTime: 205,
    latency: 173,
    success: 98.2,
    error: 1.8,
    utilization: 0,
    strategy: 'balanced',
  },
];

const INITIAL_PROVIDERS = {
  'Northstar AI': 'Operational',
  Google: 'Operational',
  Anthropic: 'Operational',
  OpenAI: 'Operational',
};

const PROVIDER_CYCLE = ['Operational', 'Degraded', 'Outage'];
const clampVal = (val, min, max) => Math.min(max, Math.max(min, val));

function getAvailability(model, providers) {
  if (model.status !== 'Active') return 'Unavailable';
  const pStatus = providers[model.provider] || 'Unknown';
  if (pStatus === 'Outage' || pStatus === 'Unknown') return 'Unavailable';
  if (pStatus === 'Degraded' || model.deployment !== 'Production') return 'Limited';
  return 'Available';
}

function getModelHealthScore(model, providers) {
  const successScore = clampVal(Number(model.success) || 0, 0, 100);
  const responseTimeScore = clampVal(100 - ((Number(model.responseTime) || 0) / 500) * 100, 0, 100);
  const latencyScore = clampVal(100 - ((Number(model.latency) || 0) / 400) * 100, 0, 100);
  const errorScore = clampVal(100 - (Number(model.error) || 0) * 10, 0, 100);
  const avail = getAvailability(model, providers);
  const availFactor = avail === 'Available' ? 1 : avail === 'Limited' ? 0.75 : 0;
  const weighted =
    successScore * 0.5 +
    errorScore * 0.2 +
    latencyScore * 0.15 +
    responseTimeScore * 0.15;
  return weighted * availFactor;
}

function ModelTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="px-3 py-2 rounded-xl bg-[#1b2635] border border-nexus-border text-nexus-text text-xs shadow-xl">
      <div className="font-semibold text-nexus-accent mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="tabular-nums text-[11px]">
          {entry.name}: <strong>{entry.value} ms</strong>
        </div>
      ))}
    </div>
  );
}

export default function AIIntelligence() {
  const { showToast, accountPaused } = useNexus();

  const [models, setModels] = useState(INITIAL_MODELS);
  const [providers, setProviders] = useState(INITIAL_PROVIDERS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [deployFilter, setDeployFilter] = useState('all');

  const [selectedModelId, setSelectedModelId] = useState(INITIAL_MODELS[0].id);
  const [draftStrategy, setDraftStrategy] = useState(INITIAL_MODELS[0].strategy);
  const [draftDeployment, setDraftDeployment] = useState(INITIAL_MODELS[0].deployment);
  const [mgmtMessage, setMgmtMessage] = useState(`Selected model: ${INITIAL_MODELS[0].name}`);

  const [testPrompt, setTestPrompt] = useState('');
  const [testResult, setTestResult] = useState(null);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || models[0],
    [models, selectedModelId]
  );

  useEffect(() => {
    if (!selectedModel) return;
    setDraftStrategy(selectedModel.strategy);
    setDraftDeployment(selectedModel.deployment);
    setMgmtMessage(`Selected model: ${selectedModel.name}`);
  }, [selectedModelId, selectedModel?.name]);

  // 4 AI KPIs (exact weighted Model Health formula)
  const activeModels = models.filter((m) => m.status === 'Active');
  const inactiveCount = models.length - activeModels.length;
  const aggregateHealth = activeModels.length
    ? activeModels.reduce((sum, m) => sum + getModelHealthScore(m, providers), 0) /
      activeModels.length
    : 0;

  // Availability counts
  const availCounts = useMemo(() => {
    const counts = { Available: 0, Limited: 0, Unavailable: 0 };
    models.forEach((m) => {
      counts[getAvailability(m, providers)] += 1;
    });
    return counts;
  }, [models, providers]);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return models.filter((m) => {
      const text = `${m.name} ${m.id} ${m.provider} ${m.version} ${m.type} ${m.deployment}`.toLowerCase();
      const matchQ = !q || text.includes(q);
      const matchSt = statusFilter === 'all' || m.status === statusFilter;
      const matchProv = providerFilter === 'all' || m.provider === providerFilter;
      const matchDep = deployFilter === 'all' || m.deployment === deployFilter;
      return matchQ && matchSt && matchProv && matchDep;
    });
  }, [models, search, statusFilter, providerFilter, deployFilter]);

  const chartData = useMemo(
    () =>
      models.map((m) => ({
        name: m.name.replace('Nexus ', '').replace('Gemini ', ''),
        latency: m.latency,
        responseTime: m.responseTime,
      })),
    [models]
  );

  const guardPaused = () => {
    if (accountPaused) {
      showToast('Account is paused — reactivate to modify models', 'error');
      return true;
    }
    return false;
  };

  const handleToggleStatus = (model) => {
    if (guardPaused()) return;
    const nextStatus = model.status === 'Active' ? 'Inactive' : 'Active';
    setModels((prev) =>
      prev.map((m) =>
        m.id !== model.id
          ? m
          : {
              ...m,
              status: nextStatus,
              utilization: nextStatus === 'Inactive' ? 0 : m.utilization || 65,
            }
      )
    );
    setMgmtMessage(`${model.name} is now ${nextStatus}`);
    showToast(`${model.name} is now ${nextStatus}`);
  };

  const handleSaveModelConfig = () => {
    if (guardPaused()) return;
    setModels((prev) =>
      prev.map((m) =>
        m.id !== selectedModel.id
          ? m
          : { ...m, strategy: draftStrategy, deployment: draftDeployment }
      )
    );
    setMgmtMessage(`Configuration saved for ${selectedModel.name}`);
    showToast(`Configuration saved for ${selectedModel.name}`);
  };

  const handleBenchmarkAll = () => {
    setModels((prev) =>
      prev.map((m) => {
        if (m.status !== 'Active') return m;
        const delta = Math.round((Math.random() - 0.5) * 18);
        return {
          ...m,
          latency: Math.max(80, m.latency + delta),
          responseTime: Math.max(105, m.responseTime + delta),
          utilization: Math.min(94, Math.max(40, m.utilization + Math.round((Math.random() - 0.5) * 10))),
        };
      })
    );
    showToast('AI benchmark telemetry refreshed');
  };

  const handleBenchmarkSingle = (model) => {
    if (model.status !== 'Active') {
      showToast('Activate this model first to run a benchmark', 'error');
      return;
    }
    const delta = Math.round((Math.random() - 0.5) * 16);
    setModels((prev) =>
      prev.map((m) =>
        m.id !== model.id
          ? m
          : {
              ...m,
              latency: Math.max(75, m.latency + delta),
              responseTime: Math.max(100, m.responseTime + delta),
              utilization: Math.min(94, Math.max(42, m.utilization + Math.round((Math.random() - 0.5) * 8))),
            }
      )
    );
    showToast(`Benchmarked ${model.name}`);
  };

  // 3-state provider cycle: Operational -> Degraded -> Outage
  const handleCycleProvider = (providerName) => {
    if (guardPaused()) return;
    setProviders((prev) => {
      const idx = PROVIDER_CYCLE.indexOf(prev[providerName]);
      const next = PROVIDER_CYCLE[(idx + 1) % PROVIDER_CYCLE.length];
      showToast(`${providerName} status set to ${next}`);
      return { ...prev, [providerName]: next };
    });
  };

  const handleRunTestPrompt = (e) => {
    e.preventDefault();
    if (!selectedModel) return;
    if (selectedModel.status !== 'Active') {
      showToast('Activate this model first to run test inference', 'error');
      return;
    }
    const prompt = testPrompt.trim();
    if (!prompt) {
      showToast('Enter a test prompt first', 'error');
      return;
    }
    const simLatency = Math.max(75, selectedModel.latency + Math.round((Math.random() - 0.4) * 35));
    const simTokens = Math.floor(42 + Math.random() * 140);
    setTestResult({
      modelName: selectedModel.name,
      latency: simLatency,
      tokens: simTokens,
      output: `[${selectedModel.name} v${selectedModel.version} · ${selectedModel.strategy}] Processed "${prompt.slice(0, 60)}${prompt.length > 60 ? '...' : ''}" cleanly with ${selectedModel.success}% confidence.`,
      at: new Date().toLocaleTimeString(),
    });
    setModels((prev) =>
      prev.map((m) => (m.id !== selectedModel.id ? m : { ...m, requests: m.requests + 1 }))
    );
    if (document.activeElement) document.activeElement.blur();
    showToast(`Inference completed in ${simLatency} ms`);
  };

  const selectedAvailability = getAvailability(selectedModel, providers);
  const selectedProviderStatus = providers[selectedModel.provider] || 'Operational';

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              MODEL OPERATIONS
            </span>
            <Badge variant="info">Model Governance</Badge>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            AI Intelligence
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-xl">
            Monitor AI models, evaluate performance and manage deployment operations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBenchmarkAll}
          className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Run Benchmark
        </button>
      </div>

      {/* ENVIRONMENT BANNER */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-base text-nexus-text">
            AI Models Overview
          </h2>
          <p className="text-xs text-nexus-muted mt-0.5">
            Monitor model availability, performance and deployment activity.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 text-xs text-nexus-muted">
          <span className="w-2 h-2 rounded-full bg-nexus-accent shadow-[0_0_10px_rgba(83,229,194,0.5)]" />
          Model environment active
        </span>
      </div>

      {/* 4 AI KPIS (CONSISTENT SINGLE-COLUMN MOBILE STACK) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Total Models</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {models.length}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Registered models</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Active Models</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {activeModels.length}
          </div>
          <div className="text-[11px] text-nexus-accent mt-2">Currently active</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Inactive Models</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-amber tabular-nums mt-2">
            {inactiveCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Not serving requests</div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted">Model Health</div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {aggregateHealth.toFixed(1)}%
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Aggregate health score</div>
        </article>
      </div>

      {/* AVAILABILITY MONITORING + 3-STATE PROVIDER MONITOR */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg space-y-5">
        <div>
          <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
            AVAILABILITY MONITORING
          </div>
          <h2 className="font-display font-bold text-base text-nexus-text mt-1 mb-4">
            Model Availability
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between">
              <span className="text-xs font-medium text-nexus-muted">Available</span>
              <strong className="font-display text-2xl font-bold text-nexus-accent tabular-nums">
                {availCounts.Available}
              </strong>
            </div>
            <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between">
              <span className="text-xs font-medium text-nexus-muted">Limited</span>
              <strong className="font-display text-2xl font-bold text-nexus-amber tabular-nums">
                {availCounts.Limited}
              </strong>
            </div>
            <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between">
              <span className="text-xs font-medium text-nexus-muted">Unavailable</span>
              <strong className="font-display text-2xl font-bold text-nexus-danger tabular-nums">
                {availCounts.Unavailable}
              </strong>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-nexus-border">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-nexus-text">
              Provider Availability Monitor
            </span>
            <span className="text-[11px] text-nexus-muted">
              Simulated · Tap provider to cycle Operational / Degraded / Outage
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Object.entries(providers).map(([name, status]) => (
              <button
                key={name}
                type="button"
                onClick={() => handleCycleProvider(name)}
                className="p-3.5 rounded-xl bg-nexus-raised hover:bg-[#1a2535] border border-nexus-border text-left flex items-center justify-between gap-2 transition"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-nexus-text truncate">{name}</div>
                  <div className="text-[10px] text-nexus-muted mt-0.5">
                    {models.filter((m) => m.provider === name).length} registered models
                  </div>
                </div>
                <Badge dot>{status}</Badge>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MODEL REGISTRY (FILTERS + 8-COLUMN TABLE) */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              MODEL CATALOG
            </div>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-nexus-accent" />
              Model Registry
            </h2>
          </div>
          <Badge variant="neutral">
            {filteredModels.length} of {models.length} models
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search models, ID or provider..."
            className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
          />
          <select
            aria-label="Filter by model status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
          >
            <option value="all">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select
            aria-label="Filter by provider"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
          >
            <option value="all">All providers</option>
            <option value="Northstar AI">Northstar AI</option>
            <option value="Google">Google</option>
            <option value="Anthropic">Anthropic</option>
            <option value="OpenAI">OpenAI</option>
          </select>
          <select
            aria-label="Filter by deployment"
            value={deployFilter}
            onChange={(e) => setDeployFilter(e.target.value)}
            className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
          >
            <option value="all">All deployments</option>
            <option value="Production">Production</option>
            <option value="Staging">Staging</option>
            <option value="Development">Development</option>
          </select>
        </div>

        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full min-w-[760px] text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-white/[0.02] border-y border-nexus-border text-[11px] font-semibold uppercase tracking-wider text-nexus-muted">
                <th className="px-3.5 py-3">Model</th>
                <th className="px-3.5 py-3">Model ID</th>
                <th className="px-3.5 py-3">Provider</th>
                <th className="px-3.5 py-3">Version</th>
                <th className="px-3.5 py-3">Type</th>
                <th className="px-3.5 py-3">Status</th>
                <th className="px-3.5 py-3">Availability</th>
                <th className="px-3.5 py-3">Deployment</th>
              </tr>
            </thead>
            <tbody>
              {filteredModels.length ? (
                filteredModels.map((m) => {
                  const isSelected = m.id === selectedModel.id;
                  const avail = getAvailability(m, providers);
                  return (
                    <tr
                      key={m.id}
                      onClick={() => {
                        setSelectedModelId(m.id);
                        setTestResult(null);
                      }}
                      className={`border-b border-nexus-border/70 last:border-b-0 cursor-pointer ${
                        isSelected
                          ? 'bg-nexus-accent/10 border-l-2 border-l-nexus-accent'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="px-3.5 py-3.5 font-semibold text-nexus-text whitespace-nowrap">
                        {m.name}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono text-xs text-nexus-accent whitespace-nowrap">
                        {m.id}
                      </td>
                      <td className="px-3.5 py-3.5 text-nexus-muted whitespace-nowrap">
                        {m.provider}
                      </td>
                      <td className="px-3.5 py-3.5 tabular-nums text-nexus-muted whitespace-nowrap">
                        {m.version}
                      </td>
                      <td className="px-3.5 py-3.5 text-nexus-muted whitespace-nowrap">
                        {m.type}
                      </td>
                      <td className="px-3.5 py-3.5">
                        <Badge dot>{m.status}</Badge>
                      </td>
                      <td className="px-3.5 py-3.5">
                        <Badge>{avail}</Badge>
                      </td>
                      <td className="px-3.5 py-3.5 text-nexus-text whitespace-nowrap">
                        {m.deployment}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-nexus-muted text-xs">
                    No AI models match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-nexus-muted">
          <span>
            {filteredModels.length} of {models.length} models
          </span>
          <span>Tap any model row to inspect &amp; manage below</span>
        </div>
      </div>

      {/* 2-COLUMN WORKSPACE: PANEL 1 (MODEL DETAILS) + PANEL 2 (MODEL PERFORMANCE) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* PANEL 1: MODEL DETAILS */}
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                MODEL INSPECTION
              </div>
              <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
                <FileText className="w-4 h-4 text-nexus-accent" />
                Model Details
              </h2>
            </div>
            <Badge dot>{selectedModel.status}</Badge>
          </div>

          <div className="p-4 rounded-xl bg-nexus-raised border border-nexus-border">
            <h3 className="font-display font-bold text-base text-nexus-text">
              {selectedModel.name}
            </h3>
            <p className="text-xs text-nexus-muted mt-1 leading-relaxed">
              {selectedModel.description}
            </p>
          </div>

          <div className="divide-y divide-nexus-border/60 text-xs">
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-nexus-muted">Model ID</span>
              <strong className="font-mono text-nexus-accent">{selectedModel.id}</strong>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-nexus-muted">Provider</span>
              <strong className="text-nexus-text">
                {selectedModel.provider} ({selectedProviderStatus})
              </strong>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-nexus-muted">Version</span>
              <strong className="text-nexus-text tabular-nums">{selectedModel.version}</strong>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-nexus-muted">Model Type</span>
              <strong className="text-nexus-text">{selectedModel.type}</strong>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-nexus-muted">Deployment</span>
              <strong className="text-nexus-text">{selectedModel.deployment}</strong>
            </div>
            <div className="py-2.5 flex justify-between gap-3 items-center">
              <span className="text-nexus-muted">Availability</span>
              <Badge>{selectedAvailability}</Badge>
            </div>
          </div>
        </section>

        {/* PANEL 2: MODEL PERFORMANCE */}
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                  LIVE SIMULATION
                </div>
                <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-nexus-blue" />
                  Model Performance
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleBenchmarkSingle(selectedModel)}
                className="h-9 px-3 rounded-xl bg-nexus-raised hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-xs inline-flex items-center gap-1.5 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Benchmark
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[11px] text-nexus-muted">Requests</span>
                <strong className="block font-display text-lg font-bold text-nexus-text tabular-nums mt-1">
                  {selectedModel.requests.toLocaleString('en-US')}
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[11px] text-nexus-muted">Avg. Response Time</span>
                <strong className="block font-display text-lg font-bold text-nexus-text tabular-nums mt-1">
                  {selectedModel.responseTime} ms
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[11px] text-nexus-muted">Avg. Latency</span>
                <strong className="block font-display text-lg font-bold text-nexus-blue tabular-nums mt-1">
                  {selectedModel.latency} ms
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="text-[11px] text-nexus-muted">Success Rate</span>
                <strong className="block font-display text-lg font-bold text-nexus-accent tabular-nums mt-1">
                  {selectedModel.success.toFixed(1)}%
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border sm:col-span-2">
                <span className="text-[11px] text-nexus-muted">Error Rate</span>
                <strong className="block font-display text-lg font-bold text-nexus-danger tabular-nums mt-1">
                  {selectedModel.error.toFixed(1)}%
                </strong>
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="text-nexus-muted flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-nexus-accent" />
                Resource Utilization
              </span>
              <strong className="text-nexus-accent tabular-nums">
                {selectedModel.utilization}%
              </strong>
            </div>
            <div className="h-2 rounded-full bg-nexus-raised overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  selectedModel.utilization >= 80 ? 'bg-nexus-amber' : 'bg-nexus-accent'
                }`}
                style={{ width: `${selectedModel.utilization}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* CROSS-MODEL PERFORMANCE CHART (RECHARTS UPGRADE) */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display font-bold text-sm text-nexus-text">
              Cross-Model Latency vs. Response Time (ms)
            </h2>
            <p className="text-[11px] text-nexus-muted mt-0.5">
              Live comparison across all registered models
            </p>
          </div>
          <Badge variant="info">Recharts</Badge>
        </div>
        <div className="h-[220px] w-full">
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
              />
              <Tooltip content={<ModelTooltip />} cursor={{ fill: 'rgba(83, 229, 194, 0.06)' }} />
              <Bar dataKey="latency" name="Latency" fill="#53e5c2" radius={[4, 4, 0, 0]} />
              <Bar dataKey="responseTime" name="Response Time" fill="#7c9cff" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* PANEL 3: MODEL MANAGEMENT */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg space-y-5">
        <div className="pb-3.5 border-b border-nexus-border">
          <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
            MODEL CONTROL
          </div>
          <h2 className="font-display font-bold text-base text-nexus-text mt-1 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-nexus-purple" />
            Model Management · {selectedModel.name}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label htmlFor="aiModelStrategy" className="block text-nexus-muted font-semibold mb-1.5">
              Inference Strategy
            </label>
            <select
              id="aiModelStrategy"
              value={draftStrategy}
              onChange={(e) => setDraftStrategy(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="balanced">Balanced</option>
              <option value="low-latency">Low Latency</option>
              <option value="high-throughput">High Throughput</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="aiModelDeploymentTarget"
              className="block text-nexus-muted font-semibold mb-1.5"
            >
              Deployment Target
            </label>
            <select
              id="aiModelDeploymentTarget"
              value={draftDeployment}
              onChange={(e) => setDraftDeployment(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="Production">Production</option>
              <option value="Staging">Staging</option>
              <option value="Development">Development</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleToggleStatus(selectedModel)}
            className={`h-10 px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              selectedModel.status === 'Active'
                ? 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border text-nexus-text'
                : 'bg-[#14251f] hover:brightness-110 border-[#28453b] text-nexus-accent'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {selectedModel.status === 'Active' ? 'Deactivate Model' : 'Activate Model'}
          </button>

          <button
            type="button"
            onClick={handleSaveModelConfig}
            className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Configuration
          </button>

          <span className="text-xs text-nexus-accent" aria-live="polite">
            {mgmtMessage}
          </span>
        </div>

        {/* LIVE INFERENCE TEST PLAYGROUND (FIXED FULL-HEIGHT MOBILE INPUT) */}
        <form onSubmit={handleRunTestPrompt} className="pt-4 border-t border-nexus-border space-y-2.5">
          <label htmlFor="testPromptInput" className="block text-xs text-nexus-muted font-semibold">
            Live Inference Test Playground ({selectedModel.name})
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="testPromptInput"
              type="text"
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="Enter a test prompt (e.g. Summarize EU latency spikes)..."
              className="w-full sm:flex-1 h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
            />
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition"
            >
              <Play className="w-3.5 h-3.5" />
              Run Test
            </button>
          </div>
        </form>

        {testResult && (
          <div className="p-3.5 rounded-xl bg-[#14251f] border border-[#28453b] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-nexus-accent font-semibold">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Inference Verified · {testResult.modelName}
              </span>
              <span className="font-mono tabular-nums">
                {testResult.latency} ms · {testResult.tokens} tokens · {testResult.at}
              </span>
            </div>
            <p className="text-xs text-nexus-text leading-relaxed">{testResult.output}</p>
          </div>
        )}
      </section>
    </div>
  );
}
