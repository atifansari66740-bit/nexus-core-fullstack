import { useState } from 'react';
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

export default function AppShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const { activeWorkspace, unreadNotifCount, profile, toast } = useNexus();

  const currentItem =
    ALL_NAV_ITEMS.find((item) => item.to === location.pathname) || ALL_NAV_ITEMS[0];

  const initials = (profile.name || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-nexus-bg text-nexus-text">
      {/* PERSISTENT SIDEBAR */}
      <aside
        aria-label="Sidebar Navigation"
        className={`fixed inset-y-0 left-0 z-50 w-[250px] bg-nexus-sidebar border-r border-nexus-border flex flex-col px-4 py-6 overflow-y-auto overscroll-contain transition-transform duration-200 ease-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 pb-7 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#173d3b] to-[#142536] border border-[#28635d] flex items-center justify-center text-nexus-accent font-display font-extrabold text-xl shadow-md">
            N
          </div>
          <div className="leading-tight">
            <div className="font-display font-extrabold text-[15px] tracking-[1.6px] text-nexus-text">
              NEXUS CORE
            </div>
            <div className="text-[10px] font-medium tracking-[1.3px] text-nexus-muted mt-0.5">
              INTELLIGENCE PLATFORM
            </div>
          </div>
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
                    {item.to === '/notifications' && unreadNotifCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-nexus-danger/20 text-nexus-danger text-[10px] font-bold tabular-nums">
                        {unreadNotifCount}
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
              {activeWorkspace.name}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-nexus-accent">
              <span className="w-1.5 h-1.5 rounded-full bg-nexus-accent" />
              Workspace ready
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[2px] lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 lg:ml-[250px] flex flex-col min-h-screen">
        {/* STICKY TOPBAR */}
        <header className="sticky top-0 z-30 h-[68px] sm:h-[74px] px-4 sm:px-7 bg-nexus-bg/85 backdrop-blur-md border-b border-nexus-border flex items-center justify-between gap-4">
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
              {activeWorkspace.name}
            </span>

            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label="Open Notifications"
              className="relative w-9 h-9 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text hover:border-nexus-accent/50 flex items-center justify-center transition"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-nexus-danger text-[#080b12] text-[10px] font-extrabold leading-[18px] text-center tabular-nums">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Workspace Help"
              className="w-9 h-9 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text hover:border-nexus-accent/50 flex items-center justify-center transition"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <div
              title={`${profile.name} · ${profile.title}`}
              className="w-9 h-9 rounded-full bg-[#28334a] border border-nexus-border text-[#c5d2ff] font-bold text-xs flex items-center justify-center select-none"
            >
              {initials}
            </div>
          </div>
        </header>

        {/* ROUTE VIEWPORT */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-7 py-6 sm:py-8">
          <div key={location.pathname} className="page-fade">
            {children}
          </div>

          <footer className="mt-10 pt-5 pb-4 border-t border-nexus-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>NEXUS CORE · Enterprise Intelligence</span>
            <span>Workspace Platform · {activeWorkspace.name}</span>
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
          Active Workspace: <strong className="text-nexus-text">{activeWorkspace.name}</strong>.
          React + Vite modular architecture is active across all 11 enterprise modules, ready for
          Phase 6 backend &amp; PostgreSQL API integration.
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
