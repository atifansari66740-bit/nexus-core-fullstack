import { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import { OVERVIEW_RANGES, INITIAL_DATA_RECORDS } from '../data/nexusData';

function computeDistribution(records, field) {
  const counts = {};
  records.forEach((r) => {
    counts[r[field]] = (counts[r[field]] || 0) + 1;
  });
  const total = records.length || 1;
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      pct: ((count / total) * 100).toFixed(1),
    }));
}

const COMPARATIVE_DATA = {
  '24h': { ev: '+6.42%', sc: '+0.02 pp', lt: '−4.18%', label: 'previous 24-hour period' },
  '7d': { ev: '+12.84%', sc: '+0.04 pp', lt: '−7.65%', label: 'previous 7-day period' },
  '30d': { ev: '+18.15%', sc: '+0.03 pp', lt: '−6.10%', label: 'previous 30-day period' },
  '90d': { ev: '+22.50%', sc: '+0.05 pp', lt: '−5.48%', label: 'previous 90-day period' },
};

function AnalyticsTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="px-3 py-2 rounded-xl bg-[#1b2635] border border-nexus-border text-nexus-text text-xs shadow-xl">
      <div className="font-semibold text-nexus-accent">{label}</div>
      <div className="tabular-nums mt-0.5">
        Events: {Number(payload[0].value).toLocaleString('en-US')}
      </div>
    </div>
  );
}

export default function Analytics() {
  const { timeRange, setTimeRange } = useNexus();
  const [compRange, setCompRange] = useState('7d');

  const typeDist = useMemo(() => computeDistribution(INITIAL_DATA_RECORDS, 'type'), []);
  const sourceDist = useMemo(() => computeDistribution(INITIAL_DATA_RECORDS, 'source'), []);

  const [selectedType, setSelectedType] = useState(() => typeDist[0]);
  const [selectedSource, setSelectedSource] = useState(() => sourceDist[0]);

  const current = OVERVIEW_RANGES[timeRange] || OVERVIEW_RANGES['24h'];
  const totalEvents = current.eventsM * 1000000;
  const failedEvents = Math.round(totalEvents * (1 - current.successRate / 100));
  const failureRate = ((failedEvents / totalEvents) * 100).toFixed(3);

  const trendData = useMemo(
    () =>
      current.labels.map((label, idx) => ({
        interval: label,
        events: current.counts[idx],
      })),
    [current]
  );

  const comp = COMPARATIVE_DATA[compRange] || COMPARATIVE_DATA['7d'];

  return (
    <div className="space-y-7">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
            INTELLIGENCE &amp; ANALYTICS
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Analytics &amp; Insights
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5 max-w-xl">
            Monitor platform performance, analyze trends and explore operational insights synchronized with Overview.
          </p>
        </div>

        <select
          aria-label="Select analytics time range"
          value={timeRange}
          onChange={(e) => setTimeRange(e.target.value)}
          className="nexus-select h-10 w-full sm:w-44 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs font-medium focus:outline-none focus:border-nexus-accent"
        >
          <option value="24h">Last 24 Hours</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="90d">Last 90 Days</option>
        </select>
      </div>

      {/* ANALYTICS OVERVIEW KPIS */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-bold text-[15px] text-nexus-text">Analytics Overview</h2>
            <p className="text-xs text-nexus-muted">
              Key performance indicators synchronized with Overview
            </p>
          </div>
          <Badge variant="success">Synced</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Total Events</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
              {current.eventsM.toFixed(2)}M
            </div>
            <div className="h-1.5 mt-4 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-nexus-accent to-nexus-blue"
                style={{ width: '82%' }}
              />
            </div>
            <div className="text-[11px] text-nexus-accent mt-3">
              ↑ {current.eventsTrend} vs prior period
            </div>
          </article>

          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Success Rate</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
              {current.successRate}%
            </div>
            <div className="h-1.5 mt-4 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-nexus-accent to-nexus-blue"
                style={{ width: `${current.successRate}%` }}
              />
            </div>
            <div className="text-[11px] text-nexus-muted mt-3">SLO target 99.90%</div>
          </article>

          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Average Latency</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
              {current.latency} ms
            </div>
            <div className="h-1.5 mt-4 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-nexus-accent to-nexus-blue"
                style={{ width: '68%' }}
              />
            </div>
            <div className="text-[11px] text-nexus-accent mt-3">
              ↓ {current.latencyTrend} faster response
            </div>
          </article>

          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Failed Events</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
              {failedEvents.toLocaleString('en-US')}
            </div>
            <div className="h-1.5 mt-4 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-nexus-accent to-nexus-blue"
                style={{ width: '91%' }}
              />
            </div>
            <div className="text-[11px] text-nexus-muted mt-3">{failureRate}% failure ratio</div>
          </article>
        </div>
      </div>

      {/* EVENTS OVER TIME (RECHARTS AREA CHART) */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-bold text-[15px] text-nexus-text">Events Over Time</h2>
            <p className="text-xs text-nexus-muted">
              Track event volume across 12 time intervals (Recharts Area Chart)
            </p>
          </div>
          <Badge>Interactive</Badge>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="nexusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#53e5c2" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#7c9cff" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#273142" vertical={false} />
              <XAxis
                dataKey="interval"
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
              <Tooltip content={<AnalyticsTooltip />} />
              <Area
                type="monotone"
                dataKey="events"
                stroke="#53e5c2"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#nexusAreaGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* PERFORMANCE ANALYTICS */}
      <div>
        <div className="mb-4">
          <h2 className="font-display font-bold text-[15px] text-nexus-text">
            Performance Analytics
          </h2>
          <p className="text-xs text-nexus-muted">
            Monitor success rate, failure rate and response latency
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Success Rate</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
              {current.successRate}%
            </div>
            <div className="text-[11px] text-nexus-muted mt-2">Successful events</div>
          </article>
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Failure Rate</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-danger tabular-nums mt-2">
              {failureRate}%
            </div>
            <div className="text-[11px] text-nexus-muted mt-2">Failed events</div>
          </article>
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Average Latency</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-blue tabular-nums mt-2">
              {current.latency} ms
            </div>
            <div className="text-[11px] text-nexus-muted mt-2">Average response time</div>
          </article>
        </div>
      </div>

      {/* EVENT DISTRIBUTION (LIVE FROM DATA EXPLORER RECORDS) */}
      <div>
        <div className="mb-4">
          <h2 className="font-display font-bold text-[15px] text-nexus-text">Event Distribution</h2>
          <p className="text-xs text-nexus-muted">
            Calculated live from Data Explorer records ({INITIAL_DATA_RECORDS.length} records)
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <h3 className="font-display font-bold text-sm text-nexus-text">Events by Type</h3>
            <p className="text-xs text-nexus-muted mt-0.5 mb-4">Tap any category to inspect</p>
            <div className="space-y-3.5">
              {typeDist.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setSelectedType(item)}
                  className="w-full text-left group"
                >
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-nexus-text group-hover:text-nexus-accent transition">
                      {item.label}
                    </span>
                    <span className="text-nexus-muted tabular-nums">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-nexus-accent to-nexus-blue"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between text-xs">
              <strong className="text-nexus-accent">{selectedType.label}</strong>
              <span className="text-nexus-text tabular-nums">
                {selectedType.count} events ({selectedType.pct}%)
              </span>
            </div>
          </article>

          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <h3 className="font-display font-bold text-sm text-nexus-text">Events by Source</h3>
            <p className="text-xs text-nexus-muted mt-0.5 mb-4">Tap any source to inspect</p>
            <div className="space-y-3.5">
              {sourceDist.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setSelectedSource(item)}
                  className="w-full text-left group"
                >
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-nexus-text group-hover:text-nexus-accent transition">
                      {item.label}
                    </span>
                    <span className="text-nexus-muted tabular-nums">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-nexus-raised border border-nexus-border overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-nexus-accent to-nexus-blue"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between text-xs">
              <strong className="text-nexus-accent">{selectedSource.label}</strong>
              <span className="text-nexus-text tabular-nums">
                {selectedSource.count} events ({selectedSource.pct}%)
              </span>
            </div>
          </article>
        </div>
      </div>

      {/* COMPARATIVE ANALYTICS */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-bold text-[15px] text-nexus-text">
              Comparative Analytics
            </h2>
            <p className="text-xs text-nexus-muted">
              Compare platform performance across time periods
            </p>
          </div>
          <select
            aria-label="Select comparison time period"
            value={compRange}
            onChange={(e) => setCompRange(e.target.value)}
            className="nexus-select h-10 w-full sm:w-52 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs font-medium focus:outline-none focus:border-nexus-accent"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Event Volume Change</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
              {comp.ev}
            </div>
            <div className="text-[11px] text-nexus-muted mt-2">Compared with {comp.label}</div>
          </article>
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Success Rate Change</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
              {comp.sc}
            </div>
            <div className="text-[11px] text-nexus-muted mt-2">Compared with {comp.label}</div>
          </article>
          <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
            <div className="text-xs text-nexus-muted">Average Latency Change</div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-blue tabular-nums mt-2">
              {comp.lt}
            </div>
            <div className="text-[11px] text-nexus-muted mt-2">Compared with {comp.label}</div>
          </article>
        </div>
      </div>
    </div>
  );
}
