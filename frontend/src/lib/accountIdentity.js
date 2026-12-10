const ACTIVE_IDENTITY_KEY = 'nexus_active_identity_v1';

const GLOBAL_STORAGE_KEYS = new Set([
  'nexus_active_identity_v1',
  'nexus_profile_v1',
  'nexus_token',
  'nexus_auth_token',
  'nexus_access_token',
  'nexus_refresh_token',
  'nexus_user',
  'nexus_workspace',
  'token',
  'access_token',
  'auth_token',
]);

const LEGACY_KEYS_TO_CLEAR = [
  'nexusCoreAvatar_v1',
  'nexusCoreExtendedSettings_v1',
  'nexusCoreWorkspaces_v1',
  'nexusCoreNotifications_v1',
];

function makeHandle(name, email) {
  const base = (email ? email.split('@')[0] : name || 'nexus')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return '@' + (base || 'nexus_user');
}

function getDomain(email) {
  if (email && email.includes('@')) {
    return email.split('@')[1].toLowerCase();
  }
  return 'nexuscore.io';
}

export function buildIdentity(user, workspace) {
  const email = user?.email || '';
  const name = user?.full_name || user?.name || (email ? email.split('@')[0] : 'Workspace Member');
  const domain = getDomain(email);
  const handle = user?.handle || makeHandle(name, email);
  const workspaceName =
    workspace?.name ||
    user?.workspace_name ||
    (name && name !== 'Workspace Member' ? name + ' Workspace' : 'NEXUS HQ');

  return {
    id: user?.id || '',
    name,
    email: email || 'user@' + domain,
    recoveryEmail: email ? 'security@' + domain : 'security@nexuscore.io',
    domain,
    handle,
    title: user?.role_title || user?.title || 'Platform Administrator',
    bio:
      user?.bio ||
      'Managing ' + workspaceName + ' telemetry, AI infrastructure, and enterprise access controls.',
    avatarUrl: user?.avatar_url || '',
    accountStatus: user?.account_status === 'paused' ? 'Paused' : 'Active',
    workspaceId: workspace?.id || user?.workspace_id || '',
    workspaceName,
    workspaceSlug: workspace?.slug || workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    workspacePlan: workspace?.plan || 'enterprise',
  };
}

let rawGetItem = null;
let rawSetItem = null;
let rawRemoveItem = null;

function readRaw(key) {
  try {
    return rawGetItem ? rawGetItem.call(window.localStorage, key) : window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key, value) {
  try {
    if (rawSetItem) rawSetItem.call(window.localStorage, key, value);
    else window.localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function removeRaw(key) {
  try {
    if (rawRemoveItem) rawRemoveItem.call(window.localStorage, key);
    else window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getActiveIdentity() {
  try {
    const raw = readRaw(ACTIVE_IDENTITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
    const fallbackRaw = readRaw('nexus_profile_v1');
    if (fallbackRaw) {
      const p = JSON.parse(fallbackRaw);
      if (p && typeof p === 'object') return buildIdentity(p, null);
    }
  } catch {
    // ignore
  }
  return buildIdentity(null, null);
}

export function setActiveIdentity(user, workspace) {
  if (!user) return null;
  const identity = buildIdentity(user, workspace);
  writeRaw(ACTIVE_IDENTITY_KEY, JSON.stringify(identity));
  writeRaw(
    'nexus_profile_v1',
    JSON.stringify({
      id: identity.id,
      name: identity.name,
      email: identity.email,
      handle: identity.handle,
      title: identity.title,
      bio: identity.bio,
      avatar_url: identity.avatarUrl,
      accountStatus: identity.accountStatus,
    })
  );
  LEGACY_KEYS_TO_CLEAR.forEach(removeRaw);
  return identity;
}

export function clearActiveIdentity() {
  removeRaw(ACTIVE_IDENTITY_KEY);
  removeRaw('nexus_profile_v1');
  LEGACY_KEYS_TO_CLEAR.forEach(removeRaw);
}

export function scopedKey(baseKey) {
  if (!baseKey || GLOBAL_STORAGE_KEYS.has(baseKey) || baseKey.includes('__u_')) {
    return baseKey;
  }
  const id = getActiveIdentity().id || 'guest';
  return baseKey + '__u_' + id;
}

export function hydrateIdentityString(str) {
  if (typeof str !== 'string') return str;
  const id = getActiveIdentity();
  return str
    .replace(/security@northstarlabs\.io/gi, id.recoveryEmail)
    .replace(/arif@northstarlabs\.io/gi, id.email)
    .replace(/northstarlabs\.io/gi, id.domain)
    .replace(/@arif_core/gi, id.handle)
    .replace(/Mohd Arif/gi, id.name)
    .replace(/Northstar Labs/gi, id.workspaceName);
}

export function hydrateIdentityData(value) {
  if (typeof value === 'string') return hydrateIdentityString(value);
  if (Array.isArray(value)) return value.map((item) => hydrateIdentityData(item));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = hydrateIdentityData(v);
    }
    return out;
  }
  return value;
}

let isolationInstalled = false;

export function installPerUserStorageIsolation() {
  if (isolationInstalled || typeof window === 'undefined' || !window.localStorage) return;
  isolationInstalled = true;

  const proto = Object.getPrototypeOf(window.localStorage);
  rawGetItem = proto.getItem;
  rawSetItem = proto.setItem;
  rawRemoveItem = proto.removeItem;

  const shouldScope = (target, key) => {
    if (target !== window.localStorage || typeof key !== 'string') return false;
    if (GLOBAL_STORAGE_KEYS.has(key) || key.includes('__u_')) return false;
    if (/token|jwt|auth/i.test(key)) return false;
    return true;
  };

  proto.getItem = function (key) {
    const finalKey = shouldScope(this, key) ? scopedKey(key) : key;
    return rawGetItem.call(this, finalKey);
  };

  proto.setItem = function (key, value) {
    const finalKey = shouldScope(this, key) ? scopedKey(key) : key;
    return rawSetItem.call(this, finalKey, value);
  };

  proto.removeItem = function (key) {
    const finalKey = shouldScope(this, key) ? scopedKey(key) : key;
    return rawRemoveItem.call(this, finalKey);
  };
}
