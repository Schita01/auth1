import type { Lang } from "@/config/site";
import { mockAccount, quotePricing as mockQuotePricing } from "./mock";
import type {
  ActivateInvitationResponse,
  AppConfig,
  Entitlement,
  InvitationInfo,
  PaymentHistoryItem,
  PaymentRecord,
  PricingQuote,
  ProfileResponse,
  SessionPayload,
  VerifyEmailResponse,
} from "./types";

const STANDARD_PRICE = 60;
const PENDING_EMAIL_KEY = "khidi_pending_verify_email";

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

// --- Real cookie-backed session store ---
let cachedSession: SessionPayload | null = null;
let sessionHydrated = false;
let sessionHydrating: Promise<SessionPayload | null> | null = null;
const sessionListeners = new Set<() => void>();
const configCache = new Map<Lang, { fetchedAt: number; data: AppConfig }>();
const verifyInFlight = new Map<string, Promise<VerifyEmailResponse>>();

function emitSession() {
  sessionListeners.forEach((cb) => cb());
}

function setCachedSession(next: SessionPayload | null) {
  cachedSession = next;
  sessionHydrated = true;
  emitSession();
}

function savePendingVerifyEmail(email: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PENDING_EMAIL_KEY, email.trim());
  } catch {
    // Ignore storage errors
  }
}

export function readPendingVerifyEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(PENDING_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

function defaultWebConfig(): AppConfig {
  return {
    authEnabled: true,
    registrationEnabled: true,
    paymentsEnabled: true,
    minVersion: null,
    defaultAccessDuration: { value: 6, unit: "months", months: 6 },
    urls: {
      register: "/register/",
      login: "/login/",
      renew: "/renew/",
      support: "mailto:ssa.company333@gmail.com",
      changePassword: "/change-password/",
      account: "/account/",
    },
    maintenance: { enabled: false, blocking: false },
    alerts: [],
    restrictions: [],
  };
}

async function request<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    ...init,
    credentials: base === apiBase() ? "include" : "omit",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!response.ok) {
    let code = "REQUEST_FAILED";
    try {
      const body = (await response.json()) as { code?: string; error?: string; message?: string };
      if (body?.code) code = body.code;
      else if (body?.error) code = body.error;
    } catch {
      // Keep default error code
    }
    throw new Error(code);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

async function hydrateRealSession(): Promise<SessionPayload | null> {
  if (typeof window === "undefined" || mockEnabled()) return mockAccount.getSession();
  if (sessionHydrating) return sessionHydrating;
  sessionHydrating = request<ProfileResponse>(apiBase(), "/users/me")
    .then((profile) => {
      const next: SessionPayload = {
        accessToken: cachedSession?.accessToken ?? "",
        refreshToken: cachedSession?.refreshToken ?? "",
        user: profile.user,
        entitlement: profile.entitlement,
      };
      setCachedSession(next);
      return next;
    })
    .catch(() => {
      setCachedSession(null);
      return null;
    })
    .finally(() => {
      sessionHydrating = null;
    });
  return sessionHydrating;
}

function subscribeSession(callback: () => void): () => void {
  if (mockEnabled()) return mockAccount.subscribeSession(callback);
  if (typeof window === "undefined") return () => undefined;
  sessionListeners.add(callback);
  if (!sessionHydrated && !sessionHydrating) {
    void hydrateRealSession();
  }
  return () => {
    sessionListeners.delete(callback);
  };
}

/** Cookie sessions belong on the real API. Mock keeps a fake session in sessionStorage only. */
export const accountApi = {
  apiBase,
  mockEnabled,
  flittEnabled,
  subscribeSession,
  session: (): SessionPayload | null => (mockEnabled() ? mockAccount.getSession() : cachedSession),
  sessionReady: (): boolean => (mockEnabled() ? true : sessionHydrated),
  refreshSession: (): Promise<SessionPayload | null> =>
    mockEnabled() ? Promise.resolve(mockAccount.getSession()) : hydrateRealSession(),
  readPendingVerifyEmail,

  async getAppConfig(lang: Lang = "ka"): Promise<AppConfig> {
    if (mockEnabled()) return defaultWebConfig();
    const cached = configCache.get(lang);
    if (cached && Date.now() - cached.fetchedAt < 60_000) return cached.data;
    try {
      const data = await request<AppConfig>(apiBase(), `/app/config?platform=web&lang=${encodeURIComponent(lang)}`);
      configCache.set(lang, { fetchedAt: Date.now(), data });
      return data;
    } catch {
      return cached?.data ?? defaultWebConfig();
    }
  },

  async login(email: string, password: string): Promise<SessionPayload> {
    if (mockEnabled()) return mockAccount.login(email, password);
    const payload = await request<SessionPayload>(apiBase(), "/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, deviceId: "web", deviceName: "browser", platform: "web" }),
    });
    setCachedSession(payload);
    return payload;
  },

  async register(body: { name: string; email: string; password: string; inviteToken?: string; source?: string; lang?: Lang }) {
    savePendingVerifyEmail(body.email);
    if (mockEnabled()) return mockAccount.register(body);
    return request<{ ok: boolean; email: string; requiresEmailVerification: boolean }>(apiBase(), "/auth/register", {
      method: "POST",
      body: JSON.stringify({ ...body, acceptedTerms: true }),
    });
  },

  async verify(token: string): Promise<VerifyEmailResponse> {
    if (mockEnabled()) {
      const ok = await mockAccount.verify(token);
      return { ok };
    }
    const existing = verifyInFlight.get(token);
    if (existing) return existing;
    const promise = request<VerifyEmailResponse>(apiBase(), "/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }).then(async (res) => {
      if (res.ok) await hydrateRealSession();
      return res;
    });
    verifyInFlight.set(token, promise);
    return promise;
  },

  async resendVerification(email: string, lang: Lang = "ka"): Promise<{ ok: boolean }> {
    if (mockEnabled()) return { ok: true };
    return request<{ ok: boolean }>(apiBase(), "/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email: email.trim(), lang }),
    });
  },

  forgot: (email: string, lang: Lang = "ka") =>
    mockEnabled()
      ? mockAccount.forgot()
      : request<{ ok: boolean }>(apiBase(), "/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email, lang }),
        }),

  reset: (token: string, password: string) =>
    mockEnabled()
      ? mockAccount.reset(token, password)
      : request<{ ok: boolean }>(apiBase(), "/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ token, password }),
        }).then((r) => Boolean(r.ok)),

  changePassword: (currentPassword: string, newPassword: string) =>
    mockEnabled()
      ? mockAccount.changePassword(currentPassword, newPassword)
      : request<{ ok: boolean }>(apiBase(), "/auth/change-password", {
          method: "POST",
          body: JSON.stringify({ currentPassword, newPassword }),
        }).then(() => undefined),

  logout: () => {
    if (mockEnabled()) {
      mockAccount.logout();
      return;
    }
    setCachedSession(null);
    void request(apiBase(), "/auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
  },

  async deleteAccount(): Promise<void> {
    if (mockEnabled()) {
      await mockAccount.deleteAccount();
      return;
    }
    await request<{ ok: boolean }>(apiBase(), "/users/me", { method: "DELETE" });
    setCachedSession(null);
  },

  async getEntitlement(): Promise<Entitlement | null> {
    if (mockEnabled()) return mockAccount.getSession()?.entitlement ?? null;
    try {
      const entitlement = await request<Entitlement>(apiBase(), "/entitlements/me");
      if (cachedSession) {
        setCachedSession({ ...cachedSession, entitlement });
      }
      return entitlement;
    } catch {
      return null;
    }
  },

  invitation: (token: string) =>
    mockEnabled()
      ? Promise.resolve(mockAccount.invitation(token))
      : request<InvitationInfo>(apiBase(), `/invitations/${encodeURIComponent(token)}`),

  async activate(token: string): Promise<ActivateInvitationResponse | void> {
    if (mockEnabled()) {
      await mockAccount.activateInvite(token);
      return;
    }
    const res = await request<ActivateInvitationResponse>(apiBase(), `/invitations/${encodeURIComponent(token)}/activate`, {
      method: "POST",
      body: "{}",
    });
    if (res.user && res.entitlement) {
      setCachedSession({
        accessToken: cachedSession?.accessToken ?? "",
        refreshToken: cachedSession?.refreshToken ?? "",
        user: res.user,
        entitlement: res.entitlement,
      });
    } else {
      void hydrateRealSession();
    }
    return res;
  },

  quotePricing,

  async fetchPricingQuote(purpose: "register" | "renew"): Promise<PricingQuote> {
    if (mockEnabled()) return mockQuotePricing(mockAccount.getSession()?.user.email ?? "");
    return request<PricingQuote>(apiBase(), `/pricing/quote?purpose=${encodeURIComponent(purpose)}`);
  },

  async createPayment(purpose: "register" | "renew", lang: Lang = "ka"): Promise<PaymentRecord> {
    if (flittEnabled()) {
      const session = mockEnabled() ? mockAccount.getSession() : cachedSession;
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
    if (mockEnabled()) return Promise.resolve(mockAccount.createPayment(purpose));
    if (purpose === "renew") {
      return request<PaymentRecord>(apiBase(), "/entitlements/renew", {
        method: "POST",
        body: JSON.stringify({ lang }),
      });
    }
    return request<PaymentRecord>(apiBase(), "/payments/create", {
      method: "POST",
      body: JSON.stringify({ purpose, lang }),
    });
  },

  async payment(id: string): Promise<PaymentRecord | null> {
    if (flittEnabled()) {
      const record = await request<PaymentRecord>(flittBase(), `/flitt/status/${encodeURIComponent(id)}`);
      if (mockEnabled()) return mockAccount.recordConfirmedPayment(record);
      return record;
    }
    if (mockEnabled()) return Promise.resolve(mockAccount.getPayment(id));
    const record = await request<PaymentRecord>(apiBase(), `/payments/${encodeURIComponent(id)}`);
    if (record.status === "paid") void hydrateRealSession();
    return record;
  },

  history: (): PaymentHistoryItem[] => (mockEnabled() ? mockAccount.history() : []),

  async fetchHistory(): Promise<PaymentHistoryItem[]> {
    if (mockEnabled()) return mockAccount.history();
    const res = await request<{ items?: PaymentHistoryItem[] }>(apiBase(), "/payments/history");
    return res.items ?? [];
  },

  replaceDevice: (body: { deviceId: string; deviceName?: string; platform?: string; replacementToken?: string }) =>
    mockEnabled()
      ? Promise.reject(new Error("NOT_SUPPORTED_IN_MOCK"))
      : request<SessionPayload>(apiBase(), "/devices/replace", {
          method: "POST",
          body: JSON.stringify(body),
        }),
};
