export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  role: string;
  email: string;
  full_name?: string;
}

export async function loginApi(
  email: string,
  password: string
): Promise<AuthTokenResponse | null> {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (res.status === 403) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || "Account is suspended.");
  }
  if (!res.ok) {
    throw new Error("Invalid email or password.");
  }
  return (await res.json()) as AuthTokenResponse;
}

export async function fetchAdminUsersApi(token: string) {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Failed to load users (${res.status})`);
  return (await res.json()) as Array<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    is_active: boolean;
  }>;
}

export async function createAdminUserApi(
  token: string,
  payload: { email: string; full_name: string; password: string; role: string }
) {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || "Failed to create user");
  }
  return await res.json();
}

export async function updateAdminUserApi(
  token: string,
  email: string,
  payload: { role?: string; is_active?: boolean }
) {
  if (!API_BASE_URL) return null;
  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(email)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || "Failed to update user");
  }
  return await res.json();
}

export async function fetchFeatureFlagsApi() {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/feature-flags`);
  if (!res.ok) return null;
  return (await res.json()) as Record<string, boolean>;
}

export async function updateFeatureFlagsApi(
  token: string,
  payload: Record<string, boolean>
) {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/feature-flags`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update feature flags");
  return (await res.json()) as Record<string, boolean>;
}

export async function fetchMetricsApi() {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/metrics`);
  if (!res.ok) return null;
  return (await res.json()) as {
    reports_total: number;
    clusters_total: number;
    tasks_total: number;
    audit_events_total: number;
    feature_flags: Record<string, boolean>;
  };
}

export async function fetchAuditLogApi(token: string) {
  if (!API_BASE_URL) return null;
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/audit-log`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return (await res.json()) as Array<{
    id: number;
    actor_role: string;
    module: string;
    action: string;
    entity_type: string;
    entity_id: string;
    payload: Record<string, unknown>;
    created_at?: string;
  }>;
}

export async function submitReportApi(payload: {
  channel: string;
  media_kind: string;
  raw_text: string;
  consent_granted: boolean;
  token?: string | null;
}): Promise<boolean> {
  if (!API_BASE_URL) return false;
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (payload.token) {
      headers.Authorization = `Bearer ${payload.token}`;
    }
    const res = await fetch(`${API_BASE_URL}/api/v1/intake/reports`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        channel: payload.channel,
        media_kind: payload.media_kind,
        raw_text: payload.raw_text,
        consent_granted: payload.consent_granted,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
