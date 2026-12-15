export type AccountType = "individual" | "organization" | "complimentary" | "internal";

export type EntitlementStatus = "active" | "expired" | "pending_verification" | "payment_pending" | "suspended";

export type EntitlementSource = "individual" | "organization" | "complimentary" | "internal";

export type ComplimentaryReason = "family" | "friend" | "tester" | "other";

export interface AccountUser {
  id: string;
  name: string;
  email: string;
  accountType: AccountType;
  organizationName?: string;
  emailVerified: boolean;
}

export interface Entitlement {
  status: EntitlementStatus;
  source: EntitlementSource;
  organizationName?: string;
  startsAt: string | null;
  expiresAt: string | null;
  isLifetime?: boolean;
  durationMonths?: number;
  durationLabel?: string;
  complimentaryReason?: ComplimentaryReason;
  grantedBy?: string;
  note?: string;
}

export interface SessionPayload {
  accessToken: string;
  refreshToken: string;
  user: AccountUser;
  entitlement: Entitlement;
}

export type PricingAppliedRule =
  | "complimentary"
  | "organization_negotiated"
  | "individual_negotiated"
  | "promotional"
  | "standard";

export interface PricingQuote {
  originalPrice: number;
  appliedRule: PricingAppliedRule;
  appliedRuleLabel: string;
  finalAmount: number;
  currency: string;
  billingModel?: string;
  associatedEntity?: string;
}

export interface PaymentRecord {
  id: string;
  status: "pending" | "paid" | "failed";
  expiresAt: string | null;
  checkoutUrl: string;
  provider?: "flitt" | "mock";
  sandbox?: boolean;
  amountLabel?: string;
  flittStatus?: string;
  flittPaymentId?: string | number | null;
  maskedCard?: string | null;
  responseDescription?: string | null;
  signatureVerified?: boolean;
  originalPrice?: number;
  appliedRule?: PricingAppliedRule;
  appliedRuleLabel?: string;
  finalAmount?: number;
  currency?: string;
  billingModel?: string;
  associatedEntity?: string;
}

export type InvitationType = "organization_prepaid" | "organization_pay_per_activation" | "complimentary";

export interface InvitationInfo {
  token: string;
  valid: boolean;
  expired: boolean;
  organizationName: string;
  activationsBlocked: boolean;
  type?: InvitationType;
  singleUse?: boolean;
  used?: boolean;
  expiresAt?: string;
  intendedEmail?: string;
  durationMonths?: number;
  isLifetime?: boolean;
  durationLabel?: string;
  reason?: ComplimentaryReason;
  email?: string;
}

export interface PaymentHistoryItem {
  id: string;
  paidAt: string;
  amountLabel: string;
  maskedCard?: string;
  provider?: "flitt" | "mock";
  status?: "paid" | "failed";
  originalPrice?: number;
  appliedRule?: PricingAppliedRule;
  appliedRuleLabel?: string;
  finalAmount?: number;
  currency?: string;
  billingModel?: string;
  associatedEntity?: string;
}