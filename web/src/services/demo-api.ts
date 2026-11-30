import type {
  AdvisorOverviewResponse,
  AssistantResponse,
  AuditResponse,
  DashboardResponse,
  DemoContext,
  DemoProfile,
  StatementResponse,
} from "@/types/demo";
import type { Locale } from "@/i18n";

const RAW_API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:3000" : "");
const API_URL = RAW_API.endsWith("/api") ? RAW_API.slice(0, -4) : RAW_API;

function withLang(path: string, locale: Locale, month?: string): string {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (locale === "en") params.set("lang", "en");
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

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

  dashboard(month?: string, locale: Locale = "pt"): Promise<DashboardResponse> {
    return request<DashboardResponse>(withLang("/api/dashboard", locale, month));
  },

  statement(month: string, locale: Locale = "pt"): Promise<StatementResponse> {
    return request<StatementResponse>(withLang(`/api/statements/${encodeURIComponent(month)}`, locale));
  },

  statementPdfUrl(month: string, locale: Locale = "pt"): string {
    return `${API_URL}${withLang(`/api/statements/${encodeURIComponent(month)}/pdf`, locale)}`;
  },

  ask(question: string, month?: string, locale: Locale = "pt"): Promise<AssistantResponse> {
    return request<AssistantResponse>("/api/assistant", {
      method: "POST",
      body: JSON.stringify({ question, month, locale }),
    });
  },

  advisorOverview(month?: string, locale: Locale = "pt"): Promise<AdvisorOverviewResponse> {
    return request<AdvisorOverviewResponse>(withLang("/api/advisor/overview", locale, month));
  },

  audit(locale: Locale = "pt"): Promise<AuditResponse> {
    return request<AuditResponse>(withLang("/api/audit/reconciliation", locale));
  },
};
