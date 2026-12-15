/**
 * Browser mock of the account API. Fake tokens only (`mock.web.*`).
 * Static export cannot host POST Route Handlers, so pages call this until the real backend exists.
 * Never put Flitt secrets here.
 *
 * Maps live in memory only, so each full page load rehydrates from sessionStorage.
 * shortcut: mock store is per-tab; replace with the real API when the backend exists.
 */
import type {
  AccountUser,
  Entitlement,
  InvitationInfo,
  PaymentHistoryItem,
  PaymentRecord,
  PricingQuote,
  SessionPayload,
} from "./types";

const SESSION_KEY = "khidi.web.mock.session";
const STORE_KEY = "khidi.web.mock.store";
const SESSION_EVENT = "khidi:session-changed";
const STANDARD_PRICE = 60;
const CURRENCY = "GEL";

type Store = {
  user: AccountUser;
  entitlement: Entitlement;
  password: string;
};

type Disk = {
  users: [string, Store][];
  payments: [string, PaymentRecord][];
  history: PaymentHistoryItem[];
  usedInvites: [string, boolean][];
};

const users = new Map<string, Store>();
const payments = new Map<string, PaymentRecord>();
const history: PaymentHistoryItem[] = [];
const usedInvites = new Map<string, boolean>();

let cachedRaw: string | null | undefined;
let cachedSession: SessionPayload | null = null;
let loaded = false;

function notifySession() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EVENT));
}

function readSession(): SessionPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw === cachedRaw) return cachedSession;
    cachedRaw = raw;
    cachedSession = raw ? (JSON.parse(raw) as SessionPayload) : null;
    return cachedSession;
  } catch {
    return null;
  }
}

function writeSession(session: SessionPayload | null) {
  if (typeof window === "undefined") return;
  if (!session) sessionStorage.removeItem(SESSION_KEY);
  else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  cachedRaw = undefined;
  notifySession();
}

function loadDisk() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!raw) return;
    const disk = JSON.parse(raw) as Disk;
    users.clear();
    payments.clear();
    history.splice(0, history.length);
    usedInvites.clear();
    for (const [key, store] of disk.users ?? []) {
      if (!store?.user || !store.entitlement) continue;
      const password = typeof store.password === "string" ? store.password : "";
      users.set(key, { user: store.user, entitlement: store.entitlement, password });
    }
    for (const [key, record] of disk.payments ?? []) payments.set(key, record);
    history.push(...(disk.history ?? []));
    for (const [key, used] of disk.usedInvites ?? []) usedInvites.set(key, used);
  } catch {
    // Corrupt mock data is ignored; the next login recreates the demo account.
  }
}

function saveDisk() {
  if (typeof window === "undefined") return;
  const disk: Disk = {
    users: [...users.entries()],
    payments: [...payments.entries()],
    history: [...history],
    usedInvites: [...usedInvites.entries()],
  };
  sessionStorage.setItem(STORE_KEY, JSON.stringify(disk));
}

function formatAmount(amount: number, currency = CURRENCY): string {
  return `${amount.toFixed(2)} ${currency}`;
}

function scenario(email: string): Entitlement["status"] {
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  if (local.startsWith("expired-free") || local.startsWith("expired-org") || local.startsWith("expired")) return "expired";
  if (local.startsWith("pending")) return "pending_verification";
  if (local.startsWith("payment")) return "payment_pending";
  if (local.startsWith("suspended")) return "suspended";
  return "active";
}

export function quotePricing(email: string): PricingQuote {
  const key = email.trim().toLowerCase();
  const local = key.split("@")[0]?.toLowerCase() ?? "";
  const base = { originalPrice: STANDARD_PRICE, currency: CURRENCY };

  if (
    local === "free" ||
    local === "complimentary" ||
    local.startsWith("expired-free") ||
    local === "lifetime" ||
    local === "internal"
  ) {
    return {
      ...base,
      appliedRule: "complimentary",
      appliedRuleLabel: "Complimentary access",
      finalAmount: 0,
      billingModel: "none",
    };
  }
  if (key.startsWith("org@") || local.startsWith("expired-org")) {
    return {
      ...base,
      appliedRule: "organization_negotiated",
      appliedRuleLabel: "Organization rate",
      finalAmount: 50,
      billingModel: "organization",
      associatedEntity: "Tbilisi Speech Center",
    };
  }
  if (local.startsWith("discount")) {
    return {
      ...base,
      appliedRule: "individual_negotiated",
      appliedRuleLabel: "Negotiated individual rate",
      finalAmount: 50,
      billingModel: "individual",
    };
  }
  if (local.startsWith("promo")) {
    return {
      ...base,
      appliedRule: "promotional",
      appliedRuleLabel: "Promotional pricing",
      finalAmount: 45,
      billingModel: "individual",
    };
  }
  return {
    ...base,
    appliedRule: "standard",
    appliedRuleLabel: "Standard rate",
    finalAmount: STANDARD_PRICE,
    billingModel: "individual",
  };
}

function pricingOnRecord(quote: PricingQuote): Pick<
  PaymentRecord,
  | "originalPrice"
  | "appliedRule"
  | "appliedRuleLabel"
  | "finalAmount"
  | "currency"
  | "billingModel"
  | "associatedEntity"
  | "amountLabel"
> {
  return {
    originalPrice: quote.originalPrice,
    appliedRule: quote.appliedRule,
    appliedRuleLabel: quote.appliedRuleLabel,
    finalAmount: quote.finalAmount,
    currency: quote.currency,
    billingModel: quote.billingModel,
    associatedEntity: quote.associatedEntity,
    amountLabel: formatAmount(quote.finalAmount, quote.currency),
  };
}

function ensure(email: string, password: string, name = "Nino Beridze"): Store {
  loadDisk();
  const key = email.trim().toLowerCase();
  const existing = users.get(key);
  if (existing) return existing;

  const local = key.split("@")[0]?.toLowerCase() ?? "";
  const status = scenario(key);
  const now = "2026-12-14T00:00:00.000Z";
  const defaultExpires = status === "expired" ? "2026-06-14T00:00:00.000Z" : "2027-06-14T00:00:00.000Z";

  const orgMember = key.startsWith("org@") || local.startsWith("expired-org");
  const complimentary =
    local === "free" || local === "complimentary" || local.startsWith("expired-free") || local === "lifetime";
  const internal = local === "internal";
  const lifetime = local === "lifetime";

  const accountType: AccountUser["accountType"] = orgMember
    ? "organization"
    : internal
      ? "internal"
      : complimentary
        ? "complimentary"
        : "individual";

  const source: Entitlement["source"] = orgMember
    ? "organization"
    : complimentary
      ? "complimentary"
      : internal
        ? "internal"
        : "individual";

  const expiresAt: string | null = lifetime ? null : defaultExpires;

  const entitlement: Entitlement = {
    status,
    source,
    organizationName: orgMember ? "Tbilisi Speech Center" : undefined,
    startsAt: now,
    expiresAt,
    ...(complimentary
      ? {
          isLifetime: lifetime,
          durationMonths: lifetime ? undefined : 12,
          durationLabel: lifetime ? "Lifetime" : "12 months",
          complimentaryReason: "tester" as const,
          grantedBy: "admin@khidi.online.ge",
        }
      : {}),
  };

  const store: Store = {
    password,
    user: {
      id: `user_${users.size + 1}`,
      name: orgMember
        ? "Org Member"
        : internal
          ? "Internal User"
          : complimentary
            ? "Complimentary User"
            : name,
      email: key,
      accountType,
      organizationName: orgMember ? "Tbilisi Speech Center" : undefined,
      emailVerified: status !== "pending_verification",
    },
    entitlement,
  };
  users.set(key, store);
  saveDisk();
  return store;
}

function sessionFor(store: Store): SessionPayload {
  const session: SessionPayload = {
    accessToken: "mock.web.access",
    refreshToken: "mock.web.refresh",
    user: store.user,
    entitlement: store.entitlement,
  };
  writeSession(session);
  saveDisk();
  return session;
}

function verifySkipsPayment(store: Store): boolean {
  const { user, entitlement } = store;
  return (
    entitlement.source === "complimentary" ||
    entitlement.source === "organization" ||
    entitlement.source === "internal" ||
    user.accountType === "organization" ||
    user.accountType === "complimentary" ||
    user.accountType === "internal"
  );
}

function applyInvitationToStore(store: Store, info: InvitationInfo) {
  if (info.type === "complimentary") {
    store.user.accountType = "complimentary";
    store.user.organizationName = undefined;
    store.entitlement = {
      status: "active",
      source: "complimentary",
      startsAt: store.entitlement.startsAt ?? new Date().toISOString(),
      expiresAt: info.isLifetime ? null : addMonthsIso(store.entitlement.startsAt, info.durationMonths ?? 12),
      isLifetime: info.isLifetime,
      durationMonths: info.isLifetime ? undefined : info.durationMonths ?? 12,
      durationLabel: info.durationLabel ?? (info.isLifetime ? "Lifetime" : `${info.durationMonths ?? 12} months`),
      complimentaryReason: info.reason ?? "other",
      grantedBy: "admin@khidi.online.ge",
    };
    return;
  }
  store.user.accountType = "organization";
  store.user.organizationName = info.organizationName;
  store.entitlement = {
    status: "active",
    source: "organization",
    organizationName: info.organizationName,
    startsAt: store.entitlement.startsAt ?? new Date().toISOString(),
    expiresAt: "2027-06-14T00:00:00.000Z",
  };
}

function baseInvitation(token: string): InvitationInfo {
  return {
    token,
    valid: true,
    expired: false,
    organizationName: "Tbilisi Speech Center",
    activationsBlocked: false,
    type: "organization_prepaid",
    singleUse: true,
  };
}

export const mockAccount = {
  quotePricing,
  getSession: readSession,
  subscribeSession(callback: () => void) {
    if (typeof window === "undefined") return () => undefined;
    const handler = () => callback();
    window.addEventListener(SESSION_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(SESSION_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  },
  async login(email: string, password: string): Promise<SessionPayload> {
    const store = ensure(email, password);
    if (store.password !== password) throw new Error("INVALID_CREDENTIALS");
    return sessionFor(store);
  },
  async register(input: { name: string; email: string; password: string; inviteToken?: string }): Promise<void> {
    loadDisk();
    const store = ensure(input.email, input.password, input.name);
    store.user.name = input.name;
    store.user.emailVerified = false;
    store.entitlement.status = "pending_verification";

    if (input.inviteToken) {
      const info = this.invitation(input.inviteToken);
      if (!info.valid || info.expired || info.used) throw new Error("INVITE_INVALID");
      if (info.intendedEmail && info.intendedEmail.toLowerCase() !== input.email.trim().toLowerCase()) {
        throw new Error("INTENDED_EMAIL_MISMATCH");
      }
      if (info.type === "complimentary") {
        store.user.accountType = "complimentary";
        store.entitlement.source = "complimentary";
        store.entitlement.isLifetime = info.isLifetime;
        store.entitlement.durationMonths = info.isLifetime ? undefined : info.durationMonths ?? 12;
        store.entitlement.durationLabel =
          info.durationLabel ?? (info.isLifetime ? "Lifetime" : `${info.durationMonths ?? 12} months`);
        store.entitlement.complimentaryReason = info.reason ?? "other";
        store.entitlement.grantedBy = "admin@khidi.online.ge";
        store.entitlement.expiresAt = info.isLifetime
          ? null
          : addMonthsIso(new Date().toISOString(), info.durationMonths ?? 12);
      } else {
        store.user.accountType = "organization";
        store.user.organizationName = info.organizationName;
        store.entitlement.source = "organization";
        store.entitlement.organizationName = info.organizationName;
      }
    }
    sessionFor(store);
  },
  async verify(token: string): Promise<boolean> {
    loadDisk();
    if (!token || token === "bad") return false;
    const session = readSession();
    const email = session?.user.email;
    if (!email) return false;
    const store = users.get(email);
    if (!store) return false;
    store.user.emailVerified = true;
    store.entitlement.status = verifySkipsPayment(store) ? "active" : "payment_pending";
    if (session) sessionFor(store);
    else saveDisk();
    return true;
  },
  async forgot(): Promise<void> {
    return;
  },
  async reset(token: string, password: string): Promise<boolean> {
    if (!token || token === "bad" || password.length < 8) return false;
    return true;
  },
  async deleteAccount(): Promise<void> {
    loadDisk();
    const session = readSession();
    if (!session) throw new Error("NOT_SIGNED_IN");
    users.delete(session.user.email);
    payments.clear();
    history.splice(0, history.length);
    saveDisk();
    writeSession(null);
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    loadDisk();
    const session = readSession();
    if (!session) throw new Error("NOT_SIGNED_IN");
    const store = users.get(session.user.email);
    if (!store) throw new Error("NOT_SIGNED_IN");
    if (store.password !== currentPassword) throw new Error("INVALID_CURRENT_PASSWORD");
    if (newPassword.length < 8) throw new Error("WEAK_PASSWORD");
    store.password = newPassword;
    saveDisk();
  },
  logout() {
    writeSession(null);
  },
  invitation(token: string): InvitationInfo {
    loadDisk();
    if (!token || token === "expired-invite") {
      return {
        token,
        valid: false,
        expired: true,
        organizationName: "Tbilisi Speech Center",
        activationsBlocked: false,
        type: "organization_prepaid",
      };
    }
    if (token === "blocked-invite") {
      return {
        token,
        valid: true,
        expired: false,
        organizationName: "Tbilisi Speech Center",
        activationsBlocked: true,
        type: "organization_prepaid",
      };
    }
    if (token === "used-invite" || usedInvites.get(token)) {
      return {
        ...baseInvitation(token),
        used: true,
        valid: false,
        expired: false,
        type: "organization_prepaid",
      };
    }
    if (token === "complimentary-invite") {
      return {
        token,
        valid: true,
        expired: false,
        organizationName: "Khidi",
        activationsBlocked: false,
        type: "complimentary",
        singleUse: true,
        durationMonths: 12,
        durationLabel: "12 months",
        reason: "tester",
        intendedEmail: "invited@khidi.online.ge",
      };
    }
    if (token === "complimentary-lifetime") {
      return {
        token,
        valid: true,
        expired: false,
        organizationName: "Khidi",
        activationsBlocked: false,
        type: "complimentary",
        singleUse: true,
        isLifetime: true,
        durationLabel: "Lifetime",
        reason: "family",
      };
    }
    if (token === "prepaid-invite") {
      return {
        ...baseInvitation(token),
        type: "organization_prepaid",
        organizationName: "Tbilisi Speech Center",
        durationMonths: 12,
      };
    }
    if (token === "ppa-invite") {
      return {
        ...baseInvitation(token),
        type: "organization_pay_per_activation",
        organizationName: "Tbilisi Speech Center",
        singleUse: true,
        intendedEmail: "ppa.member@khidi.online.ge",
      };
    }
    if (token === "demo-invite") {
      return {
        ...baseInvitation(token),
        singleUse: false,
        type: "organization_prepaid",
      };
    }
    return baseInvitation(token);
  },
  async activateInvite(token: string): Promise<InvitationInfo> {
    loadDisk();
    let info = this.invitation(token);
    const session = readSession();
    if (!session) return info;
    if (!info.valid || info.expired || info.used || info.activationsBlocked) return info;
    if (info.intendedEmail && info.intendedEmail.toLowerCase() !== session.user.email.toLowerCase()) {
      throw new Error("INTENDED_EMAIL_MISMATCH");
    }
    const store = users.get(session.user.email);
    if (store) {
      applyInvitationToStore(store, info);
      sessionFor(store);
      if (info.singleUse) {
        usedInvites.set(token, true);
        saveDisk();
        info = { ...info, used: true };
      }
    }
    return info;
  },
  createPayment(purpose: "register" | "renew"): PaymentRecord {
    loadDisk();
    const session = readSession();
    const email = session?.user.email ?? "guest@khidi.online.ge";
    const quote = quotePricing(email);
    const id = `pay_${Date.now()}_${payments.size + 1}`;
    const record: PaymentRecord = {
      id,
      status: "pending",
      expiresAt: null,
      checkoutUrl: `/payment/pending/?id=${id}&purpose=${purpose}`,
      provider: "mock",
      ...pricingOnRecord(quote),
    };
    payments.set(id, record);
    saveDisk();
    return record;
  },
  recordConfirmedPayment(payment: PaymentRecord): PaymentRecord {
    loadDisk();
    const existing = payments.get(payment.id);
    const session = readSession();
    const expires = payment.expiresAt ?? addSixMonths(session?.entitlement.expiresAt ?? null);
    const updated: PaymentRecord = { ...payment, expiresAt: expires };
    payments.set(payment.id, updated);

    if (payment.status === "paid" && existing?.status !== "paid") {
      if (session) {
        const store = users.get(session.user.email);
        if (!store) return updated;
        store.entitlement.status = "active";
        store.entitlement.expiresAt = expires;
        store.entitlement.startsAt = store.entitlement.startsAt ?? new Date().toISOString();
        sessionFor(store);
      }
      if (!history.some((item) => item.id === payment.id)) {
        history.unshift({
          id: payment.id,
          paidAt: new Date().toISOString(),
          amountLabel: payment.amountLabel ?? formatAmount(STANDARD_PRICE),
          maskedCard: payment.maskedCard ?? undefined,
          provider: payment.provider ?? "flitt",
          status: "paid",
          originalPrice: payment.originalPrice,
          appliedRule: payment.appliedRule,
          appliedRuleLabel: payment.appliedRuleLabel,
          finalAmount: payment.finalAmount,
          currency: payment.currency,
          billingModel: payment.billingModel,
          associatedEntity: payment.associatedEntity,
        });
      }
    }
    saveDisk();
    return updated;
  },
  getPayment(id: string): PaymentRecord | null {
    loadDisk();
    const record = payments.get(id);
    if (!record) return null;
    if (record.provider === "mock" && record.status === "pending") {
      record.status = "paid";
      return this.recordConfirmedPayment(record);
    }
    return record;
  },
  history(): PaymentHistoryItem[] {
    loadDisk();
    return history;
  },
};

function addSixMonths(iso: string | null): string {
  return addMonthsIso(iso, 6);
}

function addMonthsIso(iso: string | null, months: number): string {
  const base = iso && new Date(iso).getTime() > Date.now() ? new Date(iso) : new Date();
  base.setMonth(base.getMonth() + months);
  return base.toISOString();
}