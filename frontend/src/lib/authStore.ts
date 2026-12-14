import { API_BASE_URL, loginApi } from "@/lib/apiClient";

export type UserRole =
  | "citizen"
  | "volunteer"
  | "ngo_manager"
  | "coordinator"
  | "admin";

export interface AuthSession {
  email: string;
  fullName: string;
  role: UserRole;
  accessToken: string | null;
  mode: "api" | "local";
}

export interface ManagedUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  password?: string;
}

export interface FeatureFlags {
  ai_extraction: boolean;
  use_optimizer: boolean;
  silent_zone_scouting: boolean;
}

export interface AuditEvent {
  id: number;
  actor_role: string;
  module: string;
  action: string;
  entity_type: string;
  entity_id: string;
  payload: Record<string, unknown>;
  created_at: string;
}

const SESSION_KEY = "reliefgrid_auth_session_v1";
const USERS_KEY = "reliefgrid_local_users_v1";
const FLAGS_KEY = "reliefgrid_local_flags_v1";
const AUDIT_KEY = "reliefgrid_local_audit_v1";
const AUTH_EVENT = "rg-auth-changed";

export const ROLE_META: Record<
  UserRole,
  { label: string; tier: "Admin" | "Normal User"; summary: string }
> = {
  citizen: {
    label: "Citizen",
    tier: "Normal User",
    summary: "Submit help requests and track delivery status.",
  },
  volunteer: {
    label: "Volunteer",
    tier: "Normal User",
    summary: "Accept assigned routes, send scout pings, confirm delivery.",
  },
  ngo_manager: {
    label: "NGO Manager",
    tier: "Normal User",
    summary: "Manage warehouse stock, vehicles, and dispatch queues.",
  },
  coordinator: {
    label: "Coordinator",
    tier: "Normal User",
    summary: "Monitor command center, escalations, and situation reports.",
  },
  admin: {
    label: "Admin",
    tier: "Admin",
    summary: "Full governance: user roles, account status, feature flags, audit log.",
  },
};

export const SEEDED_USERS: ManagedUser[] = [
  {
    id: "usr-citizen-01",
    email: "citizen@reliefgrid.in",
    full_name: "Asha Citizen",
    role: "citizen",
    is_active: true,
    password: "CitizenPass!123",
  },
  {
    id: "usr-volunteer-02",
    email: "volunteer@reliefgrid.in",
    full_name: "Rohan Volunteer",
    role: "volunteer",
    is_active: true,
    password: "VolunteerPass!123",
  },
  {
    id: "usr-ngo-03",
    email: "ngo@reliefgrid.in",
    full_name: "Meera NGO Manager",
    role: "ngo_manager",
    is_active: true,
    password: "NgoPass!123",
  },
  {
    id: "usr-coord-04",
    email: "coordinator@reliefgrid.in",
    full_name: "Vikram Coordinator",
    role: "coordinator",
    is_active: true,
    password: "CoordinatorPass!123",
  },
  {
    id: "usr-admin-05",
    email: "admin@reliefgrid.in",
    full_name: "ReliefGrid Admin",
    role: "admin",
    is_active: true,
    password: "AdminPass!123",
  },
];

const DEFAULT_FLAGS: FeatureFlags = {
  ai_extraction: true,
  use_optimizer: true,
  silent_zone_scouting: true,
};

const DEFAULT_AUDIT: AuditEvent[] = [
  {
    id: 1,
    actor_role: "admin",
    module: "admin",
    action: "system_initialized",
    entity_type: "config",
    entity_id: "feature_flags",
    payload: { ai_extraction: true, use_optimizer: true, silent_zone_scouting: true },
    created_at: new Date().toISOString(),
  },
];

export function isAdminRole(role?: string | null): boolean {
  return role === "admin";
}

let cachedSessionRaw: string | null = null;
let cachedSessionVal: AuthSession | null = null;

export function loadSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw === cachedSessionRaw) {
      return cachedSessionVal;
    }
    cachedSessionRaw = raw;
    if (!raw) {
      cachedSessionVal = null;
      return null;
    }
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.email || !parsed?.role) {
      cachedSessionVal = null;
      return null;
    }
    cachedSessionVal = parsed;
    return parsed;
  } catch {
    cachedSessionVal = null;
    return null;
  }
}

export function getServerSessionSnapshot(): AuthSession | null {
  return null;
}

export function saveSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return;
  if (session) {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(SESSION_KEY);
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function subscribeAuthChanges(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onChange();
  window.addEventListener(AUTH_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(AUTH_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function loadLocalUsers(): ManagedUser[] {
  if (typeof window === "undefined") return SEEDED_USERS;
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) {
      window.localStorage.setItem(USERS_KEY, JSON.stringify(SEEDED_USERS));
      return SEEDED_USERS;
    }
    const parsed = JSON.parse(raw) as ManagedUser[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_USERS;
  } catch {
    return SEEDED_USERS;
  }
}

export function saveLocalUsers(users: ManagedUser[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function loadLocalFeatureFlags(): FeatureFlags {
  if (typeof window === "undefined") return DEFAULT_FLAGS;
  try {
    const raw = window.localStorage.getItem(FLAGS_KEY);
    if (!raw) return DEFAULT_FLAGS;
    return { ...DEFAULT_FLAGS, ...(JSON.parse(raw) as Partial<FeatureFlags>) };
  } catch {
    return DEFAULT_FLAGS;
  }
}

export function saveLocalFeatureFlags(flags: FeatureFlags): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(FLAGS_KEY, JSON.stringify(flags));
}

export function loadLocalAuditEvents(): AuditEvent[] {
  if (typeof window === "undefined") return DEFAULT_AUDIT;
  try {
    const raw = window.localStorage.getItem(AUDIT_KEY);
    if (!raw) return DEFAULT_AUDIT;
    const parsed = JSON.parse(raw) as AuditEvent[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AUDIT;
  } catch {
    return DEFAULT_AUDIT;
  }
}

export function appendLocalAuditEvent(
  event: Omit<AuditEvent, "id" | "created_at">
): AuditEvent[] {
  const existing = loadLocalAuditEvents();
  const next: AuditEvent[] = [
    {
      ...event,
      id: existing.length + 1,
      created_at: new Date().toISOString(),
    },
    ...existing,
  ];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(AUDIT_KEY, JSON.stringify(next.slice(0, 100)));
  }
  return next;
}

export async function signInWithCredentials(
  email: string,
  password: string
): Promise<AuthSession> {
  const norm = email.trim().toLowerCase();
  if (API_BASE_URL) {
    const res = await loginApi(norm, password);
    if (res) {
      const session: AuthSession = {
        email: res.email,
        fullName: res.full_name || res.email,
        role: res.role as UserRole,
        accessToken: res.access_token,
        mode: "api",
      };
      saveSession(session);
      return session;
    }
  }

  const users = loadLocalUsers();
  const found = users.find((u) => u.email.toLowerCase() === norm);
  if (!found || (found.password && found.password !== password)) {
    throw new Error("Invalid email or password.");
  }
  if (!found.is_active) {
    throw new Error("Account is suspended. Contact an administrator.");
  }

  appendLocalAuditEvent({
    actor_role: found.role,
    module: "auth",
    action: "user_logged_in",
    entity_type: "user",
    entity_id: found.id,
    payload: { email: found.email, mode: "local" },
  });

  const session: AuthSession = {
    email: found.email,
    fullName: found.full_name,
    role: found.role,
    accessToken: null,
    mode: "local",
  };
  saveSession(session);
  return session;
}
