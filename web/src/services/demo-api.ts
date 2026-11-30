import type {
  AdvisorOverviewResponse,
  AssistantResponse,
  AuditResponse,
  DashboardResponse,
  DemoContext,
  DemoProfile,
  StatementResponse,
} from "@/types/demo";

const RAW_API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:3000" : "");
const API_URL = RAW_API.endsWith("/api") ? RAW_API.slice(0, -4) : RAW_API;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { message?: string }).message ?? `Erro ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const demoApi = {
  apiUrl: API_URL,

  async profiles(): Promise<DemoProfile[]> {
    const data = await request<{ profiles: DemoProfile[] }>("/api/demo/profiles");
    return data.profiles;
  },

  async me(): Promise<DemoContext> {
    const data = await request<{ profile: DemoContext }>("/api/demo/me");
    return data.profile;
  },

  async enter(profileKey: string): Promise<DemoProfile> {
    const data = await request<{ profile: DemoProfile }>("/api/demo/enter", {
      method: "POST",
      body: JSON.stringify({ profileKey }),
    });
    return data.profile;
  },

  async logout(): Promise<void> {
    await request("/api/demo/logout", { method: "POST" });
  },

  dashboard(month?: string): Promise<DashboardResponse> {
    const query = month ? `?month=${encodeURIComponent(month)}` : "";
    return request<DashboardResponse>(`/api/dashboard${query}`);
  },

  statement(month: string): Promise<StatementResponse> {
    return request<StatementResponse>(`/api/statements/${encodeURIComponent(month)}`);
  },

  statementPdfUrl(month: string): string {
    return `${API_URL}/api/statements/${encodeURIComponent(month)}/pdf`;
  },

  ask(question: string, month?: string): Promise<AssistantResponse> {
    return request<AssistantResponse>("/api/assistant", {
      method: "POST",
      body: JSON.stringify({ question, month }),
    });
  },

  advisorOverview(month?: string): Promise<AdvisorOverviewResponse> {
    const query = month ? `?month=${encodeURIComponent(month)}` : "";
    return request<AdvisorOverviewResponse>(`/api/advisor/overview${query}`);
  },

  audit(): Promise<AuditResponse> {
    return request<AuditResponse>("/api/audit/reconciliation");
  },
};
