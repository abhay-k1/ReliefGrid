export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  role: string;
  email: string;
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
  if (!res.ok) {
    throw new Error("Invalid credentials");
  }
  return (await res.json()) as AuthTokenResponse;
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
