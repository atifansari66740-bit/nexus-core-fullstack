import LivePostgresPanel from '../common/LivePostgresPanel';
import { useAuth } from '../../context/AuthContext';
import { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Activity,
  Database,
  Server,
  Sparkles,
  Terminal,
  Users,
  ShieldCheck,
  Bell,
  Plug,
  Settings,
  Menu,
  HelpCircle,
  CheckCheck,
  ExternalLink,
  User,
  Palette,
  Shield,
  Key,
  Building2,
  Camera,
  Trash2,
  LogOut,
  X,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import Modal from '../ui/Modal';

export const NAV_GROUPS = [
  {
    title: 'WORKSPACE',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/analytics', label: 'Analytics', icon: Activity },
      { to: '/data', label: 'Data Explorer', icon: Database },
      { to: '/infrastructure', label: 'Infrastructure', icon: Server },
      { to: '/ai', label: 'AI Intelligence', icon: Sparkles },
      { to: '/logs', label: 'API & Event Logs', icon: Terminal },
    ],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { to: '/team', label: 'Teams & Access', icon: Users },
      { to: '/audit', label: 'Audit Trail', icon: ShieldCheck },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/integrations', label: 'Integrations', icon: Plug },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const NOTIF_STORAGE_KEY = 'nexusCoreNotifications_v1';
const CFG_STORAGE_KEY = 'nexusCoreExtendedSettings_v1';
const WS_STORAGE_KEY = 'nexusCoreWorkspaces_v1';
const AVATAR_STORAGE_KEY = 'nexusCoreAvatar_v1';

const PAGE_ROUTES = {
  overview: '/',
  analytics: '/analytics',
  data: '/data',
  infrastructure: '/infrastructure',
  ai: '/ai',
  logs: '/logs',
  team: '/team',
  audit: '/audit',
  notifications: '/notifications',
  integrations: '/integrations',
  settings: '/settings',
};

const FALLBACK_NOTIFS = [
  {
    id: 'NTF-1008',
    category: 'Incident',
    severity: 'Critical',
    title: 'INC-1004 active: Elevated latency on Analytics Engine APAC',
    source: 'Infrastructure · SVC-ANL-03',
    targetPage: 'infrastructure',
    read: false,
    timestamp: new Date(Date.now() - 8 * 60000).toISOString(),
  },
  {
    id: 'NTF-1007',
    category: 'API',
    severity: 'Warning',
    title: 'API rate limit threshold reached (HTTP 429)',
    source: 'API Gateway · REQ-1048',
    targetPage: 'logs',
    read: false,
    timestamp: new Date(Date.now() - 19 * 60000).toISOString(),
  },
  {
    id: 'NTF-1006',
    category: 'AI Model',
    severity: 'Warning',
    title: 'Nexus Vision Engine utilization crossed 80%',
    source: 'AI Intelligence · NXC-MOD-002',
    targetPage: 'ai',
    read: false,
    timestamp: new Date(Date.now() - 34 * 60000).toISOString(),
  },
  {
    id: 'NTF-1005',
    category: 'System',
    severity: 'Info',
    title: 'New device sign-in verified (Mobile Chrome · Android)',
    source: 'Security · SES-01',
    targetPage: 'settings',
    read: false,
    timestamp: new Date(Date.now() - 52 * 60000).toISOString(),
  },
];

function readStoredNotifs() {
  try {
    const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) {
        return parsed.items;
      }
    }
  } catch {
    // fallback below
  }
  return FALLBACK_NOTIFS;
}

function readStoredProfile(fallbackProfile) {
  try {
    const raw = localStorage.getItem(CFG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.profile) {
        return {
          ...fallbackProfile,
          ...parsed.profile,
          accountStatus: parsed?.account?.status || 'Active',
        };
      }
    }
  } catch {
    // fallback below
  }
  return { ...fallbackProfile, accountStatus: 'Active' };
}

function readStoredActiveWorkspace(fallbackWs) {
  try {
    const raw = localStorage.getItem(WS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.workspaces)) {
        const found = parsed.workspaces.find((w) => w.id === parsed.activeId);
        if (found) return found;
      }
    }
  } catch {
    // fallback below
  }
  return fallbackWs;
}

function readStoredAvatar() {
  try {
    return localStorage.getItem(AVATAR_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function formatShortTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMin = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
}

function compressAvatarImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file'));
    };
    img.src = objectUrl;
  });
}

export default function AppShell({ children }) {
  const { user: authUser, workspace: authWorkspace, updateAccountProfile, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [swipeX, setSwipeX] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const nexus = useNexus();
  const { activeWorkspace, unreadNotifCount, profile, toast, showToast } = nexus;

  // Live synced state for Notifications, Profile, Workspace & Avatar
  const [notifItems, setNotifItems] = useState(() => readStoredNotifs());
  const [liveProfile, setLiveProfile] = useState(() => readStoredProfile(profile));
  const [liveWorkspace, setLiveWorkspace] = useState(() =>
    readStoredActiveWorkspace(activeWorkspace)
  );
  const [avatarUrl, setAvatarUrl] = useState(() => authUser?.avatar_url || '');
  useEffect(() => {
    setAvatarUrl(authUser?.avatar_url || '');
  }, [authUser?.id, authUser?.avatar_url]);

  const touchStartRef = useRef(null);
  const notifWrapRef = useRef(null);
  const profileWrapRef = useRef(null);
  const avatarInputRef = useRef(null);
  const pendingSectionRef = useRef(null);

  const syncLiveHeaderData = useCallback(() => {
    setNotifItems(readStoredNotifs());
    setLiveProfile(readStoredProfile(profile));
    setLiveWorkspace(readStoredActiveWorkspace(activeWorkspace));
  }, [profile, activeWorkspace]);

  const prevPathRef = useRef(location.pathname);

  // 1. Scroll to top ONLY when switching to a new route (no jump on page refresh)
  useEffect(() => {
    setNotifOpen(false);
    setProfileOpen(false);
    setSidebarOpen(false);
    syncLiveHeaderData();

    const routeChanged = prevPathRef.current !== location.pathname;
    prevPathRef.current = location.pathname;

    if (pendingSectionRef.current) {
      const targetId = pendingSectionRef.current;
      pendingSectionRef.current = null;
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
      return () => clearTimeout(timer);
    }

    if (routeChanged) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [location.pathname, syncLiveHeaderData]);

  // Lock background page scroll completely while mobile sidebar is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [sidebarOpen]);

  // 2. Listen for live notification / storage updates across modules
  useEffect(() => {
    const handleNotifEvent = () => setNotifItems(readStoredNotifs());
    const handleStorage = () => syncLiveHeaderData();
    window.addEventListener('nexus:unreadCount', handleNotifEvent);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('nexus:unreadCount', handleNotifEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncLiveHeaderData]);

  // 3. Close topbar dropdowns on outside tap or Escape
  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    const handlePointerDown = (e) => {
      if (notifOpen && notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (
        profileOpen &&
        profileWrapRef.current &&
        !profileWrapRef.current.contains(e.target)
      ) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen, profileOpen]);

  // Reset drag offset when sidebar toggles
  useEffect(() => {
    if (!sidebarOpen) setSwipeX(0);
  }, [sidebarOpen]);

  // 4. Left-swipe gesture handlers to close mobile sidebar smoothly
  const handleSidebarTouchStart = (e) => {
    if (!sidebarOpen || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, locked: null };
  };

  const handleSidebarTouchMove = (e) => {
    const st = touchStartRef.current;
    if (!st || !sidebarOpen || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - st.x;
    const dy = t.clientY - st.y;

    if (st.locked === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      st.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }

    if (st.locked === 'x') {
      const clamped = Math.min(0, Math.max(-250, dx));
      setSwipeX(clamped);
    }
  };

  const handleSidebarTouchEnd = () => {
    if (swipeX < -55) {
      setSidebarOpen(false);
    }
    setSwipeX(0);
    touchStartRef.current = null;
  };

  // Notification Dropdown actions
  const liveUnreadCount = notifItems.filter((n) => !n.read).length;
  const badgeUnreadCount = Number.isFinite(liveUnreadCount)
    ? liveUnreadCount
    : unreadNotifCount;

  const updateStoredNotifs = (nextItems) => {
    setNotifItems(nextItems);
    try {
      const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        NOTIF_STORAGE_KEY,
        JSON.stringify({ ...parsed, items: nextItems })
      );
    } catch {
      // ignore storage errors
    }
    const nextUnread = nextItems.filter((n) => !n.read).length;
    nexus.setUnreadCount?.(nextUnread);
    nexus.setUnreadNotifications?.(nextUnread);
    window.dispatchEvent(new CustomEvent('nexus:unreadCount', { detail: nextUnread }));
  };

  const handleQuickMarkAllRead = () => {
    if (liveUnreadCount === 0) return;
    const nextItems = notifItems.map((item) => (item.read ? item : { ...item, read: true }));
    updateStoredNotifs(nextItems);
    showToast?.('All notifications marked as read');
  };

  const handleQuickOpenNotif = (item) => {
    if (!item.read) {
      const nextItems = notifItems.map((n) =>
        n.id === item.id ? { ...n, read: true } : n
      );
      updateStoredNotifs(nextItems);
    }
    setNotifOpen(false);
    navigate(PAGE_ROUTES[item.targetPage] || '/notifications');
  };

  // Profile Photo Upload / Remove
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast?.('Please select a valid image file (JPG, PNG, WebP)', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast?.('Image must be under 10 MB', 'error');
      return;
    }
    try {
      const dataUrl = await compressAvatarImage(file);
      updateAccountProfile?.({ avatarUrl: dataUrl }).catch(() => {});
      setAvatarUrl(dataUrl);
      showToast?.('Profile photo updated');
    } catch {
      showToast?.('Could not process image — try another photo', 'error');
    }
  };

  const handleRemoveAvatar = () => {
    try {
      updateAccountProfile?.({ avatarUrl: '' }).catch(() => {});
    } catch {
      // ignore
    }
    setAvatarUrl('');
    showToast?.('Profile photo removed');
  };

  const goToSettingsSection = (sectionId = null) => {
    setProfileOpen(false);
    if (!sectionId) {
      navigate('/settings');
      return;
    }
    if (location.pathname === '/settings') {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    } else {
      pendingSectionRef.current = sectionId;
      navigate('/settings');
    }
  };

  const currentItem =
    ALL_NAV_ITEMS.find((item) => item.to === location.pathname) || ALL_NAV_ITEMS[0];

  const displayName = authUser?.full_name || liveProfile?.name || profile?.name || 'Nexus Architect';
  const displayTitle = authUser?.role_title || liveProfile?.title || profile?.title || 'Platform Administrator';
  const displayEmail = authUser?.email || liveProfile?.email || 'admin@nexuscore.io';
  const displayHandle = authUser?.handle || liveProfile?.handle || '@nexus_core';
  const isPaused = authUser?.account_status ? authUser.account_status === 'paused' : liveProfile?.accountStatus === 'Paused';
  const displayWorkspaceName = authWorkspace?.name || liveWorkspace?.name || activeWorkspace?.name || 'NEXUS HQ';

  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-nexus-bg text-nexus-text">
      {/* PERSISTENT SIDEBAR (WITH LEFT-SWIPE CLOSE ON MOBILE) */}
      <aside
        aria-label="Sidebar Navigation"
        onTouchStart={handleSidebarTouchStart}
        onTouchMove={handleSidebarTouchMove}
        onTouchEnd={handleSidebarTouchEnd}
        onTouchCancel={handleSidebarTouchEnd}
        style={
          swipeX < 0
            ? { transform: `translateX(${swipeX}px)`, transition: 'none' }
            : undefined
        }
        className={`fixed top-0 left-0 z-50 h-[100dvh] w-[250px] bg-nexus-sidebar border-r border-nexus-border flex flex-col px-4 py-6 overflow-y-auto overscroll-contain transition-transform duration-200 ease-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-2 pb-7 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#173d3b] to-[#142536] border border-[#28635d] flex items-center justify-center text-nexus-accent font-display font-extrabold text-xl shadow-md shrink-0">
              N
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-display font-extrabold text-[15px] tracking-[1.6px] text-nexus-text truncate">
                NEXUS CORE
              </div>
              <div className="text-[10px] font-medium tracking-[1.3px] text-nexus-muted mt-0.5 truncate">
                INTELLIGENCE PLATFORM
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden w-8 h-8 rounded-lg bg-nexus-panel border border-nexus-border text-nexus-muted hover:text-nexus-text flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        {NAV_GROUPS.map((group, gIdx) => (
          <div key={group.title} className={gIdx > 0 ? 'pt-6 shrink-0' : 'shrink-0'}>
            <div className="px-2.5 pt-2 pb-2 text-[10px] font-bold tracking-[1.5px] text-slate-500 uppercase">
              {group.title}
            </div>
            <nav className="space-y-1" aria-label={`${group.title} Navigation`}>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-[13.5px] font-medium transition-all border ${
                        isActive
                          ? 'border-[#24463e] bg-[#142722] text-nexus-accent'
                          : 'border-transparent text-slate-400 hover:bg-nexus-raised hover:text-nexus-text'
                      }`
                    }
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.to === '/notifications' && badgeUnreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-nexus-danger/20 text-nexus-danger text-[10px] font-bold tabular-nums">
                        {badgeUnreadCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        ))}

        {/* Bottom Active Workspace Card */}
        <div className="mt-auto pt-6 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              navigate('/settings');
            }}
            className="w-full text-left p-3.5 rounded-xl bg-nexus-panel hover:border-nexus-accent/50 border border-nexus-border transition"
          >
            <div className="text-[10px] font-semibold tracking-wider text-nexus-muted uppercase">
              ACTIVE WORKSPACE
            </div>
            <div className="font-display font-bold text-sm text-nexus-text mt-1.5 mb-1 truncate">
              {displayWorkspaceName}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-nexus-accent">
              <span className="w-1.5 h-1.5 rounded-full bg-nexus-accent" />
              Workspace ready
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay (also supports left-swipe close) */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          onTouchStart={handleSidebarTouchStart}
          onTouchMove={handleSidebarTouchMove}
          onTouchEnd={handleSidebarTouchEnd}
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[2px] lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 lg:ml-[250px] flex flex-col min-h-screen">
      {/* FIXED TOPBAR (LOCKED IN PLACE) */}
      <header className="fixed top-0 left-0 right-0 lg:left-[250px] z-30 h-[68px] sm:h-[74px] px-4 sm:px-7 bg-nexus-bg/92 backdrop-blur-md border-b border-nexus-border flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              aria-expanded={sidebarOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text hover:border-nexus-accent/50 transition"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm sm:text-base text-nexus-muted truncate">
              <span className="hidden sm:inline">NEXUS CORE</span>
              <span className="hidden sm:inline mx-1.5 text-slate-600">/</span>
              <strong className="text-nexus-text font-semibold">{currentItem.label}</strong>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#14251f] border border-[#28453b] text-nexus-accent text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-nexus-accent" />
              {displayWorkspaceName}
            </span>

            {/* NOTIFICATIONS BELL + INTERACTIVE DROPDOWN */}
            <div ref={notifWrapRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  syncLiveHeaderData();
                  setProfileOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                aria-label="Open Notifications"
                aria-expanded={notifOpen}
                aria-haspopup="menu"
                className={`relative w-9 h-9 rounded-xl bg-nexus-panel border text-nexus-text flex items-center justify-center transition ${
                  notifOpen
                    ? 'border-nexus-accent text-nexus-accent'
                    : 'border-nexus-border hover:border-nexus-accent/50'
                }`}
              >
                <Bell className="w-4 h-4" />
                {badgeUnreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-nexus-danger text-[#080b12] text-[10px] font-extrabold leading-[18px] text-center tabular-nums">
                    {badgeUnreadCount > 99 ? '99+' : badgeUnreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="menu"
                  className="fixed left-4 right-4 top-[74px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[360px] rounded-2xl bg-nexus-panel border border-nexus-border shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-nexus-border flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <strong className="font-display text-sm text-nexus-text">
                        Notifications
                      </strong>
                      {badgeUnreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-nexus-danger/15 text-nexus-danger text-[10px] font-bold tabular-nums">
                          {badgeUnreadCount} unread
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={liveUnreadCount === 0}
                      onClick={handleQuickMarkAllRead}
                      className="text-[11px] font-semibold text-nexus-accent hover:underline inline-flex items-center gap-1 disabled:opacity-40 disabled:no-underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  </div>

                  <div className="max-h-[320px] overflow-y-auto divide-y divide-nexus-border/60">
                    {notifItems.length ? (
                      notifItems.slice(0, 5).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleQuickOpenNotif(item)}
                          className={`w-full text-left px-4 py-3 transition flex items-start gap-2.5 ${
                            item.read
                              ? 'hover:bg-nexus-raised/60'
                              : 'bg-nexus-accent/[0.06] hover:bg-nexus-accent/[0.11]'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                              item.read ? 'bg-slate-500/50' : 'bg-nexus-accent'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-nexus-accent">
                                {item.category}
                              </span>
                              <span className="font-mono text-[10px] text-nexus-muted tabular-nums">
                                {formatShortTime(item.timestamp)}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-nexus-text mt-0.5 line-clamp-2 leading-snug">
                              {item.title}
                            </div>
                            <div className="text-[10px] font-mono text-nexus-muted mt-1 truncate">
                              {item.source}
                            </div>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="p-6 text-center text-xs text-nexus-muted">
                        You&apos;re all caught up — no notifications.
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 border-t border-nexus-border bg-nexus-raised/50">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                      className="w-full h-9 rounded-xl bg-nexus-panel hover:border-nexus-accent/50 border border-nexus-border text-xs font-semibold text-nexus-text inline-flex items-center justify-center gap-1.5 transition"
                    >
                      Open Notifications Center
                      <ExternalLink className="w-3.5 h-3.5 text-nexus-accent" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* HELP BUTTON */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Workspace Help"
              className="w-9 h-9 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text hover:border-nexus-accent/50 flex items-center justify-center transition"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* INTERACTIVE PROFILE AVATAR + ACCOUNT MENU */}
            <div ref={profileWrapRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  syncLiveHeaderData();
                  setNotifOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                aria-label="Open Profile Menu"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                title={`${displayName} · ${displayTitle}`}
                className={`relative w-9 h-9 rounded-full bg-[#28334a] border text-[#c5d2ff] font-bold text-xs flex items-center justify-center transition ${
                  profileOpen
                    ? 'border-nexus-accent'
                    : 'border-nexus-border hover:border-nexus-accent'
                }`}
              >
                <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </span>
                <span
                  title={isPaused ? 'Account Paused' : 'Online'}
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-[1.5px] border-nexus-panel ${
                    isPaused ? 'bg-nexus-amber' : 'bg-emerald-400'
                  }`}
                />
              </button>

              {/* Hidden Photo File Input */}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
              />

              {profileOpen && (
                <div
                  role="menu"
                  className="fixed left-4 right-4 top-[74px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[310px] rounded-2xl bg-nexus-panel border border-nexus-border shadow-2xl overflow-hidden z-50"
                >
                  {/* Profile Identity Header with Real Photo Upload */}
                  <div className="p-4 border-b border-nexus-border bg-nexus-raised/40">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        title="Change profile photo"
                        className="relative group w-12 h-12 rounded-full bg-[#28334a] border border-nexus-border overflow-hidden text-[#c5d2ff] font-display font-bold text-base flex items-center justify-center shrink-0"
                      >
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{initials}</span>
                        )}
                        <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                          <Camera className="w-4 h-4 text-white" />
                        </span>
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <strong className="text-sm font-bold text-nexus-text truncate">
                            {displayName}
                          </strong>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                              isPaused
                                ? 'bg-amber-500/15 text-nexus-amber'
                                : 'bg-nexus-accent/15 text-nexus-accent'
                            }`}
                          >
                            {isPaused ? 'Paused' : 'Active'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-nexus-accent truncate">
                          {displayHandle}
                        </div>
                        <div className="text-[11px] text-nexus-muted truncate">
                          {displayEmail}
                        </div>
                      </div>
                    </div>

                    {/* Photo Actions */}
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="flex-1 h-8 px-2.5 rounded-lg bg-nexus-panel hover:border-nexus-accent/50 border border-nexus-border text-[11px] font-semibold text-nexus-text inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <Camera className="w-3.5 h-3.5 text-nexus-accent" />
                        {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                      </button>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          aria-label="Remove profile photo"
                          className="h-8 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-[11px] font-semibold text-nexus-danger inline-flex items-center gap-1 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Active Workspace Summary */}
                  <div className="px-4 py-2.5 border-b border-nexus-border flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-nexus-muted inline-flex items-center gap-1.5 truncate">
                      <Building2 className="w-3.5 h-3.5 text-nexus-accent shrink-0" />
                      <span className="truncate">{displayWorkspaceName}</span>
                    </span>
                    <span className="font-mono text-[10px] text-nexus-muted shrink-0">
                      {displayTitle.split(' ')[0]}
                    </span>
                  </div>

                  {/* Quick Account Links */}
                  <div className="p-2 space-y-0.5 text-xs">
                    {[
                      {
                        label: 'Edit User Profile',
                        icon: User,
                        section: 'cfgProfileSection',
                      },
                      {
                        label: 'Theme & Appearance',
                        icon: Palette,
                        section: 'cfgAppearanceSection',
                      },
                      {
                        label: 'Security & Sessions',
                        icon: Shield,
                        section: 'cfgSecuritySection',
                      },
                      {
                        label: 'API Key Registry',
                        icon: Key,
                        section: 'cfgApiConfigSection',
                      },
                      {
                        label: 'Workspace Settings',
                        icon: Settings,
                        section: null,
                      },
                    ].map((link) => {
                      const Icon = link.icon;
                      return (
                        <button
                          key={link.label}
                          type="button"
                          onClick={() => goToSettingsSection(link.section)}
                          className="w-full px-3 py-2 rounded-xl hover:bg-nexus-raised text-nexus-text font-medium flex items-center gap-2.5 transition text-left"
                        >
                          <Icon className="w-4 h-4 text-nexus-muted shrink-0" />
                          <span>{link.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Auth Footer (Connects to Phase 6 Real JWT Auth) */}
                  <div className="p-2.5 border-t border-nexus-border bg-nexus-raised/40">
                    <button
                      type="button"
                      onClick={() => {
                  setProfileOpen(false);
                  logout();
                }}
                      className="w-full h-9 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

      {/* ROUTE VIEWPORT */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-7 pt-[92px] sm:pt-[106px] pb-6 sm:pb-8">
          <div key={location.pathname} className="page-fade">
          <LivePostgresPanel />
            {children}
          </div>

          <footer className="mt-10 pt-5 pb-4 border-t border-nexus-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>NEXUS CORE · Enterprise Intelligence</span>
            <span>Workspace Platform · {displayWorkspaceName}</span>
          </footer>
        </main>
      </div>

      {/* HELP MODAL */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        eyebrow="WORKSPACE INFO"
        title="NEXUS CORE | Enterprise Intelligence"
        maxWidth="max-w-md"
      >
        <p className="text-xs text-nexus-muted leading-relaxed mb-5">
          Active Workspace:{' '}
          <strong className="text-nexus-text">{displayWorkspaceName}</strong>. React + Vite
          modular architecture is active across all 11 enterprise modules, ready for Phase 6
          backend, real authentication &amp; PostgreSQL API integration.
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            className="h-9 px-4 rounded-xl bg-nexus-accent text-[#06201b] font-bold text-xs"
          >
            Got it
          </button>
        </div>
      </Modal>

      {/* GLOBAL TOAST */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-2xl border ${
            toast.type === 'error'
              ? 'bg-[#2a1219] border-rose-500/45 text-nexus-danger'
              : 'bg-[#142722] border-nexus-accent/40 text-nexus-accent'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
