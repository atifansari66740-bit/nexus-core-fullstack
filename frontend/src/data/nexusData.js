export const OVERVIEW_RANGES = {
  '24h': {
    eventsM: 2.48,
    eventsTrend: '12.8%',
    successRate: 99.94,
    latency: 84,
    latencyTrend: '8.2%',
    workloads: 148,
    labels: ['01:00', '03:00', '05:00', '07:00', '09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00', '23:00'],
    counts: [142000, 178000, 161000, 214000, 195000, 248000, 206000, 276000, 229000, 294000, 251000, 312000],
  },
  '7d': {
    eventsM: 17.12,
    eventsTrend: '14.3%',
    successRate: 99.95,
    latency: 81,
    latencyTrend: '9.4%',
    workloads: 154,
    labels: ['Mon 1', 'Mon 2', 'Tue 1', 'Tue 2', 'Wed 1', 'Wed 2', 'Thu 1', 'Thu 2', 'Fri 1', 'Fri 2', 'Sat', 'Sun'],
    counts: [1120000, 1340000, 1280000, 1490000, 1410000, 1620000, 1510000, 1690000, 1580000, 1740000, 1390000, 1450000],
  },
  '30d': {
    eventsM: 72.4,
    eventsTrend: '18.1%',
    successRate: 99.93,
    latency: 86,
    latencyTrend: '6.1%',
    workloads: 162,
    labels: ['D1', 'D3', 'D6', 'D9', 'D12', 'D15', 'D18', 'D21', 'D24', 'D27', 'D29', 'D30'],
    counts: [5200000, 5650000, 5480000, 6120000, 5890000, 6450000, 6080000, 6720000, 6310000, 6890000, 6540000, 7070000],
  },
  '90d': {
    eventsM: 218.6,
    eventsTrend: '22.5%',
    successRate: 99.92,
    latency: 88,
    latencyTrend: '5.5%',
    workloads: 165,
    labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6', 'Wk 7', 'Wk 8', 'Wk 9', 'Wk 10', 'Wk 11', 'Wk 12'],
    counts: [15400000, 16800000, 16100000, 17900000, 17300000, 18900000, 18200000, 19800000, 18700000, 20400000, 19600000, 21500000],
  },
};

const DATA_TEMPLATES = [
  { name: 'Pipeline batch completed', type: 'Pipeline', source: 'Analytics Engine' },
  { name: 'Model inference request', type: 'Inference', source: 'AI Gateway' },
  { name: 'API request processed', type: 'API Request', source: 'API Gateway' },
  { name: 'Regional health check', type: 'Health Check', source: 'Infrastructure' },
  { name: 'Dataset synchronization', type: 'Data Sync', source: 'Data Explorer' },
  { name: 'Model evaluation completed', type: 'Evaluation', source: 'AI Intelligence' },
  { name: 'User access updated', type: 'Access', source: 'Workspace Admin' },
  { name: 'Analytics report generated', type: 'Analytics', source: 'Analytics Engine' },
];

const DATA_CODES = [
  'A9F2K', 'B4M8Q', 'C7X1P', 'D3R9L', 'E6W4N', 'F8T2V',
  'G1Y7Z', 'H5K3M', 'J9P6R', 'K2L8W', 'M4N1X', 'N7Q5C',
  'P3V9B', 'Q6Z2D', 'R8F4G', 'S1H7J', 'T5M3K', 'U9N6L',
  'V2P8M', 'W4R1N', 'X7T5P', 'Y3V9Q', 'Z6X2R', 'A8Z4S',
];

const DATA_STATUSES = [
  'Success', 'Success', 'Pending', 'Success', 'Failed', 'Success',
  'Success', 'Success', 'Success', 'Pending', 'Success', 'Success',
  'Failed', 'Success', 'Success', 'Pending', 'Success', 'Success',
  'Success', 'Success', 'Failed', 'Success', 'Pending', 'Success',
];

const BASE_TS = new Date('2026-12-08T20:45:00').getTime();

export const INITIAL_DATA_RECORDS = Array.from({ length: 24 }, (_, i) => {
  const tpl = DATA_TEMPLATES[i % DATA_TEMPLATES.length];
  const ts = BASE_TS - (i * 2 + 1) * 3600000;
  const formattedTime = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(ts));

  return {
    id: `EVT-${String(i + 1).padStart(4, '0')}-${DATA_CODES[i]}`,
    name: tpl.name,
    type: tpl.type,
    source: tpl.source,
    status: DATA_STATUSES[i],
    timestampMs: ts,
    timestamp: formattedTime,
  };
});

export const INITIAL_INFRA_SERVICES = [
  {
    id: 'SVC-INF-01',
    name: 'Inference Cluster EU-West',
    region: 'EU',
    zone: 'eu-west-1a',
    endpoint: 'https://inference-eu.nexuscore.internal/health',
    status: 'Healthy',
    baseLatency: 42,
    latencyMs: 42,
    uptimePct: 99.99,
    slaTarget: 99.95,
    activeNodes: 24,
    totalNodes: 24,
    cpuPct: 68,
    memPct: 62,
    errorRatePct: 0.08,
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
    uptimePct: 99.99,
    slaTarget: 99.95,
    activeNodes: 18,
    totalNodes: 18,
    cpuPct: 54,
    memPct: 49,
    errorRatePct: 0.05,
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
    uptimePct: 99.82,
    slaTarget: 99.9,
    activeNodes: 11,
    totalNodes: 12,
    cpuPct: 84,
    memPct: 79,
    errorRatePct: 1.85,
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
    uptimePct: 99.98,
    slaTarget: 99.9,
    activeNodes: 16,
    totalNodes: 16,
    cpuPct: 59,
    memPct: 66,
    errorRatePct: 0.06,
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
    uptimePct: 99.97,
    slaTarget: 99.9,
    activeNodes: 20,
    totalNodes: 20,
    cpuPct: 63,
    memPct: 57,
    errorRatePct: 0.14,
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
    uptimePct: 100.0,
    slaTarget: 99.99,
    activeNodes: 36,
    totalNodes: 36,
    cpuPct: 46,
    memPct: 41,
    errorRatePct: 0.02,
  },
];

export const INITIAL_INCIDENTS = [
  {
    id: 'INC-1004',
    title: 'Elevated query latency on Analytics Engine APAC',
    description: 'Read replica saturation in Singapore caused p95 query latency to exceed 180 ms and 1 node to drop offline.',
    severity: 'Critical',
    status: 'Investigating',
    serviceId: 'SVC-ANL-03',
    serviceName: 'Analytics Engine APAC',
    createdAt: '24 mins ago',
  },
  {
    id: 'INC-1003',
    title: 'Intermittent spike in ingestion queue lag (US-West)',
    description: 'Batch ingestion workers experienced brief backlog growth during peak telemetry flush window.',
    severity: 'High',
    status: 'Identified',
    serviceId: 'SVC-PIP-05',
    serviceName: 'Ingestion Pipelines US-West',
    createdAt: '1 hr ago',
  },
  {
    id: 'INC-1002',
    title: 'Transient gateway rate-limit counter drift',
    description: 'Short-lived Redis sync delay caused minor rate-limit header drift on secondary US-East gateway pods.',
    severity: 'Medium',
    status: 'Open',
    serviceId: 'SVC-GW-02',
    serviceName: 'API Gateway US-East',
    createdAt: '2 hrs ago',
  },
  {
    id: 'INC-1001',
    title: 'Scheduled TLS certificate rotation verification',
    description: 'Zero-downtime TLS certificate rotation across 12 global edge PoPs completed cleanly.',
    severity: 'Low',
    status: 'Resolved',
    serviceId: 'SVC-EDG-06',
    serviceName: 'Auth & Edge Proxy Global',
    createdAt: '20 hrs ago',
  },
];

export const INITIAL_AI_MODELS = [
  { id: 'NXC-MOD-001', name: 'Nexus Language Core', provider: 'Northstar AI', version: '2.4.1', type: 'Language', status: 'Active', deployment: 'Production', requests: 128450, responseTime: 168, latency: 142, success: 99.4, error: 0.6, utilization: 72, strategy: 'balanced' },
  { id: 'NXC-MOD-002', name: 'Nexus Vision Engine', provider: 'Google', version: '1.8.2', type: 'Vision', status: 'Active', deployment: 'Production', requests: 96420, responseTime: 214, latency: 186, success: 98.9, error: 1.1, utilization: 81, strategy: 'high-throughput' },
  { id: 'NXC-MOD-003', name: 'Claude Reasoning', provider: 'Anthropic', version: '3.2.0', type: 'Reasoning', status: 'Active', deployment: 'Production', requests: 87310, responseTime: 247, latency: 215, success: 99.1, error: 0.9, utilization: 64, strategy: 'balanced' },
  { id: 'NXC-MOD-004', name: 'GPT Intelligence', provider: 'OpenAI', version: '5.1.0', type: 'Language', status: 'Active', deployment: 'Staging', requests: 112680, responseTime: 156, latency: 128, success: 99.7, error: 0.3, utilization: 76, strategy: 'low-latency' },
  { id: 'NXC-MOD-005', name: 'Nexus Embedding', provider: 'Northstar AI', version: '1.2.0', type: 'Embedding', status: 'Inactive', deployment: 'Development', requests: 45200, responseTime: 121, latency: 94, success: 97.8, error: 2.2, utilization: 0, strategy: 'high-throughput' },
  { id: 'NXC-MOD-006', name: 'Gemini Data Analyst', provider: 'Google', version: '2.0.1', type: 'Analytics', status: 'Inactive', deployment: 'Development', requests: 38250, responseTime: 205, latency: 173, success: 98.2, error: 1.8, utilization: 0, strategy: 'balanced' },
];

export const INITIAL_PROVIDER_STATUS = {
  'Northstar AI': 'Operational',
  Google: 'Operational',
  Anthropic: 'Operational',
  OpenAI: 'Operational',
};

export const INITIAL_API_LOGS = [
  { id: 'REQ-1040', time: '2 mins ago', method: 'POST', endpoint: '/v1/inference/chat', status: 200, latency: 142, client: 'sdk-node-2.4' },
  { id: 'REQ-1041', time: '5 mins ago', method: 'GET', endpoint: '/v1/pipelines/ingest', status: 200, latency: 78, client: 'web-console' },
  { id: 'REQ-1042', time: '9 mins ago', method: 'POST', endpoint: '/v1/analytics/query', status: 201, latency: 119, client: 'edge-worker-eu' },
  { id: 'REQ-1043', time: '14 mins ago', method: 'GET', endpoint: '/v1/models/status', status: 401, latency: 48, client: 'python-client' },
  { id: 'REQ-1044', time: '19 mins ago', method: 'POST', endpoint: '/v1/auth/token', status: 429, latency: 62, client: 'cron-sync' },
  { id: 'REQ-1045', time: '25 mins ago', method: 'PUT', endpoint: '/v1/vectors/search', status: 200, latency: 95, client: 'sdk-node-2.4' },
  { id: 'REQ-1046', time: '31 mins ago', method: 'POST', endpoint: '/v1/inference/chat', status: 503, latency: 284, client: 'edge-worker-eu' },
  { id: 'REQ-1047', time: '38 mins ago', method: 'GET', endpoint: '/v1/analytics/query', status: 200, latency: 112, client: 'web-console' },
];
