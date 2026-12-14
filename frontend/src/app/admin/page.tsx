"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import {
  API_BASE_URL,
  createAdminUserApi,
  fetchAdminUsersApi,
  fetchAuditLogApi,
  fetchFeatureFlagsApi,
  fetchMetricsApi,
  updateAdminUserApi,
  updateFeatureFlagsApi,
} from "@/lib/apiClient";
import {
  AuditEvent,
  AuthSession,
  FeatureFlags,
  ManagedUser,
  ROLE_META,
  SEEDED_USERS,
  UserRole,
  appendLocalAuditEvent,
  getServerSessionSnapshot,
  isAdminRole,
  loadLocalAuditEvents,
  loadLocalFeatureFlags,
  loadLocalUsers,
  loadSession,
  saveLocalFeatureFlags,
  saveLocalUsers,
  saveSession,
  signInWithCredentials,
  subscribeAuthChanges,
} from "@/lib/authStore";
import { loadReliefState } from "@/lib/reliefEngine";

const PERMISSION_MATRIX: Array<{
  capability: string;
  normalUser: string;
  admin: string;
  normalAllowed: boolean;
}> = [
  {
    capability: "Submit SOS / Help Reports (/report)",
    normalUser: "Allowed (Citizen & above)",
    admin: "Allowed",
    normalAllowed: true,
  },
  {
    capability: "Volunteer Task Feed & Delivery (/volunteer)",
    normalUser: "Allowed (Volunteer & above)",
    admin: "Allowed",
    normalAllowed: true,
  },
  {
    capability: "User & Role Management (Promote / Demote / Suspend)",
    normalUser: "Blocked (403 Forbidden)",
    admin: "Full Control",
    normalAllowed: false,
  },
  {
    capability: "System Feature Flags (AI Triage, Optimizer, Scout)",
    normalUser: "Read-only / Blocked",
    admin: "Read & Toggle Live",
    normalAllowed: false,
  },
  {
    capability: "Provision Privileged Accounts (NGO / Coordinator / Admin)",
    normalUser: "Blocked (Self-register limited to Citizen/Volunteer)",
    admin: "Allowed for All Roles",
    normalAllowed: false,
  },
  {
    capability: "Append-Only Governance Audit Log",
    normalUser: "Blocked for Citizen / Volunteer / NGO",
    admin: "Full Inspection",
    normalAllowed: false,
  },
];

const ALL_ROLES: UserRole[] = [
  "citizen",
  "volunteer",
  "ngo_manager",
  "coordinator",
  "admin",
];

export default function AdminDashboardPage() {
  const session = useSyncExternalStore(
    subscribeAuthChanges,
    loadSession,
    getServerSessionSnapshot
  );
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Login form state
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Admin console state
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [flags, setFlags] = useState<FeatureFlags>({
    ai_extraction: true,
    use_optimizer: true,
    silent_zone_scouting: true,
  });
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [metrics, setMetrics] = useState({
    reports_total: 0,
    clusters_total: 0,
    tasks_total: 0,
    audit_events_total: 0,
  });
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<"all" | "normal" | "admin">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // New user form
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("citizen");

  const hydrateDashboard = useCallback(async (activeSession: AuthSession | null) => {
    if (!activeSession || !isAdminRole(activeSession.role)) {
      return;
    }

    if (API_BASE_URL && activeSession.accessToken && activeSession.mode === "api") {
      try {
        const [apiUsers, apiFlags, apiMetrics, apiAudit] = await Promise.all([
          fetchAdminUsersApi(activeSession.accessToken),
          fetchFeatureFlagsApi(),
          fetchMetricsApi(),
          fetchAuditLogApi(activeSession.accessToken),
        ]);
        if (apiUsers) {
          setUsers(
            apiUsers.map((u) => ({
              ...u,
              role: u.role as UserRole,
            }))
          );
        }
        if (apiFlags) {
          setFlags({
            ai_extraction: Boolean(apiFlags.ai_extraction),
            use_optimizer: Boolean(apiFlags.use_optimizer),
            silent_zone_scouting: Boolean(apiFlags.silent_zone_scouting),
          });
        }
        if (apiMetrics) {
          setMetrics({
            reports_total: apiMetrics.reports_total,
            clusters_total: apiMetrics.clusters_total,
            tasks_total: apiMetrics.tasks_total,
            audit_events_total: apiMetrics.audit_events_total,
          });
        }
        if (apiAudit) {
          setAuditEvents(
            [...apiAudit].reverse().map((e) => ({
              ...e,
              created_at: e.created_at || new Date().toISOString(),
            }))
          );
        }
        return;
      } catch {
        // Fall back to local state if API is unreachable
      }
    }

    const localUsers = loadLocalUsers();
    const localFlags = loadLocalFeatureFlags();
    const localAudit = loadLocalAuditEvents();
    const relief = loadReliefState();

    setUsers(localUsers);
    setFlags(localFlags);
    setAuditEvents(localAudit);
    setMetrics({
      reports_total: relief.reports.length,
      clusters_total: relief.clusters.length,
      tasks_total: relief.tasks.length,
      audit_events_total: localAudit.length,
    });
  }, []);

  useEffect(() => {
    if (!session || !isAdminRole(session.role)) return;
    let cancelled = false;
    (async () => {
      if (!cancelled) {
        await hydrateDashboard(session);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session, hydrateDashboard]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signed = await signInWithCredentials(emailInput, passwordInput);
      setEmailInput("");
      setPasswordInput("");
      await hydrateDashboard(signed);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleQuickDemoSignIn = async (demoEmail: string) => {
    const match = SEEDED_USERS.find((u) => u.email === demoEmail);
    if (!match?.password) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signed = await signInWithCredentials(match.email, match.password);
      await hydrateDashboard(signed);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateUser = async (
    targetEmail: string,
    patch: { role?: UserRole; is_active?: boolean }
  ) => {
    if (!session) return;
    setActionError(null);
    setActionNotice(null);

    if (targetEmail.toLowerCase() === session.email.toLowerCase()) {
      if (patch.is_active === false) {
        setActionError("Administrators cannot suspend their own account.");
        return;
      }
      if (patch.role && patch.role !== "admin") {
        setActionError("Administrators cannot demote their own role.");
        return;
      }
    }

    if (API_BASE_URL && session.accessToken && session.mode === "api") {
      try {
        await updateAdminUserApi(session.accessToken, targetEmail, patch);
        setActionNotice(`Updated ${targetEmail}`);
        await hydrateDashboard(session);
        return;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Update failed.");
        return;
      }
    }

    const updated = users.map((u) =>
      u.email.toLowerCase() === targetEmail.toLowerCase()
        ? {
            ...u,
            role: patch.role ?? u.role,
            is_active: patch.is_active ?? u.is_active,
          }
        : u
    );
    saveLocalUsers(updated);
    setUsers(updated);
    const nextAudit = appendLocalAuditEvent({
      actor_role: session.role,
      module: "admin",
      action: "user_updated",
      entity_type: "user",
      entity_id: targetEmail,
      payload: patch as Record<string, unknown>,
    });
    setAuditEvents(nextAudit);
    setActionNotice(`Updated ${targetEmail}`);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setActionError(null);
    setActionNotice(null);

    const emailNorm = newEmail.trim().toLowerCase();
    if (!emailNorm || !newFullName.trim() || newPassword.length < 8) {
      setActionError("Provide a valid name, email, and 8+ character password.");
      return;
    }

    if (API_BASE_URL && session.accessToken && session.mode === "api") {
      try {
        await createAdminUserApi(session.accessToken, {
          email: emailNorm,
          full_name: newFullName.trim(),
          password: newPassword,
          role: newRole,
        });
        setActionNotice(`Created ${emailNorm} (${ROLE_META[newRole].label})`);
        setNewFullName("");
        setNewEmail("");
        setNewPassword("");
        setNewRole("citizen");
        await hydrateDashboard(session);
        return;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Create failed.");
        return;
      }
    }

    if (users.some((u) => u.email.toLowerCase() === emailNorm)) {
      setActionError("An account with this email already exists.");
      return;
    }

    const created: ManagedUser = {
      id: `usr-${Date.now()}`,
      email: emailNorm,
      full_name: newFullName.trim(),
      role: newRole,
      is_active: true,
      password: newPassword,
    };
    const nextUsers = [...users, created];
    saveLocalUsers(nextUsers);
    setUsers(nextUsers);
    const nextAudit = appendLocalAuditEvent({
      actor_role: session.role,
      module: "admin",
      action: "user_created",
      entity_type: "user",
      entity_id: created.id,
      payload: { email: emailNorm, role: newRole },
    });
    setAuditEvents(nextAudit);
    setActionNotice(`Created ${emailNorm} (${ROLE_META[newRole].label})`);
    setNewFullName("");
    setNewEmail("");
    setNewPassword("");
    setNewRole("citizen");
  };

  const handleToggleFlag = async (key: keyof FeatureFlags) => {
    if (!session) return;
    setActionError(null);
    setActionNotice(null);
    const nextFlags: FeatureFlags = { ...flags, [key]: !flags[key] };

    if (API_BASE_URL && session.accessToken && session.mode === "api") {
      try {
        const res = await updateFeatureFlagsApi(session.accessToken, {
          [key]: nextFlags[key],
        });
        if (res) {
          setFlags({
            ai_extraction: Boolean(res.ai_extraction),
            use_optimizer: Boolean(res.use_optimizer),
            silent_zone_scouting: Boolean(res.silent_zone_scouting),
          });
        }
        setActionNotice(`Feature flag "${key}" set to ${String(nextFlags[key])}`);
        await hydrateDashboard(session);
        return;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Flag update failed.");
        return;
      }
    }

    saveLocalFeatureFlags(nextFlags);
    setFlags(nextFlags);
    const nextAudit = appendLocalAuditEvent({
      actor_role: session.role,
      module: "admin",
      action: "feature_flags_updated",
      entity_type: "config",
      entity_id: "feature_flags",
      payload: nextFlags as unknown as Record<string, unknown>,
    });
    setAuditEvents(nextAudit);
    setActionNotice(`Feature flag "${key}" set to ${String(nextFlags[key])}`);
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (tierFilter === "admin" && !isAdminRole(u.role)) return false;
      if (tierFilter === "normal" && isAdminRole(u.role)) return false;
      if (q) {
        return (
          u.email.toLowerCase().includes(q) ||
          u.full_name.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, tierFilter, searchQuery]);

  const adminCount = useMemo(
    () => users.filter((u) => isAdminRole(u.role)).length,
    [users]
  );
  const normalCount = users.length - adminCount;

  const isAdmin = isAdminRole(session?.role);

  return (
    <main>
      <SiteHeader active="admin" />

      {/* Hero */}
      <section className="rg-hero-compact">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "16px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Governance &amp; Role Differentiation · /admin
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(30px, 4.4vw, 54px)",
              lineHeight: 1.04,
            }}
          >
            {!mounted || !session
              ? "Sign in to verify your access level."
              : isAdmin
              ? "Admin Console — Full System Governance."
              : "Normal User Session — Admin Console Restricted."}
          </h1>

          {mounted && session && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "12px",
                padding: "12px 16px",
                border: isAdmin ? "1px solid #F05A22" : "1px solid #5E584B",
                background: isAdmin ? "#241914" : "#1D2023",
                borderRadius: "2px",
              }}
            >
              <span
                style={{
                  padding: "4px 8px",
                  fontSize: "11px",
                  fontFamily: "var(--font-mono), monospace",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  background: isAdmin ? "#F05A22" : "#2B2822",
                  color: isAdmin ? "#16181A" : "#F1EDE4",
                  fontWeight: 700,
                  borderRadius: "2px",
                }}
              >
                {isAdmin ? "ADMIN · ELEVATED" : `NORMAL USER · ${ROLE_META[session.role].label.toUpperCase()}`}
              </span>
              <span style={{ fontSize: "14px", color: "#F1EDE4" }}>
                {session.fullName} ({session.email})
              </span>
              <span
                style={{
                  fontSize: "12px",
                  fontFamily: "var(--font-mono), monospace",
                  color: "#B9B2A0",
                }}
              >
                Mode: {session.mode === "api" ? "Live API" : "Local Sandbox"}
              </span>
              <div style={{ marginLeft: "auto", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleQuickDemoSignIn("admin@reliefgrid.in")}
                    className="rg-btn-primary"
                    style={{ minHeight: "36px", padding: "0 14px", fontSize: "13px" }}
                  >
                    Switch to Admin
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleQuickDemoSignIn("citizen@reliefgrid.in")}
                    className="rg-btn-secondary"
                    style={{ minHeight: "36px", padding: "0 14px", fontSize: "13px" }}
                  >
                    Preview Normal User
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => saveSession(null)}
                  className="rg-btn-secondary"
                  style={{ minHeight: "36px", padding: "0 14px", fontSize: "13px" }}
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Body */}
      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "36px" }}
        >
          {/* STATE A: UNAUTHENTICATED */}
          {(!mounted || !session) && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: "28px",
                alignItems: "start",
              }}
            >
              {/* Sign-in form */}
              <form
                onSubmit={handleLoginSubmit}
                style={{
                  border: "2px solid #16181A",
                  padding: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                  background: "#FFFFFF",
                }}
              >
                <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                  Account Sign-In
                </div>
                <h2 className="rg-display" style={{ fontSize: "24px" }}>
                  Authenticate with email &amp; password
                </h2>
                {authError && (
                  <div
                    role="alert"
                    style={{
                      padding: "10px 12px",
                      background: "#3A2218",
                      color: "#F1EDE4",
                      fontSize: "14px",
                      borderRadius: "2px",
                    }}
                  >
                    {authError}
                  </div>
                )}
                <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <span className="rg-eyebrow" style={{ fontSize: "11px" }}>
                    Email
                  </span>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@reliefgrid.in or citizen@reliefgrid.in"
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #5E584B",
                      borderRadius: "2px",
                      background: "#F1EDE4",
                      color: "#16181A",
                    }}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <span className="rg-eyebrow" style={{ fontSize: "11px" }}>
                    Password
                  </span>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #5E584B",
                      borderRadius: "2px",
                      background: "#F1EDE4",
                      color: "#16181A",
                    }}
                  />
                </label>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="rg-btn-primary"
                >
                  {authLoading ? "Signing in..." : "Sign In"}
                </button>
              </form>

              {/* Quick comparison demo cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="rg-eyebrow" style={{ color: "#5E584B" }}>
                  Quick Role Comparison (Demo Accounts)
                </div>

                <div
                  style={{
                    border: "1px solid #5E584B",
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    background: "#F1EDE4",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "18px" }}>Normal User (Citizen)</strong>
                    <span
                      style={{
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: "11px",
                        padding: "2px 6px",
                        border: "1px solid #5E584B",
                      }}
                    >
                      STANDARD TIER
                    </span>
                  </div>
                  <p style={{ fontSize: "14px", color: "#5E584B", lineHeight: 1.45 }}>
                    Can submit help requests and track status, but is blocked (403) from
                    user management, feature flags, and system audit logs.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleQuickDemoSignIn("citizen@reliefgrid.in")}
                    style={{
                      alignSelf: "flex-start",
                      padding: "8px 14px",
                      border: "1px solid #16181A",
                      background: "transparent",
                      color: "#16181A",
                      fontWeight: 700,
                      cursor: "pointer",
                      borderRadius: "2px",
                    }}
                  >
                    Sign in as Normal User (citizen@reliefgrid.in)
                  </button>
                </div>

                <div
                  style={{
                    border: "2px solid #F05A22",
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    background: "#16181A",
                    color: "#F1EDE4",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "18px" }}>Administrator</strong>
                    <span
                      style={{
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: "11px",
                        padding: "2px 6px",
                        background: "#F05A22",
                        color: "#16181A",
                        fontWeight: 700,
                      }}
                    >
                      ADMIN TIER
                    </span>
                  </div>
                  <p style={{ fontSize: "14px", color: "#B9B2A0", lineHeight: 1.45 }}>
                    Full governance: manage all users, promote or suspend accounts,
                    toggle AI/optimizer feature flags, and inspect the audit log.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleQuickDemoSignIn("admin@reliefgrid.in")}
                    className="rg-btn-primary"
                    style={{ alignSelf: "flex-start", minHeight: "40px", fontSize: "15px" }}
                  >
                    Sign in as Admin (admin@reliefgrid.in)
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {SEEDED_USERS.filter(
                    (u) => u.role !== "citizen" && u.role !== "admin"
                  ).map((u) => (
                    <button
                      key={u.email}
                      type="button"
                      onClick={() => handleQuickDemoSignIn(u.email)}
                      style={{
                        padding: "6px 10px",
                        fontSize: "12px",
                        fontFamily: "var(--font-mono), monospace",
                        border: "1px solid #5E584B",
                        background: "transparent",
                        color: "#16181A",
                        cursor: "pointer",
                        borderRadius: "2px",
                      }}
                    >
                      Test {ROLE_META[u.role].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STATE B: NORMAL USER (RESTRICTED) */}
          {mounted && session && !isAdmin && (
            <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
              <div
                style={{
                  border: "2px solid #C23B0B",
                  background: "#16181A",
                  color: "#F1EDE4",
                  padding: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
                  403 · Admin Privileges Required
                </div>
                <h2 className="rg-display" style={{ fontSize: "28px" }}>
                  You are signed in as a Normal User ({ROLE_META[session.role].label}).
                </h2>
                <p style={{ fontSize: "15px", color: "#B9B2A0", lineHeight: 1.5, maxWidth: "680px" }}>
                  {ROLE_META[session.role].summary} User management, role assignment,
                  feature flags, and governance audit controls are restricted to{" "}
                  <strong style={{ color: "#F1EDE4" }}>Admin</strong> accounts.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", paddingTop: "6px" }}>
                  <Link href="/report" className="rg-btn-primary">
                    Go to Need Help (/report)
                  </Link>
                  <Link href="/volunteer" className="rg-btn-secondary">
                    Go to Volunteer Feed
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleQuickDemoSignIn("admin@reliefgrid.in")}
                    className="rg-btn-secondary"
                  >
                    Switch to Admin Account
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STATE C: ADMIN DASHBOARD */}
          {mounted && session && isAdmin && (
            <div style={{ display: "flex", flexDirection: "column", gap: "36px" }}>
              {(actionNotice || actionError) && (
                <div
                  role="status"
                  style={{
                    padding: "12px 16px",
                    background: actionError ? "#3A2218" : "#1B3A24",
                    color: "#F1EDE4",
                    border: actionError ? "1px solid #C23B0B" : "1px solid #2F6B3A",
                    borderRadius: "2px",
                    fontSize: "14px",
                  }}
                >
                  {actionError || actionNotice}
                </div>
              )}

              {/* KPI Strip */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "14px",
                }}
              >
                {[
                  {
                    label: "Registered Users",
                    value: `${users.length}`,
                    sub: `${adminCount} Admin · ${normalCount} Normal`,
                  },
                  {
                    label: "Intake Reports",
                    value: `${metrics.reports_total}`,
                    sub: "Active SOS / field intake",
                  },
                  {
                    label: "Need Clusters",
                    value: `${metrics.clusters_total}`,
                    sub: "Triaged demand groups",
                  },
                  {
                    label: "Dispatch Tasks",
                    value: `${metrics.tasks_total}`,
                    sub: "Assigned relief runs",
                  },
                  {
                    label: "Audit Events",
                    value: `${auditEvents.length}`,
                    sub: "Append-only governance log",
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    style={{
                      border: "1px solid #16181A",
                      padding: "16px",
                      background: "#FFFFFF",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                      {kpi.label}
                    </span>
                    <span className="rg-display" style={{ fontSize: "32px", lineHeight: 1 }}>
                      {kpi.value}
                    </span>
                    <span style={{ fontSize: "12px", color: "#5E584B" }}>{kpi.sub}</span>
                  </div>
                ))}
              </div>

              {/* User & Role Management */}
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                      User &amp; Role Management
                    </div>
                    <h2 className="rg-display" style={{ fontSize: "26px" }}>
                      Differentiate &amp; manage Normal Users vs. Admins
                    </h2>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    {(["all", "normal", "admin"] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setTierFilter(tier)}
                        style={{
                          padding: "6px 12px",
                          fontSize: "12px",
                          fontFamily: "var(--font-mono), monospace",
                          textTransform: "uppercase",
                          border: "1px solid #16181A",
                          background: tierFilter === tier ? "#16181A" : "transparent",
                          color: tierFilter === tier ? "#F1EDE4" : "#16181A",
                          cursor: "pointer",
                          borderRadius: "2px",
                        }}
                      >
                        {tier === "all"
                          ? `All (${users.length})`
                          : tier === "normal"
                          ? `Normal (${normalCount})`
                          : `Admins (${adminCount})`}
                      </button>
                    ))}
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by email or name..."
                      style={{
                        padding: "6px 10px",
                        fontSize: "14px",
                        border: "1px solid #5E584B",
                        borderRadius: "2px",
                        background: "#FFFFFF",
                        color: "#16181A",
                      }}
                    />
                  </div>
                </div>

                <div style={{ overflowX: "auto", border: "1px solid #16181A", background: "#FFFFFF" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      textAlign: "left",
                      fontSize: "14px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#16181A", color: "#F1EDE4" }}>
                        <th style={{ padding: "12px 14px" }}>User</th>
                        <th style={{ padding: "12px 14px" }}>Tier</th>
                        <th style={{ padding: "12px 14px" }}>Role</th>
                        <th style={{ padding: "12px 14px" }}>Status</th>
                        <th style={{ padding: "12px 14px" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => {
                        const isSelf = u.email.toLowerCase() === session.email.toLowerCase();
                        const rowAdmin = isAdminRole(u.role);
                        return (
                          <tr
                            key={u.email}
                            style={{ borderBottom: "1px solid #D8D1C2" }}
                          >
                            <td style={{ padding: "12px 14px" }}>
                              <div style={{ fontWeight: 700 }}>
                                {u.full_name}{" "}
                                {isSelf && (
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontFamily: "var(--font-mono), monospace",
                                      padding: "1px 5px",
                                      background: "#16181A",
                                      color: "#F1EDE4",
                                      marginLeft: "6px",
                                    }}
                                  >
                                    YOU
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: "12px", color: "#5E584B" }}>{u.email}</div>
                            </td>
                            <td style={{ padding: "12px 14px" }}>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "3px 7px",
                                  fontSize: "11px",
                                  fontFamily: "var(--font-mono), monospace",
                                  letterSpacing: "0.06em",
                                  textTransform: "uppercase",
                                  background: rowAdmin ? "#F05A22" : "#E5DFD2",
                                  color: "#16181A",
                                  fontWeight: rowAdmin ? 700 : 500,
                                  borderRadius: "2px",
                                }}
                              >
                                {rowAdmin ? "Admin" : "Normal User"}
                              </span>
                            </td>
                            <td style={{ padding: "12px 14px" }}>
                              <select
                                aria-label={`Role for ${u.email}`}
                                value={u.role}
                                disabled={isSelf}
                                onChange={(e) =>
                                  handleUpdateUser(u.email, {
                                    role: e.target.value as UserRole,
                                  })
                                }
                                style={{
                                  padding: "6px 8px",
                                  fontSize: "13px",
                                  border: "1px solid #5E584B",
                                  borderRadius: "2px",
                                  background: isSelf ? "#EEEAE0" : "#FFFFFF",
                                  color: "#16181A",
                                }}
                              >
                                {ALL_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {ROLE_META[r].label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td style={{ padding: "12px 14px" }}>
                              <span
                                style={{
                                  fontFamily: "var(--font-mono), monospace",
                                  fontSize: "12px",
                                  color: u.is_active ? "#2F6B3A" : "#C23B0B",
                                  fontWeight: 700,
                                }}
                              >
                                {u.is_active ? "ACTIVE" : "SUSPENDED"}
                              </span>
                            </td>
                            <td style={{ padding: "12px 14px" }}>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() =>
                                  handleUpdateUser(u.email, { is_active: !u.is_active })
                                }
                                style={{
                                  padding: "6px 10px",
                                  fontSize: "12px",
                                  fontFamily: "var(--font-mono), monospace",
                                  border: "1px solid #16181A",
                                  background: isSelf ? "#EEEAE0" : "transparent",
                                  color: isSelf ? "#5E584B" : "#16181A",
                                  cursor: isSelf ? "not-allowed" : "pointer",
                                  borderRadius: "2px",
                                }}
                              >
                                {u.is_active ? "Suspend" : "Activate"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Provision new user */}
                <form
                  onSubmit={handleCreateUser}
                  style={{
                    border: "1px solid #5E584B",
                    padding: "18px",
                    background: "#E8E2D4",
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: "12px",
                    alignItems: "end",
                  }}
                >
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span className="rg-eyebrow" style={{ fontSize: "10px" }}>
                      Full Name
                    </span>
                    <input
                      type="text"
                      required
                      value={newFullName}
                      onChange={(e) => setNewFullName(e.target.value)}
                      placeholder="Priya Deshmukh"
                      style={{
                        padding: "8px 10px",
                        border: "1px solid #5E584B",
                        background: "#FFFFFF",
                        color: "#16181A",
                      }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span className="rg-eyebrow" style={{ fontSize: "10px" }}>
                      Email
                    </span>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="priya@reliefgrid.in"
                      style={{
                        padding: "8px 10px",
                        border: "1px solid #5E584B",
                        background: "#FFFFFF",
                        color: "#16181A",
                      }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span className="rg-eyebrow" style={{ fontSize: "10px" }}>
                      Temp Password (8+ chars)
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      style={{
                        padding: "8px 10px",
                        border: "1px solid #5E584B",
                        background: "#FFFFFF",
                        color: "#16181A",
                      }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span className="rg-eyebrow" style={{ fontSize: "10px" }}>
                      Assigned Role
                    </span>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as UserRole)}
                      style={{
                        padding: "8px 10px",
                        border: "1px solid #5E584B",
                        background: "#FFFFFF",
                        color: "#16181A",
                      }}
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_META[r].label} ({ROLE_META[r].tier})
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    className="rg-btn-primary"
                    style={{ minHeight: "40px", fontSize: "14px" }}
                  >
                    + Provision User
                  </button>
                </form>
              </div>

              {/* Feature Flags */}
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                    System Configuration
                  </div>
                  <h2 className="rg-display" style={{ fontSize: "24px" }}>
                    Admin-Only Feature Flags
                  </h2>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "14px",
                  }}
                >
                  {(
                    [
                      {
                        key: "ai_extraction",
                        title: "AI Multilingual Triage",
                        desc: "Extract need type, headcount, and urgency from Hindi/Marathi/English reports.",
                      },
                      {
                        key: "use_optimizer",
                        title: "Dispatch Optimizer",
                        desc: "Match vehicles, boats, and volunteers under road-cutoff constraints.",
                      },
                      {
                        key: "silent_zone_scouting",
                        title: "Silent-Zone Scouting",
                        desc: "Trigger one-tap volunteer scout checks in high-risk wards with zero reports.",
                      },
                    ] as const
                  ).map((item) => {
                    const enabled = flags[item.key];
                    return (
                      <div
                        key={item.key}
                        style={{
                          border: "1px solid #16181A",
                          padding: "16px",
                          background: "#FFFFFF",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: "12px",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "16px" }}>{item.title}</div>
                          <p style={{ fontSize: "13px", color: "#5E584B", marginTop: "4px" }}>
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleFlag(item.key)}
                          style={{
                            padding: "8px 12px",
                            fontFamily: "var(--font-mono), monospace",
                            fontSize: "12px",
                            fontWeight: 700,
                            border: "1px solid #16181A",
                            background: enabled ? "#2F6B3A" : "#D8D1C2",
                            color: enabled ? "#F1EDE4" : "#16181A",
                            cursor: "pointer",
                            borderRadius: "2px",
                          }}
                        >
                          {enabled ? "ENABLED · Click to Disable" : "DISABLED · Click to Enable"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Audit Log */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                    Governance Trail
                  </div>
                  <h2 className="rg-display" style={{ fontSize: "24px" }}>
                    Append-Only Audit Log
                  </h2>
                </div>
                <div style={{ overflowX: "auto", border: "1px solid #16181A", background: "#FFFFFF" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      textAlign: "left",
                      fontSize: "13px",
                      fontFamily: "var(--font-mono), monospace",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#16181A", color: "#F1EDE4" }}>
                        <th style={{ padding: "10px 12px" }}>#</th>
                        <th style={{ padding: "10px 12px" }}>Actor Role</th>
                        <th style={{ padding: "10px 12px" }}>Module</th>
                        <th style={{ padding: "10px 12px" }}>Action</th>
                        <th style={{ padding: "10px 12px" }}>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditEvents.slice(0, 15).map((ev) => (
                        <tr key={ev.id} style={{ borderBottom: "1px solid #E5DFD2" }}>
                          <td style={{ padding: "8px 12px" }}>{ev.id}</td>
                          <td style={{ padding: "8px 12px", fontWeight: 700 }}>{ev.actor_role}</td>
                          <td style={{ padding: "8px 12px" }}>{ev.module}</td>
                          <td style={{ padding: "8px 12px" }}>{ev.action}</td>
                          <td style={{ padding: "8px 12px", color: "#5E584B" }}>
                            {JSON.stringify(ev.payload)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Always-visible Permission Matrix comparing Normal User vs Admin */}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div>
              <div className="rg-eyebrow" style={{ color: "#5E584B" }}>
                Access Control Matrix
              </div>
              <h2 className="rg-display" style={{ fontSize: "24px" }}>
                Normal User vs. Admin Capabilities
              </h2>
            </div>
            <div style={{ overflowX: "auto", border: "1px solid #16181A", background: "#FFFFFF" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  textAlign: "left",
                  fontSize: "14px",
                }}
              >
                <thead>
                  <tr style={{ background: "#16181A", color: "#F1EDE4" }}>
                    <th style={{ padding: "12px 14px" }}>Capability</th>
                    <th style={{ padding: "12px 14px" }}>Normal User (Citizen / Volunteer / NGO / Coord)</th>
                    <th style={{ padding: "12px 14px", color: "#F05A22" }}>Admin</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_MATRIX.map((row) => (
                    <tr key={row.capability} style={{ borderBottom: "1px solid #D8D1C2" }}>
                      <td style={{ padding: "12px 14px", fontWeight: 700 }}>{row.capability}</td>
                      <td
                        style={{
                          padding: "12px 14px",
                          color: row.normalAllowed ? "#2F6B3A" : "#C23B0B",
                          fontWeight: 500,
                        }}
                      >
                        {row.normalUser}
                      </td>
                      <td style={{ padding: "12px 14px", color: "#2F6B3A", fontWeight: 700 }}>
                        {row.admin}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
