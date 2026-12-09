import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const NexusContext = createContext(null);

const INITIAL_WORKSPACES = [
  {
    id: 'ws_northstar_9f42a',
    name: 'Northstar Labs',
    description: 'Primary enterprise intelligence workspace for production AI inference, telemetry pipelines, and core API operations.',
    region: 'eu-west-1',
    status: 'Active',
    members: 5,
  },
  {
    id: 'ws_atlas_4d81e',
    name: 'Atlas Core AI',
    description: 'Dedicated model evaluation, vector indexing, and high-throughput GPU inference workloads across US-East clusters.',
    region: 'us-east-1',
    status: 'Active',
    members: 12,
  },
  {
    id: 'ws_horizon_7c19b',
    name: 'Horizon Edge Cloud',
    description: 'Regional APAC analytics ingestion, low-latency gateway routing, and edge observability environment.',
    region: 'ap-south-1',
    status: 'Active',
    members: 8,
  },
  {
    id: 'ws_meridian_2a65f',
    name: 'Meridian Archive',
    description: 'Legacy staging environment kept offline for compliance audits and historical schema validation.',
    region: 'eu-west-1',
    status: 'Inactive',
    members: 3,
  },
];

export function NexusProvider({ children }) {
  const [workspaces, setWorkspaces] = useState(INITIAL_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('ws_northstar_9f42a');
  const [timeRange, setTimeRange] = useState('24h');
  const [unreadNotifCount, setUnreadNotifCount] = useState(4);
  const [accountPaused, setAccountPaused] = useState(false);

  const [profile, setProfile] = useState({
    name: 'Mohd Arif',
    handle: '@arif_core',
    email: 'arif@northstarlabs.io',
    title: 'Platform Administrator',
  });

  const [appearance, setAppearance] = useState({
    theme: 'obsidian',
    accent: 'mint',
    density: 'comfortable',
    reduceMotion: false,
  });

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.type === 'error' ? 3500 : 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Apply theme, accent, density & reduced motion to document body
  useEffect(() => {
    const cls = document.body.classList;
    cls.remove(
      'theme-midnight',
      'theme-light',
      'accent-blue',
      'accent-purple',
      'accent-amber',
      'density-compact',
      'motion-reduced'
    );
    if (appearance.theme === 'midnight') cls.add('theme-midnight');
    if (appearance.theme === 'light') cls.add('theme-light');
    if (appearance.accent === 'blue') cls.add('accent-blue');
    if (appearance.accent === 'purple') cls.add('accent-purple');
    if (appearance.accent === 'amber') cls.add('accent-amber');
    if (appearance.density === 'compact') cls.add('density-compact');
    if (appearance.reduceMotion) cls.add('motion-reduced');
  }, [appearance]);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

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

  return (
    <NexusContext.Provider
      value={{
        workspaces,
        setWorkspaces,
        activeWorkspace,
        activeWorkspaceId,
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
