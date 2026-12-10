import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Database,
  RefreshCw,
  Plus,
  Key,
  CheckCircle2,
  Activity,
  Cpu,
  Trash2,
  Copy,
  Check,
  Bell,
  Plug,
  Send,
  Server,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';

export default function LivePostgresPanel() {
  const { pathname } = useLocation();
  const {
    activeWorkspace,
    liveData,
    liveLoading,
    refreshWorkspaceData,
    deployAiModel,
    toggleAiModelStatus,
    generateApiKey,
    revokeApiKeyById,
    toggleIntegrationStatus,
    markNotificationRead,
    publishWorkspaceEvent,
    saveWorkspaceSettings,
    showToast,
  } = useNexus();

  const [expanded, setExpanded] = useState(true);
  const [busy, setBusy] = useState(false);

  // AI Model form
  const [modelName, setModelName] = useState('');
  const [modelProvider, setModelProvider] = useState('Nexus Inference');

  // API Key form
  const [keyLabel, setKeyLabel] = useState('');
  const [revealedKey, setRevealedKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  // Event form
  const [eventType, setEventType] = useState('telemetry.heartbeat');

  // Workspace settings form
  const [wsNameInput, setWsNameInput] = useState('');
  const [wsPlanInput, setWsPlanInput] = useState('enterprise');

  const handleDeployModel = async (e) => {
    e.preventDefault();
    if (!modelName.trim()) return;
    setBusy(true);
    try {
      await deployAiModel({ name: modelName.trim(), provider: modelProvider, version: 'v1.0' });
      setModelName('');
    } catch (err) {
      showToast(err.message || 'Failed to deploy model', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateKey = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await generateApiKey(keyLabel.trim() || 'Production API Key');
      setRevealedKey(res.plainTextKey || '');
      setKeyLabel('');
    } catch (err) {
      showToast(err.message || 'Failed to create API key', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!revealedKey) return;
    try {
      await navigator.clipboard.writeText(revealedKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  const handleSendEvent = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await publishWorkspaceEvent({
        eventType: eventType.trim() || 'telemetry.heartbeat',
        source: 'nexus-console',
        payload: { workspace: activeWorkspace?.slug || 'nexus', timestamp: new Date().toISOString() },
      });
    } catch (err) {
      showToast(err.message || 'Failed to publish event', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWs = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveWorkspaceSettings({
        name: wsNameInput.trim() || activeWorkspace?.name,
        plan: wsPlanInput,
      });
      setWsNameInput('');
    } catch (err) {
      showToast(err.message || 'Failed to save workspace', 'error');
    } finally {
      setBusy(false);
    }
  };

  const renderModuleContent = () => {
    if (pathname === '/ai') {
      return (
        <div className="space-y-3">
          <form onSubmit={handleDeployModel} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="New model name (e.g. Nexus-Ultra-8B)"
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-xs text-nexus-text"
            />
            <select
              value={modelProvider}
              onChange={(e) => setModelProvider(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-xs text-nexus-text"
            >
              <option value="Nexus Inference">Nexus Inference</option>
              <option value="Internal Guard">Internal Guard</option>
              <option value="Core Analytics">Core Analytics</option>
            </select>
            <button
              type="submit"
              disabled={busy || !modelName.trim()}
              className="px-3 py-1.5 rounded-lg bg-nexus-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Deploy to PostgreSQL
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {liveData.aiModels.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-nexus-bg border border-nexus-border"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-nexus-accent shrink-0" />
                    <span>{m.name}</span>
                  </div>
                  <div className="text-[11px] text-nexus-muted">
                    {m.provider} · {m.latency_ms}ms · {m.accuracy_pct}% acc
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAiModelStatus(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    m.status === 'active'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  }`}
                >
                  {m.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (pathname === '/settings') {
      return (
        <div className="space-y-4">
          <form onSubmit={handleSaveWs} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={wsNameInput}
              onChange={(e) => setWsNameInput(e.target.value)}
              placeholder={activeWorkspace?.name || 'Workspace Name'}
              className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-xs text-nexus-text"
            />
            <select
              value={wsPlanInput}
              onChange={(e) => setWsPlanInput(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-xs text-nexus-text"
            >
              <option value="enterprise">Enterprise Tier</option>
              <option value="scale">Scale Tier</option>
              <option value="pro">Pro Tier</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-nexus-accent text-white text-xs font-semibold"
            >
              Save Workspace
            </button>
          </form>

          <div className="pt-2 border-t border-nexus-border space-y-2">
            <form onSubmit={handleCreateKey} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={keyLabel}
                onChange={(e) => setKeyLabel(e.target.value)}
                placeholder="API Key Label (e.g. Production Backend)"
                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-xs text-nexus-text"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-3 py-1.5 rounded-lg bg-nexus-accent text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Key className="w-3.5 h-3.5" />
                Generate Live Key
              </button>
            </form>

            {revealedKey && (
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2">
                <code className="text-[11px] text-emerald-300 break-all">{revealedKey}</code>
                <button
                  type="button"
                  onClick={handleCopySecret}
                  className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-200 text-[11px] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedKey ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              {liveData.apiKeys.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-nexus-bg border border-nexus-border text-xs"
                >
                  <div>
                    <span className="font-semibold">{k.label}</span>
                    <span className="ml-2 text-nexus-muted font-mono text-[11px]">{k.key_prefix}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        k.is_active
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-rose-500/10 text-rose-400'
                      }`}
                    >
                      {k.is_active ? 'active' : 'revoked'}
                    </span>
                    {k.is_active && (
                      <button
                        type="button"
                        onClick={() => revokeApiKeyById(k.id)}
                        className="text-rose-400 hover:text-rose-300 p-1"
                        title="Revoke key"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (pathname === '/integrations') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {liveData.integrations.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-nexus-bg border border-nexus-border"
            >
              <div className="flex items-center gap-2">
                <Plug className="w-3.5 h-3.5 text-nexus-accent" />
                <div>
                  <div className="text-xs font-semibold">{item.provider}</div>
                  <div className="text-[11px] text-nexus-muted capitalize">{item.category}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleIntegrationStatus(item.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                  item.status === 'connected'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-nexus-card text-nexus-muted border-nexus-border'
                }`}
              >
                {item.status}
              </button>
            </div>
          ))}
        </div>
      );
    }

    if (pathname === '/notifications') {
      return (
        <div className="space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => markNotificationRead('all')}
              className="text-xs text-nexus-accent hover:underline inline-flex items-center gap-1"
            >
              <Bell className="w-3.5 h-3.5" />
              Mark all PostgreSQL notifications read
            </button>
          </div>
          {liveData.notifications.slice(0, 5).map((n) => (
            <div
              key={n.id}
              className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border flex items-start justify-between gap-2"
            >
              <div>
                <div className="text-xs font-semibold">{n.title}</div>
                <div className="text-[11px] text-nexus-muted">{n.message}</div>
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                  n.is_read ? 'bg-nexus-card text-nexus-muted' : 'bg-nexus-accent/20 text-nexus-accent'
                }`}
              >
                {n.is_read ? 'Read' : 'Unread'}
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (pathname === '/audit') {
      return (
        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {liveData.auditLogs.slice(0, 6).map((log) => (
            <div
              key={log.id}
              className="px-3 py-2 rounded-lg bg-nexus-bg border border-nexus-border flex items-center justify-between gap-2 text-xs"
            >
              <div className="truncate">
                <span className="font-mono text-nexus-accent font-semibold">{log.action}</span>
                <span className="text-nexus-muted"> · {log.resource}</span>
              </div>
              <span className="text-[11px] text-nexus-muted shrink-0">
                {log.actor_name || 'System'}
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (pathname === '/infrastructure') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {liveData.services.map((svc) => (
            <div key={svc.id} className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="truncate flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {svc.name}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-nexus-muted">
                {svc.uptime_pct}% uptime · {svc.latency_ms}ms · {svc.region}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (pathname === '/logs') {
      return (
        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {liveData.apiLogs.slice(0, 6).map((l) => (
            <div
              key={l.id}
              className="px-3 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border flex items-center justify-between text-xs font-mono"
            >
              <span className="truncate">
                <strong className="text-nexus-accent">{l.method}</strong> {l.endpoint}
              </span>
              <span className="text-[11px] text-emerald-400 shrink-0">
                {l.status_code} · {l.latency_ms}ms
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (pathname === '/team') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {liveData.members.map((m) => (
            <div
              key={m.id}
              className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-semibold">{m.full_name}</div>
                <div className="text-[11px] text-nexus-muted">{m.email}</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-nexus-accent/15 text-nexus-accent text-[11px] font-semibold uppercase">
                {m.role_name}
              </span>
            </div>
          ))}
        </div>
      );
    }

    // Default for Overview (/), Analytics (/analytics), DataExplorer (/data)
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border">
            <div className="text-[11px] text-nexus-muted">Core Services</div>
            <div className="text-sm font-bold mt-0.5 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              {liveData.services.length} Operational
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border">
            <div className="text-[11px] text-nexus-muted">AI Models</div>
            <div className="text-sm font-bold mt-0.5">{liveData.aiModels.length} Active</div>
          </div>
          <div className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border">
            <div className="text-[11px] text-nexus-muted">DB Events</div>
            <div className="text-sm font-bold mt-0.5">{liveData.events.length} Recorded</div>
          </div>
          <div className="p-2.5 rounded-xl bg-nexus-bg border border-nexus-border">
            <div className="text-[11px] text-nexus-muted">Audit Trail</div>
            <div className="text-sm font-bold mt-0.5">{liveData.auditLogs.length} Entries</div>
          </div>
        </div>

        <form onSubmit={handleSendEvent} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            placeholder="Event type (e.g. inference.completed)"
            className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-xs text-nexus-text"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-3 py-1.5 rounded-lg bg-nexus-accent text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Record Live Event
          </button>
        </form>
      </div>
    );
  };

  return (
    <div className="mb-4 rounded-2xl bg-nexus-card/90 border border-nexus-border p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Database className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold flex items-center gap-1.5 truncate">
              <span>Neon PostgreSQL Live Sync</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px]">
                <Activity className="w-2.5 h-2.5" />
                {activeWorkspace?.name || 'Workspace'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => refreshWorkspaceData()}
            disabled={liveLoading}
            className="p-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-nexus-muted hover:text-nexus-text"
            title="Sync from PostgreSQL"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg bg-nexus-bg border border-nexus-border text-nexus-muted hover:text-nexus-text"
            title={expanded ? 'Collapse panel' : 'Expand panel'}
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && <div className="mt-3 pt-3 border-t border-nexus-border">{renderModuleContent()}</div>}
    </div>
  );
}
