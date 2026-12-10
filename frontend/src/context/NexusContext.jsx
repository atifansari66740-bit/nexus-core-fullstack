import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from '../lib/api';

const NexusContext = createContext(null);

const DEFAULT_APPEARANCE = {
  theme: 'dark',
  accent: 'indigo',
  density: 'comfortable',
  reducedMotion: false,
};

function readInitialAppearance() {
  try {
    const raw = localStorage.getItem('nexus_appearance_v1');
    return raw ? { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) } : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

const EMPTY_LIVE_DATA = {
  services: [],
  aiModels: [],
  analytics: [],
  apiLogs: [],
  events: [],
  incidents: [],
  auditLogs: [],
  notifications: [],
  integrations: [],
  apiKeys: [],
  members: [],
};

export function NexusProvider({ children }) {
  const { user: authUser, workspace: authWorkspace, isAuthenticated, updateAccountProfile } = useAuth();

  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [timeRange, setTimeRange] = useState('24h');
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [appearance, setAppearanceState] = useState(readInitialAppearance);
  const [accountPaused, setAccountPausedState] = useState(false);
  const [toast, setToast] = useState(null);

  const [liveData, setLiveData] = useState(EMPTY_LIVE_DATA);
  const [liveLoading, setLiveLoading] = useState(false);

  const [profile, setProfileState] = useState({
    name: 'Nexus Architect',
    email: 'admin@nexuscore.io',
    role: 'Principal System Architect',
    title: 'Principal System Architect',
    handle: '@nexus_core',
    bio: '',
    location: 'Global Edge',
    timezone: 'UTC+05:30',
    accountStatus: 'Active',
  });

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    if (!authUser) {
      setWorkspaces([]);
      setActiveWorkspaceId('');
      setLiveData(EMPTY_LIVE_DATA);
      setUnreadNotifCount(0);
      return;
    }

    const paused = authUser.account_status === 'paused';
    setAccountPausedState(paused);
    setProfileState((prev) => ({
      ...prev,
      name: authUser.full_name || prev.name,
      email: authUser.email || prev.email,
      role: authUser.role_title || prev.role,
      title: authUser.role_title || prev.title,
      handle: authUser.handle || prev.handle,
      bio: authUser.bio ?? prev.bio,
      accountStatus: paused ? 'Paused' : 'Active',
    }));

    if (authWorkspace) {
      const mapped = {
        id: authWorkspace.id,
        name: authWorkspace.name,
        slug: authWorkspace.slug,
        plan: authWorkspace.plan || 'enterprise',
        description: 'Live Neon PostgreSQL enterprise workspace for AI inference, telemetry pipelines, and core API operations.',
        region: 'ap-southeast-1',
        status: 'Active',
        members: 1,
      };
      setWorkspaces((prev) => {
        const others = prev.filter((w) => w.id !== mapped.id);
        return [mapped, ...others];
      });
      setActiveWorkspaceId((prev) => prev || mapped.id);
    }
  }, [authUser, authWorkspace]);

  const refreshWorkspaceData = useCallback(async () => {
    if (!isAuthenticated) return null;
    setLiveLoading(true);
    try {
      const res = await apiRequest('/workspace/bootstrap');
      const nextData = {
        services: res.services || [],
        aiModels: res.aiModels || [],
        analytics: res.analytics || [],
        apiLogs: res.apiLogs || [],
        events: res.events || [],
        incidents: res.incidents || [],
        auditLogs: res.auditLogs || [],
        notifications: res.notifications || [],
        integrations: res.integrations || [],
        apiKeys: res.apiKeys || [],
        members: res.members || [],
      };
      setLiveData(nextData);

      const unread = nextData.notifications.filter((n) => !n.is_read).length;
      setUnreadNotifCount(unread);

      if (res.workspace) {
        const mapped = {
          id: res.workspace.id,
          name: res.workspace.name,
          slug: res.workspace.slug,
          plan: res.workspace.plan || 'enterprise',
          description: 'Live Neon PostgreSQL enterprise workspace for AI inference, telemetry pipelines, and core API operations.',
          region: 'ap-southeast-1',
          status: 'Active',
          members: (res.members || []).length || 1,
        };
        setWorkspaces((prev) => {
          const others = prev.filter((w) => w.id !== mapped.id);
          return [mapped, ...others];
        });
        setActiveWorkspaceId(mapped.id);
      }
      return nextData;
    } catch (err) {
      console.error('Workspace bootstrap failed:', err.message);
      return null;
    } finally {
      setLiveLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshWorkspaceData();
    }
  }, [isAuthenticated, refreshWorkspaceData]);

  const setProfile = useCallback(
    (updater) => {
      setProfileState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        if (isAuthenticated) {
          updateAccountProfile?.({
            fullName: next.name,
            roleTitle: next.title || next.role,
            bio: next.bio,
            accountStatus: next.accountStatus === 'Paused' ? 'paused' : 'active',
          }).catch(() => {});
        }
        return next;
      });
    },
    [isAuthenticated, updateAccountProfile]
  );

  const setAccountPaused = useCallback(
    (updater) => {
      setAccountPausedState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : Boolean(updater);
        if (isAuthenticated) {
          updateAccountProfile?.({
            accountStatus: next ? 'paused' : 'active',
          }).catch(() => {});
        }
        return next;
      });
    },
    [isAuthenticated, updateAccountProfile]
  );

  const setAppearance = useCallback((updater) => {
    setAppearanceState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      try {
        localStorage.setItem('nexus_appearance_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null,
    [workspaces, activeWorkspaceId]
  );

  const switchWorkspace = useCallback(
    (id) => {
      const target = workspaces.find((w) => w.id === id);
      if (!target) return;
      if (target.status !== 'Active') {
        showToast(`Activate "${target.name}" first before switching`, 'error');
        return;
      }
      setActiveWorkspaceId(target.id);
      showToast(`Switched workspace to ${target.name}`);
    },
    [workspaces, showToast]
  );

  const deployAiModel = useCallback(
    async ({ name, provider, version }) => {
      const res = await apiRequest('/workspace/ai-models', {
        method: 'POST',
        body: JSON.stringify({ name, provider, version }),
      });
      await refreshWorkspaceData();
      showToast(`Deployed model "${res.model.name}" to PostgreSQL`);
      return res.model;
    },
    [refreshWorkspaceData, showToast]
  );

  const toggleAiModelStatus = useCallback(
    async (id) => {
      const res = await apiRequest(`/workspace/ai-models/${id}/toggle`, { method: 'PATCH' });
      await refreshWorkspaceData();
      showToast(`Model "${res.model.name}" is now ${res.model.status}`);
      return res.model;
    },
    [refreshWorkspaceData, showToast]
  );

  const generateApiKey = useCallback(
    async (label) => {
      const res = await apiRequest('/workspace/api-keys', {
        method: 'POST',
        body: JSON.stringify({ label }),
      });
      await refreshWorkspaceData();
      showToast(`Created API key "${res.apiKey.label}"`);
      return res;
    },
    [refreshWorkspaceData, showToast]
  );

  const revokeApiKeyById = useCallback(
    async (id) => {
      await apiRequest(`/workspace/api-keys/${id}`, { method: 'DELETE' });
      await refreshWorkspaceData();
      showToast('API key revoked in database');
    },
    [refreshWorkspaceData, showToast]
  );

  const toggleIntegrationStatus = useCallback(
    async (id) => {
      const res = await apiRequest(`/workspace/integrations/${id}/toggle`, { method: 'PATCH' });
      await refreshWorkspaceData();
      showToast(`${res.integration.provider}: ${res.integration.status}`);
      return res.integration;
    },
    [refreshWorkspaceData, showToast]
  );

  const markNotificationRead = useCallback(
    async (id = 'all') => {
      await apiRequest(`/workspace/notifications/${id}/read`, { method: 'PATCH' });
      await refreshWorkspaceData();
    },
    [refreshWorkspaceData]
  );

  const publishWorkspaceEvent = useCallback(
    async ({ eventType, source, payload }) => {
      const res = await apiRequest('/workspace/events', {
        method: 'POST',
        body: JSON.stringify({ eventType, source, payload }),
      });
      await refreshWorkspaceData();
      showToast(`Event "${eventType}" recorded in PostgreSQL`);
      return res.event;
    },
    [refreshWorkspaceData, showToast]
  );

  const saveWorkspaceSettings = useCallback(
    async ({ name, plan }) => {
      const res = await apiRequest('/workspace/settings', {
        method: 'PATCH',
        body: JSON.stringify({ name, plan }),
      });
      await refreshWorkspaceData();
      showToast('Workspace settings saved to PostgreSQL');
      return res.workspace;
    },
    [refreshWorkspaceData, showToast]
  );

  return (
    <NexusContext.Provider
      value={{
        workspaces,
        setWorkspaces,
        activeWorkspace,
        activeWorkspaceId,
        workspaceName: activeWorkspace?.name || 'NEXUS HQ',
        workspaceId: activeWorkspace?.id || '',
        switchWorkspace,
        timeRange,
        setTimeRange,
        unreadNotifCount,
        setUnreadNotifCount,
        profile,
        setProfile,
        appearance,
        setAppearance,
        accountPaused,
        setAccountPaused,
        toast,
        showToast,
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
      }}
    >
      {children}
    </NexusContext.Provider>
  );
}

export function useNexus() {
  const ctx = useContext(NexusContext);
  if (!ctx) throw new Error('useNexus must be used inside NexusProvider');
  return ctx;
}
