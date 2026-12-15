import type { Lang } from "@/config/site";
import { mockAccount, quotePricing as mockQuotePricing } from "./mock";
import type { InvitationInfo, PaymentRecord, PricingQuote, SessionPayload } from "./types";

const STANDARD_PRICE = 60;

export function quotePricing(email: string): PricingQuote {
  if (mockEnabled()) return mockQuotePricing(email);
  return {
    originalPrice: STANDARD_PRICE,
    appliedRule: "standard",
    appliedRuleLabel: "Standard rate",
    finalAmount: STANDARD_PRICE,
    currency: "GEL",
    billingModel: "individual",
  };
}

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
}

function flittBase(): string {
  return (process.env.NEXT_PUBLIC_FLITT_API_URL ?? "").replace(/\/$/, "");
}

function mockEnabled(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === "1" || apiBase() === "";
}

function flittEnabled(): boolean {
  return flittBase() !== "";
}

async function request<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    ...init,
    credentials: base === apiBase() ? "include" : "omit",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!response.ok) {
    let message = "REQUEST_FAILED";
    try {
      const body = (await response.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // Keep default error code
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

/** Cookie sessions belong on the real API. Mock keeps a fake session in sessionStorage only. */
export const accountApi = {
  mockEnabled,
  flittEnabled,
  subscribeSession: mockAccount.subscribeSession,
  login: (email: string, password: string) =>
    mockEnabled()
      ? mockAccount.login(email, password)
      : request<SessionPayload>(apiBase(), "/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password, deviceId: "web", deviceName: "browser", platform: "web" }),
        }),
  register: (body: { name: string; email: string; password: string; inviteToken?: string; source?: string }) =>
    mockEnabled()
      ? mockAccount.register(body)
      : request(apiBase(), "/auth/register", { method: "POST", body: JSON.stringify({ ...body, acceptedTerms: true }) }),
  verify: (token: string) =>
    mockEnabled()
      ? mockAccount.verify(token)
      : request<{ ok: boolean }>(apiBase(), "/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }).then((r) => r.ok),
  forgot: (email: string) =>
    mockEnabled() ? mockAccount.forgot() : request(apiBase(), "/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  reset: (token: string, password: string) =>
    mockEnabled()
      ? mockAccount.reset(token, password)
      : request<{ ok: boolean }>(apiBase(), "/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }).then(() => true),
  changePassword: (currentPassword: string, newPassword: string) =>
    mockEnabled()
      ? mockAccount.changePassword(currentPassword, newPassword)
      : request<{ ok: boolean }>(apiBase(), "/auth/change-password", {
          method: "POST",
          body: JSON.stringify({ currentPassword, newPassword }),
        }).then(() => undefined),
  logout: () => {
    if (mockEnabled()) mockAccount.logout();
    else void request(apiBase(), "/auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
  },
  deleteAccount: () =>
    mockEnabled()
      ? mockAccount.deleteAccount()
      : request<{ ok: boolean }>(apiBase(), "/users/me", { method: "DELETE" }).then(() => undefined),
  session: (): SessionPayload | null => (mockEnabled() ? mockAccount.getSession() : null),
  invitation: (token: string) =>
    mockEnabled() ? Promise.resolve(mockAccount.invitation(token)) : request<InvitationInfo>(apiBase(), `/invitations/${encodeURIComponent(token)}`),
  activate: (token: string) =>
    mockEnabled() ? mockAccount.activateInvite(token) : request(apiBase(), `/invitations/${encodeURIComponent(token)}/activate`, { method: "POST", body: "{}" }),
  quotePricing,
  async createPayment(purpose: "register" | "renew", lang: Lang = "ka"): Promise<PaymentRecord> {
    if (flittEnabled()) {
      const session = mockAccount.getSession();
      const quote = quotePricing(session?.user.email ?? "");
      const returnOrigin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const record = await request<PaymentRecord>(flittBase(), "/flitt/checkout", {
        method: "POST",
        body: JSON.stringify({
          purpose,
          lang,
          email: session?.user.email,
          returnOrigin,
          amountMinor: Math.round(quote.finalAmount * 100),
        }),
      });
      if (mockEnabled()) mockAccount.recordConfirmedPayment(record);
      return record;
    }
    return mockEnabled()
      ? Promise.resolve(mockAccount.createPayment(purpose))
      : request<PaymentRecord>(apiBase(), "/payments/create", { method: "POST", body: JSON.stringify({ purpose }) });
  },
  async payment(id: string): Promise<PaymentRecord | null> {
    if (flittEnabled()) {
      const record = await request<PaymentRecord>(flittBase(), `/flitt/status/${encodeURIComponent(id)}`);
      if (mockEnabled()) return mockAccount.recordConfirmedPayment(record);
      return record;
    }
    return mockEnabled()
      ? Promise.resolve(mockAccount.getPayment(id))
      : request<PaymentRecord>(apiBase(), `/payments/${encodeURIComponent(id)}`);
  },
  history: () => (mockEnabled() ? mockAccount.history() : []),
};
