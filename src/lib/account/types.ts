export type AccountType = "individual" | "organization" | "complimentary" | "internal";

export type EntitlementStatus = "active" | "expired" | "pending_verification" | "payment_pending" | "suspended";

export type EntitlementSource = "individual" | "organization" | "complimentary" | "internal";

export type ComplimentaryReason = "family" | "friend" | "tester" | "other";

export type DurationUnit = "days" | "months" | "years";

export interface LocalizedText {
  ka: string;
  en: string;
}

export interface AppPopupCta {
  label: LocalizedText;
  url: string;
}

export interface AppMaintenance {
  enabled: boolean;
  blocking: boolean;
  title?: LocalizedText;
  body?: LocalizedText;
  endsAt?: string | null;
}

export interface AppAlertPopup {
  id: string;
  kind: "announcement" | "info" | "warning" | "maintenance" | string;
  severity: "info" | "warning" | "critical" | string;
  dismissible: boolean;
  showOnce: boolean;
  title: LocalizedText;
  body: LocalizedText;
  cta?: AppPopupCta;
  platforms: string[];
  minAppVersion: string | null;
  maxAppVersion: string | null;
  startsAt: string | null;
  expiresAt: string | null;
}

export interface AppRestrictionPopup {
  id: string;
  code: string;
  blocking: boolean;
  dismissible: boolean;
  title: LocalizedText;
  body: LocalizedText;
  cta?: AppPopupCta;
  platforms: string[];
  minAppVersion: string | null;
  maxAppVersion: string | null;
  targetAccountTypes: string[];
  startsAt: string | null;
  expiresAt: string | null;
}

export interface AppConfig {
  authEnabled: boolean;
  registrationEnabled: boolean;
  paymentsEnabled: boolean;
  minVersion: string | null;
  defaultAccessDuration?: {
    value: number;
    unit: DurationUnit;
    months: number | null;
  };
  urls: {
    register: string;
    login: string;
    renew: string;
    support: string;
    changePassword: string;
    account: string;
  };
  maintenance?: AppMaintenance;
  alerts?: AppAlertPopup[];
  restrictions?: AppRestrictionPopup[];
}

export interface AccountUser {
  id: string;
  name: string;
  email: string;
  accountType: AccountType;
  organizationName?: string | null;
  emailVerified: boolean;
}

export interface Entitlement {
  status: EntitlementStatus;
  source: EntitlementSource;
  organizationName?: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  isLifetime?: boolean;
  durationMonths?: number | null;
  durationValue?: number | null;
  durationUnit?: DurationUnit | null;
  durationLabel?: string | null;
  complimentaryReason?: ComplimentaryReason | null;
  grantedBy?: string | null;
  note?: string | null;
}

export interface SessionPayload {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
  user: AccountUser;
  entitlement: Entitlement;
}

export interface ProfileResponse {
  user: AccountUser;
  entitlement: Entitlement;
}

export interface VerifyEmailResponse {
  ok: boolean;
  nextStep?: "payment" | "account";
  entitlementStatus?: EntitlementStatus;
}

export interface ActivateInvitationResponse {
  ok: boolean;
  invitation?: InvitationInfo | null;
  user?: AccountUser;
  entitlement?: Entitlement;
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
  associatedEntity?: string | null;
  accessDurationValue?: number;
  accessDurationUnit?: DurationUnit;
  accessDurationMonths?: number | null;
  accessDurationLabel?: string;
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
  associatedEntity?: string | null;
  accessDurationValue?: number;
  accessDurationUnit?: DurationUnit;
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
  expiresAt?: string | null;
  intendedEmail?: string | null;
  durationMonths?: number | null;
  durationValue?: number | null;
  durationUnit?: DurationUnit | null;
  isLifetime?: boolean;
  durationLabel?: string | null;
  reason?: ComplimentaryReason | null;
  email?: string;
}

export interface PaymentHistoryItem {
  id: string;
  paidAt: string;
  amountLabel: string;
  maskedCard?: string | null;
  provider?: "flitt" | "mock";
  status?: "paid" | "failed" | "pending";
  originalPrice?: number;
  appliedRule?: PricingAppliedRule;
  appliedRuleLabel?: string;
  finalAmount?: number;
  currency?: string;
  billingModel?: string;
  associatedEntity?: string | null;
  accessDurationValue?: number;
  accessDurationUnit?: DurationUnit;
}
