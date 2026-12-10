import { getActiveIdentity, hydrateIdentityData } from '../lib/accountIdentity';
import { useState, useMemo, useEffect, useRef } from 'react';
import {
  UserPlus,
  Users,
  ShieldCheck,
  Mail,
  Copy,
  CheckCircle2,
  RefreshCw,
  Lock,
  RotateCcw,
  Clock,
  XCircle,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

const STORAGE_KEY = 'nexusCoreTeamsRbac_v1';

const RBAC_ROLES = ['Owner', 'Admin', 'Manager', 'Analyst', 'Viewer'];

const RBAC_ROLE_DESC = {
  Owner:
    'Unrestricted workspace ownership, billing/settings control, and full access to all 8 modules.',
  Admin:
    'Full operational and governance access across infrastructure, AI, team access, and settings.',
  Manager:
    'Manages daily operations across Overview, Infrastructure, AI, Data, and API Logs; view-only on Teams.',
  Analyst:
    'Full analytics and data exploration access with read-only visibility into operational telemetry.',
  Viewer:
    'Read-only visibility across core monitoring modules; no access to Teams or Settings.',
};

const RBAC_MODULES = [
  { id: 'overview', name: 'Overview', scope: 'Command Center & Operational View' },
  { id: 'analytics', name: 'Analytics', scope: 'Trends, KPIs & Comparative Insights' },
  { id: 'data', name: 'Data Explorer', scope: 'Records, Search & CSV Export' },
  { id: 'infrastructure', name: 'Infrastructure', scope: 'Health Checks, SLA & Incidents' },
  { id: 'ai', name: 'AI Intelligence', scope: 'Model Registry & Provider Control' },
  { id: 'logs', name: 'API & Event Logs', scope: 'Traffic Diagnostics & Export' },
  { id: 'team', name: 'Teams & Access', scope: 'Members, Roles & Invitations' },
  { id: 'settings', name: 'Settings', scope: 'Workspace Profile & API Keys' },
];

const RBAC_PERM_CYCLE = ['Full', 'View', 'None'];

function createDefaultMatrix(...args) { return hydrateIdentityData(_raw_createDefaultMatrix(...args)); }
function _raw_createDefaultMatrix() {
  return {
    Owner: {
      overview: 'Full',
      analytics: 'Full',
      data: 'Full',
      infrastructure: 'Full',
      ai: 'Full',
      logs: 'Full',
      team: 'Full',
      settings: 'Full',
    },
    Admin: {
      overview: 'Full',
      analytics: 'Full',
      data: 'Full',
      infrastructure: 'Full',
      ai: 'Full',
      logs: 'Full',
      team: 'Full',
      settings: 'Full',
    },
    Manager: {
      overview: 'Full',
      analytics: 'Full',
      data: 'Full',
      infrastructure: 'Full',
      ai: 'Full',
      logs: 'Full',
      team: 'View',
      settings: 'None',
    },
    Analyst: {
      overview: 'View',
      analytics: 'Full',
      data: 'Full',
      infrastructure: 'View',
      ai: 'View',
      logs: 'View',
      team: 'None',
      settings: 'None',
    },
    Viewer: {
      overview: 'View',
      analytics: 'View',
      data: 'View',
      infrastructure: 'View',
      ai: 'View',
      logs: 'View',
      team: 'None',
      settings: 'None',
    },
  };
}

function createDefaultMembers(...args) { return hydrateIdentityData(_raw_createDefaultMembers(...args)); }
function _raw_createDefaultMembers() {
  const now = Date.now();
  return [
    {
      memberId: 'MEM-101',
      name: 'Mohd Arif',
      email: 'arif@northstarlabs.io',
      role: 'Owner',
      status: 'Active',
      lastActive: 'Online now',
    },
    {
      memberId: 'MEM-102',
      name: 'Sarah Jenkins',
      email: 'sarah@northstarlabs.io',
      role: 'Admin',
      status: 'Active',
      lastActive: '12 min ago',
    },
    {
      memberId: 'MEM-103',
      name: 'Marcus Chen',
      email: 'marcus@northstarlabs.io',
      role: 'Manager',
      status: 'Active',
      lastActive: '1 hr ago',
    },
    {
      memberId: 'MEM-104',
      name: 'Priya Nair',
      email: 'priya@northstarlabs.io',
      role: 'Analyst',
      status: 'Active',
      lastActive: '3 hrs ago',
    },
    {
      memberId: 'MEM-105',
      name: 'Daniel Morales',
      email: 'daniel@northstarlabs.io',
      role: 'Viewer',
      status: 'Pending',
      lastActive: 'Invite sent',
      inviteToken: 'inv_d84f92a1',
      invitedAt: new Date(now - 3600000 * 4).toISOString(),
      expiresAt: new Date(now + 7 * 86400000).toISOString(),
    },
  ];
}

function createDefaultInviteLog(...args) { return hydrateIdentityData(_raw_createDefaultInviteLog(...args)); }
function _raw_createDefaultInviteLog() {
  return [
    {
      action: 'Sent',
      detail: 'Initial invitation recorded for Daniel Morales (daniel@northstarlabs.io).',
      at: new Date().toISOString(),
    },
  ];
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

function isInviteExpired(m, nowMs = Date.now()) {
  if (!m || !m.expiresAt) return false;
  const exp = new Date(m.expiresAt).getTime();
  return !Number.isNaN(exp) && exp <= nowMs;
}

function roleBadgeClass(role) {
  const map = {
    Owner: 'bg-nexus-accent/15 border-nexus-accent/35 text-nexus-accent',
    Admin: 'bg-nexus-blue/15 border-nexus-blue/35 text-nexus-blue',
    Manager: 'bg-nexus-purple/15 border-nexus-purple/35 text-nexus-purple',
    Analyst: 'bg-nexus-amber/15 border-nexus-amber/35 text-nexus-amber',
    Viewer: 'bg-slate-500/15 border-nexus-border text-nexus-muted',
  };
  return map[role] || map.Viewer;
}

function permBadgeClass(level) {
  if (level === 'Full') {
    return 'bg-emerald-500/15 border-emerald-500/35 text-nexus-accent';
  }
  if (level === 'View') {
    return 'bg-blue-500/15 border-blue-500/35 text-nexus-blue';
  }
  return 'bg-nexus-bg border-nexus-border text-nexus-muted';
}

export default function TeamsAccess() {
  const { showToast, workspaceName, workspaceId, accountPaused } = useNexus();

  const [members, setMembers] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.members) && parsed.members.length) {
          return parsed.members;
        }
      }
    } catch {
      // fallback to defaults
    }
    return createDefaultMembers();
  });

  const [matrix, setMatrix] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.matrix && typeof parsed.matrix === 'object') {
          return { ...createDefaultMatrix(), ...parsed.matrix };
        }
      }
    } catch {
      // fallback to defaults
    }
    return createDefaultMatrix();
  });

  const [inviteLog, setInviteLog] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.inviteLog)) return parsed.inviteLog;
      }
    } catch {
      // fallback to defaults
    }
    return createDefaultInviteLog();
  });

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedEmail, setSelectedEmail] = useState(() => members[0]?.email || null);
  const [draftRole, setDraftRole] = useState(() => members[0]?.role || 'Owner');

  // Invite Modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Manager');

  // 2-step safe confirmations
  const [removeArmed, setRemoveArmed] = useState(false);
  const [resetMatrixArmed, setResetMatrixArmed] = useState(false);
  const removeTimerRef = useRef(null);
  const matrixTimerRef = useRef(null);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ members, matrix, inviteLog })
      );
    } catch {
      // ignore storage errors
    }
  }, [members, matrix, inviteLog]);

  // Auto-expire pending invitations if past expiresAt
  useEffect(() => {
    const checkExpiry = () => {
      const nowMs = Date.now();
      let expiredItems = [];
      setMembers((prev) => {
        let changed = false;
        const next = prev.map((m) => {
          if (m.status === 'Pending' && isInviteExpired(m, nowMs)) {
            changed = true;
            expiredItems.push(m);
            return { ...m, status: 'Expired', lastActive: 'Invite expired' };
          }
          return m;
        });
        return changed ? next : prev;
      });
      if (expiredItems.length) {
        setInviteLog((prev) =>
          [
            ...expiredItems.map((m) => ({
              action: 'Expired',
              detail: `${m.name} (${m.email}) invitation expired`,
              at: new Date().toISOString(),
            })),
            ...prev,
          ].slice(0, 8)
        );
      }
    };
    checkExpiry();
    const timer = setInterval(checkExpiry, 15000);
    return () => clearInterval(timer);
  }, []);

  const pushLog = (action, detail) => {
    setInviteLog((prev) =>
      [{ action, detail, at: new Date().toISOString() }, ...prev].slice(0, 8)
    );
  };

  const guardPaused = () => {
    if (accountPaused) {
      showToast('Account is paused — reactivate your account to make changes', 'error');
      return true;
    }
    return false;
  };

  // 3 KPIs
  const totalMembers = members.length;
  const activeAdmins = members.filter(
    (m) => m.status === 'Active' && (m.role === 'Owner' || m.role === 'Admin')
  ).length;
  const pendingInvitesCount = members.filter((m) => m.status === 'Pending').length;

  const hasMemberFilters = Boolean(
    search.trim() || roleFilter !== 'all' || statusFilter !== 'all'
  );

  const handleResetMemberFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    showToast('Member filters reset');
  };

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const matchQ =
        !q || `${m.name} ${m.email} ${m.role} ${m.status}`.toLowerCase().includes(q);
      const matchRole = roleFilter === 'all' || m.role === roleFilter;
      const matchSt = statusFilter === 'all' || m.status === statusFilter;
      return matchQ && matchRole && matchSt;
    });
  }, [members, search, roleFilter, statusFilter]);

  const selectedMember = useMemo(
    () =>
      filteredMembers.find((m) => m.email === selectedEmail) ||
      filteredMembers[0] ||
      null,
    [filteredMembers, selectedEmail]
  );

  useEffect(() => {
    if (selectedMember) {
      setSelectedEmail(selectedMember.email);
      setDraftRole(selectedMember.role);
    }
    setRemoveArmed(false);
    clearTimeout(removeTimerRef.current);
  }, [selectedMember?.email, selectedMember?.role]);

  const countActiveOwners = () =>
    members.filter((m) => m.role === 'Owner' && m.status === 'Active').length;

  // Apply Role Assignment
  const handleApplyRole = () => {
    if (guardPaused() || !selectedMember) return;
    if (selectedMember.role === draftRole) {
      showToast(`${selectedMember.name} already has the ${draftRole} role`);
      return;
    }
    if (
      selectedMember.role === 'Owner' &&
      selectedMember.status === 'Active' &&
      draftRole !== 'Owner' &&
      countActiveOwners() <= 1
    ) {
      showToast('At least one Active Owner must remain in this workspace', 'error');
      setDraftRole('Owner');
      return;
    }
    const prevRole = selectedMember.role;
    setMembers((prev) =>
      prev.map((m) =>
        m.email === selectedMember.email ? { ...m, role: draftRole } : m
      )
    );
    showToast(`${selectedMember.name}: ${prevRole} → ${draftRole}`);
  };

  // Change Member Access Status
  const handleSetMemberStatus = (nextStatus) => {
    if (guardPaused() || !selectedMember || selectedMember.status === nextStatus) return;

    if (
      selectedMember.role === 'Owner' &&
      selectedMember.status === 'Active' &&
      nextStatus !== 'Active' &&
      countActiveOwners() <= 1
    ) {
      showToast('Cannot suspend or change status of the last Active Owner', 'error');
      return;
    }

    if (selectedMember.status === 'Expired' && nextStatus === 'Active') {
      showToast('Invite expired — use "Renew & Resend" or Set Pending first', 'error');
      return;
    }

    const prevStatus = selectedMember.status;
    setMembers((prev) =>
      prev.map((m) => {
        if (m.email !== selectedMember.email) return m;
        if (nextStatus === 'Active') {
          return {
            ...m,
            status: 'Active',
            lastActive: prevStatus === 'Pending' ? 'Joined just now' : 'Reactivated now',
          };
        }
        if (nextStatus === 'Suspended') {
          return {
            ...m,
            status: 'Suspended',
            lastActive: 'Access suspended',
          };
        }
        return {
          ...m,
          status: 'Pending',
          lastActive: 'Invite pending',
          inviteToken: m.inviteToken || `inv_${Math.random().toString(36).slice(2, 10)}`,
          invitedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
        };
      })
    );
    showToast(`${selectedMember.name} status set to ${nextStatus}`);
  };

  // Remove Member (2-Step Confirm)
  const handleRemoveMember = () => {
    if (guardPaused() || !selectedMember) return;
    if (
      selectedMember.role === 'Owner' &&
      selectedMember.status === 'Active' &&
      countActiveOwners() <= 1
    ) {
      showToast('Cannot remove the last Active Owner', 'error');
      return;
    }
    if (!removeArmed) {
      setRemoveArmed(true);
      showToast(`Tap "Confirm Remove?" within 4s to remove ${selectedMember.name}`);
      clearTimeout(removeTimerRef.current);
      removeTimerRef.current = setTimeout(() => setRemoveArmed(false), 4000);
      return;
    }
    setRemoveArmed(false);
    clearTimeout(removeTimerRef.current);
    const removedName = selectedMember.name;
    const removedEmail = selectedMember.email;
    setMembers((prev) => {
      const next = prev.filter((m) => m.email !== removedEmail);
      setSelectedEmail(next[0]?.email || null);
      return next;
    });
    showToast(`Removed ${removedName} from workspace`);
  };

  // Send Invite Modal Submit
  const handleSendInvite = (e) => {
    e.preventDefault();
    if (guardPaused()) return;
    const name = inviteName.trim();
    const email = inviteEmail.trim().toLowerCase();
    if (!name || !email) return;

    if (members.some((m) => m.email.trim().toLowerCase() === email)) {
      showToast(`Member with email "${email}" already exists`, 'error');
      return;
    }

    const nowMs = Date.now();
    const token = `inv_${Math.random().toString(36).slice(2, 10)}`;
    const newMember = {
      memberId: `MEM-${Math.floor(200 + Math.random() * 799)}`,
      name,
      email,
      role: RBAC_ROLES.includes(inviteRole) ? inviteRole : 'Viewer',
      status: 'Pending',
      lastActive: 'Invite sent',
      inviteToken: token,
      invitedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + 7 * 86400000).toISOString(),
    };

    setMembers((prev) => [newMember, ...prev]);
    setSelectedEmail(email);
    pushLog('Invited', `${name} (${email}) as ${newMember.role}`);
    setInviteName('');
    setInviteEmail('');
    setInviteRole('Manager');
    setInviteOpen(false);
    showToast(`Simulated invite created for ${name} (${newMember.role})`);
  };

  // Invitation Lifecycle Actions
  const invitations = useMemo(
    () => members.filter((m) => m.status === 'Pending' || m.status === 'Expired'),
    [members]
  );
  const pendingInvCount = invitations.filter((m) => m.status === 'Pending').length;
  const expiredInvCount = invitations.length - pendingInvCount;

  const handleAcceptInvite = (m) => {
    if (guardPaused()) return;
    if (m.status === 'Expired' || isInviteExpired(m)) {
      showToast(`Invite expired for ${m.name} — use "Renew & Resend" first`, 'error');
      return;
    }
    setMembers((prev) =>
      prev.map((item) =>
        item.email === m.email
          ? { ...item, status: 'Active', lastActive: 'Joined just now' }
          : item
      )
    );
    setSelectedEmail(m.email);
    pushLog('Accepted', `${m.name} accepted ${m.role} invite (simulated)`);
    showToast(`${m.name} is now Active (${m.role})`);
  };

  const handleCopyInviteLink = (m) => {
    if (m.status === 'Expired' || isInviteExpired(m)) {
      showToast('Expired invite link cannot be copied — renew first', 'error');
      return;
    }
    const url = `https://nexuscore.app/invite?ws=${encodeURIComponent(
      workspaceId || 'ws_northstar_9f42a'
    )}&token=${encodeURIComponent(m.inviteToken || 'inv_demo')}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    showToast(`Invite link copied for ${m.name}`);
  };

  const handleResendInvite = (m) => {
    if (guardPaused()) return;
    const wasExpired = m.status === 'Expired';
    const nextToken = `inv_${Math.random().toString(36).slice(2, 10)}`;
    setMembers((prev) =>
      prev.map((item) =>
        item.email === m.email
          ? {
              ...item,
              status: 'Pending',
              inviteToken: nextToken,
              invitedAt: new Date().toISOString(),
              expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
              lastActive: wasExpired ? 'Invite renewed' : 'Invite resent',
            }
          : item
      )
    );
    pushLog(
      wasExpired ? 'Renewed' : 'Resent',
      `${wasExpired ? 'Expired invite renewed' : 'Invitation resent'} for ${m.email}`
    );
    showToast(
      wasExpired
        ? `Renewed & resent invite to ${m.email}`
        : `Invitation resent to ${m.email}`
    );
  };

  const handleExpireInvite = (m) => {
    if (guardPaused()) return;
    setMembers((prev) =>
      prev.map((item) =>
        item.email === m.email
          ? {
              ...item,
              status: 'Expired',
              expiresAt: new Date(Date.now() - 60000).toISOString(),
              lastActive: 'Invite expired',
            }
          : item
      )
    );
    pushLog('Expired', `${m.name} (${m.email}) invitation expired`);
    showToast(`Invite expired for ${m.name}`);
  };

  const handleRevokeInvite = (m) => {
    if (guardPaused()) return;
    setMembers((prev) => {
      const next = prev.filter((item) => item.email !== m.email);
      if (selectedEmail === m.email) {
        setSelectedEmail(next[0]?.email || null);
      }
      return next;
    });
    pushLog('Revoked', `Cancelled ${m.status.toLowerCase()} invite for ${m.email}`);
    showToast(`Invitation revoked for ${m.name}`);
  };

  // Interactive Permission Matrix Cycling
  const handleCycleMatrixCell = (role, modId) => {
    if (guardPaused() || role === 'Owner') return;
    const current = matrix[role]?.[modId] || 'None';
    const next =
      hydrateIdentityData(RBAC_PERM_CYCLE)[(hydrateIdentityData(RBAC_PERM_CYCLE).indexOf(current) + 1) % hydrateIdentityData(RBAC_PERM_CYCLE).length];
    setMatrix((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [modId]: next,
      },
    }));
    const modObj = RBAC_MODULES.find((mod) => mod.id === modId);
    showToast(`${role} · ${modObj ? modObj.name : modId} set to ${next}`);
  };

  const handleResetMatrix = () => {
    if (guardPaused()) return;
    if (!resetMatrixArmed) {
      setResetMatrixArmed(true);
      showToast('Tap "Confirm Reset?" within 4s to restore default permissions');
      clearTimeout(matrixTimerRef.current);
      matrixTimerRef.current = setTimeout(() => setResetMatrixArmed(false), 4000);
      return;
    }
    setResetMatrixArmed(false);
    clearTimeout(matrixTimerRef.current);
    setMatrix(createDefaultMatrix());
    showToast('Permission matrix restored to defaults');
  };

  // Effective permissions calculation for selected member
  const selectedPerms = selectedMember
    ? matrix[selectedMember.role] || createDefaultMatrix().Viewer
    : createDefaultMatrix().Viewer;
  const isLockedOut = selectedMember ? selectedMember.status !== 'Active' : true;
  const fullPermCount = isLockedOut
    ? 0
    : RBAC_MODULES.filter((mod) => selectedPerms[mod.id] === 'Full').length;
  const viewPermCount = isLockedOut
    ? 0
    : RBAC_MODULES.filter((mod) => selectedPerms[mod.id] === 'View').length;

  const initials = selectedMember
    ? String(selectedMember.name || 'U')
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0] || '')
        .join('')
        .toUpperCase() || 'U'
    : '—';

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
              GOVERNANCE
            </span>
            <Badge variant="info">RBAC &amp; Access Control</Badge>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
            Teams &amp; Access
          </h1>
          <p className="text-nexus-muted text-sm mt-1.5">
            Manage workspace members, roles, and access permissions for{' '}
            <span className="font-semibold text-nexus-text">{workspaceName}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!guardPaused()) setInviteOpen(true);
          }}
          className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 active:scale-[0.98] text-[#06201b] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Invite Member
        </button>
      </div>

      {/* 3 TEAM KPIS (CONSISTENT SINGLE-COLUMN MOBILE STACK) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted flex items-center justify-between">
            <span>Total Members</span>
            <Users className="w-3.5 h-3.5 text-nexus-muted" />
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-text tabular-nums mt-2">
            {totalMembers}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">
            {workspaceName} workspace
          </div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted flex items-center justify-between">
            <span>Active Admins</span>
            <ShieldCheck className="w-3.5 h-3.5 text-nexus-accent" />
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-accent tabular-nums mt-2">
            {activeAdmins}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">
            Owners &amp; Administrators
          </div>
        </article>

        <article className="rounded-2xl bg-nexus-panel border border-nexus-border p-5">
          <div className="text-xs text-nexus-muted flex items-center justify-between">
            <span>Pending Invites</span>
            <Mail className="w-3.5 h-3.5 text-nexus-amber" />
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-nexus-amber tabular-nums mt-2">
            {pendingInvitesCount}
          </div>
          <div className="text-[11px] text-nexus-muted mt-2">Awaiting acceptance</div>
        </article>
      </div>

      {/* MEMBER DIRECTORY */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border shadow-lg overflow-hidden">
        {/* CONSISTENT FULL-HEIGHT GRID TOOLBAR (ZERO HEIGHT CRUSH ON MOBILE) */}
        <div className="p-4 sm:p-5 border-b border-nexus-border grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6">
            <label
              htmlFor="teamSearchInput"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Search Members
            </label>
            <input
              id="teamSearchInput"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member name or email..."
              autoComplete="off"
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="teamRoleFilter"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Role
            </label>
            <select
              id="teamRoleFilter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All Roles</option>
              {RBAC_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="teamStatusFilter"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Access Status
            </label>
            <select
              id="teamStatusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Expired">Expired</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
        </div>

        {/* META BAR */}
        <div className="px-4 sm:px-5 py-3 border-b border-nexus-border flex flex-wrap items-center justify-between gap-2 text-xs text-nexus-muted">
          <span className="font-semibold text-nexus-text">
            Showing {filteredMembers.length} of {totalMembers} members
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">Tap any row to manage access below</span>
            {hasMemberFilters && (
              <button
                type="button"
                onClick={handleResetMemberFilters}
                className="text-nexus-accent font-semibold hover:underline inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Filters
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-white/[0.02] border-b border-nexus-border text-[11px] font-semibold uppercase tracking-wider text-nexus-muted">
                <th className="px-5 py-3.5">Member</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Last Active</th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.length ? (
                filteredMembers.map((m) => {
                  const isSel = selectedMember && m.email === selectedMember.email;
                  return (
                    <tr
                      key={m.email}
                      onClick={() => setSelectedEmail(m.email)}
                      tabIndex={0}
                      role="button"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedEmail(m.email);
                        }
                      }}
                      className={`border-b border-nexus-border/60 last:border-b-0 cursor-pointer ${
                        isSel
                          ? 'bg-nexus-accent/10 border-l-2 border-l-nexus-accent'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-nexus-text">{m.name}</div>
                        <div className="text-[11px] text-nexus-muted">{m.email}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${roleBadgeClass(
                            m.role
                          )}`}
                        >
                          {m.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge dot>{m.status}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-nexus-muted">
                        <div className="text-xs">{m.lastActive}</div>
                        <div className="text-[10px] text-nexus-accent/80 mt-0.5">
                          {isSel ? 'Inspecting below' : 'Tap to manage'}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-8 text-center text-xs text-nexus-muted"
                  >
                    No members match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC SUITE: 1. MEMBER ACCESS DETAILS + 2. INVITATION MANAGEMENT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 1. MEMBER ACCESS DETAILS PANEL */}
        <section className="xl:col-span-7 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-nexus-border">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#18293a] border border-nexus-border text-nexus-accent font-display font-bold text-base flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                  MEMBER ACCESS DETAILS
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <h2 className="font-display font-bold text-base text-nexus-text truncate">
                    {selectedMember ? selectedMember.name : 'No matching member'}
                  </h2>
                  {selectedMember && (
                    <>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${roleBadgeClass(
                          selectedMember.role
                        )}`}
                      >
                        {selectedMember.role}
                      </span>
                      <Badge dot>{selectedMember.status}</Badge>
                    </>
                  )}
                </div>
                <div className="text-xs text-nexus-muted truncate mt-0.5">
                  {selectedMember
                    ? selectedMember.email
                    : 'Adjust search or filters to inspect member access.'}
                </div>
              </div>
            </div>
            <div className="text-[10px] font-mono text-nexus-muted tabular-nums shrink-0">
              {selectedMember
                ? `${selectedMember.memberId || 'MEM'} · ${selectedMember.lastActive}`
                : '—'}
            </div>
          </div>

          {/* Role Assignment & Access Status Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b border-nexus-border">
            {/* Role Assignment */}
            <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border space-y-2.5">
              <label
                htmlFor="rbacAssignRoleSelect"
                className="block text-[10px] font-bold tracking-wider text-nexus-muted uppercase"
              >
                Assign / Change Role
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="rbacAssignRoleSelect"
                  disabled={!selectedMember}
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value)}
                  className="nexus-select flex-1 min-w-0 h-10 px-3 rounded-xl bg-nexus-panel border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent disabled:opacity-40"
                >
                  {RBAC_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedMember}
                  onClick={handleApplyRole}
                  className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-xs transition shrink-0 disabled:opacity-40"
                >
                  Save Role
                </button>
              </div>
              <p className="text-[11px] text-nexus-muted leading-snug">
                {selectedMember ? RBAC_ROLE_DESC[draftRole] || '' : '—'}
              </p>
            </div>

            {/* Access Status Management */}
            <div className="p-3.5 rounded-xl bg-nexus-raised border border-nexus-border flex flex-col justify-between gap-2.5">
              <div className="text-[10px] font-bold tracking-wider text-nexus-muted uppercase">
                Access Status Controls
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!selectedMember || selectedMember.status === 'Active'}
                  onClick={() => handleSetMemberStatus('Active')}
                  className="h-8 px-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-nexus-accent text-[11px] font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Set Active
                </button>
                <button
                  type="button"
                  disabled={!selectedMember || selectedMember.status === 'Suspended'}
                  onClick={() => handleSetMemberStatus('Suspended')}
                  className="h-8 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger text-[11px] font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Suspend
                </button>
                <button
                  type="button"
                  disabled={!selectedMember || selectedMember.status === 'Pending'}
                  onClick={() => handleSetMemberStatus('Pending')}
                  className="h-8 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-nexus-amber text-[11px] font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Set Pending
                </button>
              </div>
              <div className="pt-2 border-t border-nexus-border/60 flex items-center justify-between gap-2">
                <span className="text-[10px] text-nexus-muted">
                  Revoke workspace access
                </span>
                <button
                  type="button"
                  disabled={!selectedMember}
                  onClick={handleRemoveMember}
                  className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold transition disabled:opacity-40 ${
                    removeArmed
                      ? 'bg-rose-500/20 border-rose-500/45 text-nexus-danger font-bold'
                      : 'bg-nexus-panel hover:bg-rose-500/15 border-nexus-border hover:border-rose-500/35 text-nexus-muted hover:text-nexus-danger'
                  }`}
                >
                  {removeArmed ? '⚠ Confirm Remove?' : 'Remove Member'}
                </button>
              </div>
            </div>
          </div>

          {/* Module-Wise Effective Permissions (8 Modules) */}
          <div className="pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-[10px] font-bold tracking-[1.6px] text-nexus-muted uppercase">
                EFFECTIVE MODULE PERMISSIONS (8 MODULES)
              </span>
              <span className="text-[10px] font-mono text-nexus-accent tabular-nums">
                {!selectedMember
                  ? '—'
                  : isLockedOut
                  ? `${selectedMember.status} · Access paused (${fullPermCount} Full · ${viewPermCount} View)`
                  : `${fullPermCount} Full · ${viewPermCount} View · ${
                      RBAC_MODULES.length - fullPermCount - viewPermCount
                    } None`}
              </span>
            </div>

            {selectedMember && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {RBAC_MODULES.map((mod) => {
                  const roleDefault = selectedPerms[mod.id] || 'None';
                  const effective = isLockedOut ? 'None' : roleDefault;
                  return (
                    <div
                      key={mod.id}
                      className="p-3 rounded-xl bg-nexus-raised border border-nexus-border flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-nexus-text truncate">
                          {mod.name}
                        </div>
                        <div className="text-[10px] text-nexus-muted truncate mt-0.5">
                          {isLockedOut
                            ? `Role grants ${roleDefault} when Active`
                            : mod.scope}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${permBadgeClass(
                          effective
                        )}`}
                      >
                        {effective}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 2. INVITATION MANAGEMENT CARD */}
        <section className="xl:col-span-5 rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-nexus-border">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                    INVITATION LIFECYCLE
                  </span>
                  <Badge variant="neutral">Simulated</Badge>
                </div>
                <h2 className="font-display font-bold text-base text-nexus-text mt-1">
                  Invitation Management
                </h2>
                <p className="text-[11px] text-nexus-muted mt-0.5">
                  Manage pending invites, copy links, resend, simulate acceptance, or revoke.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-nexus-amber text-[11px] font-semibold tabular-nums">
                {expiredInvCount
                  ? `${pendingInvCount} pending · ${expiredInvCount} expired`
                  : `${pendingInvCount} pending`}
              </span>
            </div>

            {/* Pending Invitations List */}
            <div className="pt-4">
              <div className="text-[10px] font-bold tracking-[1.4px] text-nexus-muted uppercase mb-2.5">
                PENDING INVITATIONS
              </div>

              {invitations.length ? (
                <div className="space-y-2.5">
                  {invitations.map((m) => {
                    const isExp = m.status === 'Expired' || isInviteExpired(m);
                    return (
                      <div
                        key={m.email}
                        className={`p-3.5 rounded-xl border space-y-2.5 ${
                          isExp
                            ? 'border-rose-500/35 bg-rose-500/5'
                            : 'border-nexus-border bg-nexus-raised'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-nexus-text truncate">
                              {m.name}
                            </div>
                            <div className="text-[11px] text-nexus-muted truncate">
                              {m.email}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${roleBadgeClass(
                                m.role
                              )}`}
                            >
                              {m.role}
                            </span>
                            <Badge dot>{m.status}</Badge>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-400">
                          <span
                            className={
                              isExp
                                ? 'text-nexus-danger line-through'
                                : 'text-nexus-accent'
                            }
                          >
                            {m.inviteToken || 'inv_pending'}
                          </span>
                          <span>Sent {formatShortDate(m.invitedAt)}</span>
                          <span className={isExp ? 'text-nexus-danger font-semibold' : ''}>
                            {isExp
                              ? `Expired ${formatShortDate(m.expiresAt)}`
                              : `Expires ${formatShortDate(m.expiresAt)}`}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-nexus-border/60">
                          <button
                            type="button"
                            disabled={isExp}
                            onClick={() => handleAcceptInvite(m)}
                            className="h-7 px-2.5 rounded-lg bg-nexus-accent hover:brightness-110 text-[#06201b] font-bold text-[10px] inline-flex items-center gap-1 transition disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Simulate Accept
                          </button>
                          <button
                            type="button"
                            disabled={isExp}
                            onClick={() => handleCopyInviteLink(m)}
                            className="h-7 px-2.5 rounded-lg bg-nexus-panel hover:bg-[#1d293a] border border-nexus-border text-nexus-text font-semibold text-[10px] inline-flex items-center gap-1 transition disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Copy className="w-3 h-3" />
                            Copy Link
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResendInvite(m)}
                            className={`h-7 px-2.5 rounded-lg border font-semibold text-[10px] inline-flex items-center gap-1 transition ${
                              isExp
                                ? 'bg-nexus-blue/20 border-nexus-blue/45 text-nexus-blue'
                                : 'bg-nexus-panel hover:bg-[#1d293a] border-nexus-border text-nexus-blue'
                            }`}
                          >
                            <RefreshCw className="w-3 h-3" />
                            {isExp ? 'Renew & Resend' : 'Resend'}
                          </button>
                          {!isExp && (
                            <button
                              type="button"
                              onClick={() => handleExpireInvite(m)}
                              className="h-7 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-nexus-amber font-semibold text-[10px] inline-flex items-center gap-1 transition"
                            >
                              <Clock className="w-3 h-3" />
                              Expire
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRevokeInvite(m)}
                            className="h-7 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-nexus-danger font-semibold text-[10px] inline-flex items-center gap-1 transition"
                          >
                            <XCircle className="w-3 h-3" />
                            Revoke
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-nexus-raised/50 border border-nexus-border text-center text-xs text-nexus-muted">
                  No pending or expired invitations. Use &quot;+ Invite Member&quot; above to send one.
                </div>
              )}
            </div>
          </div>

          {/* Recent Invitation Activity */}
          <div className="pt-3.5 border-t border-nexus-border/70">
            <div className="text-[10px] font-bold tracking-[1.4px] text-nexus-muted uppercase mb-2">
              RECENT INVITATION ACTIVITY
            </div>
            <div className="space-y-1.5 text-[11px] text-nexus-muted">
              {inviteLog.length ? (
                inviteLog.slice(0, 4).map((ev, idx) => (
                  <div
                    key={`${ev.at}-${idx}`}
                    className="flex items-start justify-between gap-2 py-1 border-b border-nexus-border/40 last:border-b-0"
                  >
                    <span className="min-w-0">
                      <strong className="text-nexus-text">{ev.action}:</strong> {ev.detail}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0 tabular-nums">
                      {formatShortDate(ev.at)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-nexus-muted">No invitation activity recorded yet.</div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* 3. ROLE PERMISSION MATRIX (5 ROLES × 8 GRANULAR MODULES) */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-nexus-border">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                RBAC GOVERNANCE
              </span>
              <button
                type="button"
                onClick={handleResetMatrix}
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 transition ${
                  resetMatrixArmed
                    ? 'bg-rose-500/15 border-rose-500/40 text-nexus-danger font-bold'
                    : 'bg-nexus-raised hover:bg-[#1d293a] border-nexus-border hover:border-nexus-accent/50 text-nexus-muted hover:text-nexus-accent'
                }`}
              >
                <RotateCcw className="w-2.5 h-2.5" />
                {resetMatrixArmed ? 'Confirm Reset?' : 'Reset Matrix'}
              </button>
            </div>
            <h2 className="font-display font-bold text-base text-nexus-text mt-1">
              Role Permission Matrix &amp; Granular Module Access
            </h2>
            <p className="text-xs text-nexus-muted mt-0.5">
              Tap any permission cell to cycle Full / View / None across all 8 platform modules. Owner remains Full.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-nexus-accent font-semibold">
              Full
            </span>
            <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-nexus-blue font-semibold">
              View
            </span>
            <span className="px-2 py-0.5 rounded-full bg-nexus-raised border border-nexus-border text-nexus-muted font-semibold">
              None
            </span>
          </div>
        </div>

        <div className="md:hidden text-[11px] text-nexus-muted mt-3">
          Swipe table left/right to view all 5 roles →
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full min-w-[700px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-white/[0.02] border-b border-nexus-border text-[10px] font-bold uppercase tracking-wider text-nexus-muted">
                <th className="px-4 py-3">Platform Module</th>
                {RBAC_ROLES.map((role) => (
                  <th key={role} className="px-3 py-3 text-center">
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RBAC_MODULES.map((mod) => (
                <tr
                  key={mod.id}
                  className="border-b border-nexus-border/60 last:border-b-0 hover:bg-white/[0.02]"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-nexus-text">{mod.name}</div>
                    <div className="text-[10px] text-nexus-muted mt-0.5">{mod.scope}</div>
                  </td>
                  {RBAC_ROLES.map((role) => {
                    const level = matrix[role]?.[mod.id] || 'None';
                    const isLocked = role === 'Owner';
                    return (
                      <td key={role} className="px-3 py-3 text-center">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleCycleMatrixCell(role, mod.id)}
                          title={
                            isLocked
                              ? 'Owner always retains Full access'
                              : `Click to cycle ${role} access on ${mod.name}`
                          }
                          className={`min-w-[64px] h-7 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition ${permBadgeClass(
                            level
                          )} ${
                            isLocked
                              ? 'opacity-85 cursor-default'
                              : 'cursor-pointer hover:brightness-110'
                          }`}
                        >
                          <span>{level}</span>
                          {isLocked && <Lock className="w-2.5 h-2.5" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* INVITE MEMBER MODAL */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        eyebrow="WORKSPACE ACCESS"
        title="Invite Team Member"
      >
        <form onSubmit={handleSendInvite} className="space-y-4 text-xs">
          <div>
            <label htmlFor="inviteName" className="block text-nexus-muted mb-1.5">
              Full Name
            </label>
            <input
              id="inviteName"
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g., Elena Vance"
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div>
            <label htmlFor="inviteEmail" className="block text-nexus-muted mb-1.5">
              Work Email
            </label>
            <input
              id="inviteEmail"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="elena@northstarlabs.io"
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div>
            <label htmlFor="inviteRole" className="block text-nexus-muted mb-1.5">
              Role
            </label>
            <select
              id="inviteRole"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              {RBAC_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="h-10 px-4 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-nexus-accent hover:brightness-110 text-[#06201b] text-xs font-bold transition"
            >
              Send Invite
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
