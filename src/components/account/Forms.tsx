"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Lang } from "@/config/site";
import { routes } from "@/config/site";
import { accountCopy, accountPath } from "@/content/account";
import { accountApi } from "@/lib/account/api";
import { useResendCooldown } from "@/lib/account/useResendCooldown";
import type {
  AccountType,
  AppConfig,
  Entitlement,
  EntitlementStatus,
  InvitationInfo,
  InvitationType,
  PaymentHistoryItem,
  PaymentRecord,
  PricingAppliedRule,
  PricingQuote,
  SessionPayload,
} from "@/lib/account/types";
import { Icon } from "@/components/Icon";
import { AccountConfirm } from "./AccountConfirm";

function copyOf(lang: Lang) {
  return accountCopy[lang];
}

function formatDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === "ka" ? "ka-GE" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function statusTone(status: EntitlementStatus): "ok" | "warn" | "bad" {
  if (status === "active") return "ok";
  if (status === "expired" || status === "suspended") return "bad";
  return "warn";
}

function formatMoney(amount: number, currency: string): string {
  return `${amount.toFixed(2)} ${currency}`;
}

function accountClassification(user: SessionPayload["user"], entitlement: Entitlement): AccountType {
  if (entitlement.source === "internal" || user.accountType === "internal") return "internal";
  if (
    entitlement.status === "active" &&
    (entitlement.source === "complimentary" || user.accountType === "complimentary")
  ) {
    return "complimentary";
  }
  if (user.accountType === "organization" || entitlement.source === "organization") return "organization";
  return "individual";
}

function classificationLabel(lang: Lang, classification: AccountType): string {
  const copy = copyOf(lang);
  if (classification === "complimentary") return copy.complimentaryType;
  if (classification === "internal") return copy.internalType;
  if (classification === "organization") return copy.organizationType;
  return copy.individualType;
}

function inviteTypeLabel(lang: Lang, type?: InvitationType): string {
  const copy = copyOf(lang);
  if (type === "complimentary") return copy.inviteTypeComplimentary;
  if (type === "organization_pay_per_activation") return copy.inviteTypePpa;
  if (type === "organization_prepaid") return copy.inviteTypePrepaid;
  return copy.org;
}

function pricingRuleLabel(lang: Lang, rule: PricingAppliedRule): string {
  return copyOf(lang).pricingRules[rule] ?? rule;
}

function isFreeAccessSession(session: SessionPayload): boolean {
  const classification = accountClassification(session.user, session.entitlement);
  return classification === "internal" || (classification === "complimentary" && session.entitlement.status === "active");
}

function complimentaryDurationLabel(lang: Lang, entitlement: Entitlement): string {
  const copy = copyOf(lang);
  if (entitlement.status !== "active") {
    return formatDate(entitlement.expiresAt, lang);
  }
  if (entitlement.isLifetime) {
    return copy.lifetimeLabel;
  }
  if (entitlement.durationLabel) return entitlement.durationLabel;
  if (entitlement.durationMonths) return `${entitlement.durationMonths} ${lang === "ka" ? "თვე" : "months"}`;
  return formatDate(entitlement.expiresAt, lang);
}

function GmailIcon() {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 22,
        height: 22,
        borderRadius: 6,
        background: "#ffffff",
        flexShrink: 0,
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
        <path d="M2 6.5V18a2 2 0 0 0 2 2h2.5V11.2L2 7.8V6.5Z" fill="#4285F4" />
        <path d="M22 6.5V18a2 2 0 0 1-2 2h-2.5V11.2L22 7.8V6.5Z" fill="#34A853" />
        <path d="M17.5 11.2V5.3L12 9.4 6.5 5.3v5.9L12 15.3l5.5-4.1Z" fill="#EA4335" />
        <path d="M2 6.5A2.5 2.5 0 0 1 6 4.5l.5.4v6.3L2 7.8V6.5Z" fill="#C5221F" />
        <path d="M22 6.5a2.5 2.5 0 0 0-4-2l-.5.4v6.3L22 7.8V6.5Z" fill="#FBBC04" />
      </svg>
    </span>
  );
}

function PricingBreakdown({
  lang,
  originalPrice,
  appliedRule,
  finalAmount,
  currency,
}: {
  lang: Lang;
  originalPrice: number;
  appliedRule: PricingAppliedRule;
  finalAmount: number;
  currency: string;
}) {
  const copy = copyOf(lang);
  return (
    <dl className="pricing-breakdown">
      <div>
        <dt>{copy.pricingOriginal}</dt>
        <dd className="tabular">{formatMoney(originalPrice, currency)}</dd>
      </div>
      <div>
        <dt>{copy.pricingAppliedRule}</dt>
        <dd>{pricingRuleLabel(lang, appliedRule)}</dd>
      </div>
      <div className="pricing-breakdown-final">
        <dt>{copy.pricingFinal}</dt>
        <dd className="tabular">{formatMoney(finalAmount, currency)}</dd>
      </div>
    </dl>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "K";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  hint,
  minLength,
  showLabel,
  hideLabel,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
  minLength?: number;
  showLabel: string;
  hideLabel: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <div className="field-top">
        <label htmlFor={id}>{label}</label>
        {hint ? <span className="field-hint">{hint}</span> : null}
      </div>
      <div className="password-wrap">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          minLength={minLength}
          required
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
        >
          <Icon name={visible ? "eyeOff" : "eye"} size={18} />
        </button>
      </div>
    </div>
  );
}

function AlertBox({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const icon = tone === "error" ? "alert" : tone === "success" ? "check" : "lock";
  return (
    <div className={`account-alert is-${tone}`} role={tone === "error" ? "alert" : "status"} aria-live="polite">
      <Icon name={icon} size={18} className="account-alert-icon" />
      <div className="account-alert-copy">{children}</div>
    </div>
  );
}

export function LoginForm({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const params = useSearchParams();
  const invite = params.get("invite") ?? params.get("token") ?? "";
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await accountApi.login(email, password);
      if (invite) {
        try {
          await accountApi.activate(invite);
        } catch {
          // Invite activation is best-effort after login; account page still loads.
        }
      }
      router.push(accountPath(lang, "/account"));
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "RATE_LIMITED") setError(copy.rateLimited);
      else if (code === "ACCOUNT_SUSPENDED") setError(copy.accountSuspended);
      else setError(copy.badLogin);
      setBusy(false);
    }
  }

  return (
    <form className="account-form" method="post" onSubmit={(event) => void onSubmit(event)}>
      <div className="field">
        <label htmlFor={emailId}>{copy.email}</label>
        <input
          id={emailId}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={copy.emailPlaceholder}
          autoComplete="username"
          required
        />
      </div>

      <PasswordInput
        id={passwordId}
        label={copy.password}
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />

      <div className="field-inline-end">
        <Link className="account-text-link" href={accountPath(lang, "/forgot-password")}>
          {copy.forgotLink}
        </Link>
      </div>

      {error ? <AlertBox tone="error">{error}</AlertBox> : null}

      <button className="button account-submit" type="submit" disabled={busy}>
        {busy ? copy.loggingIn : copy.login}
      </button>

      <div className="account-divider-footer">
        <span>{copy.noAccount}</span>
        <Link className="account-text-link is-strong" href={accountPath(lang, "/register")}>
          {copy.createAccount}
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const confirmId = useId();
  const params = useSearchParams();
  const invite = params.get("invite") ?? params.get("token") ?? "";
  const source = params.get("source") ?? (invite ? "invite" : "individual");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviteInfo, setInviteInfo] = useState<InvitationInfo | null>(null);
  const [inviteNotFound, setInviteNotFound] = useState(false);
  const [emailLocked, setEmailLocked] = useState(false);
  const [registrationEnabled, setRegistrationEnabled] = useState(true);

  useEffect(() => {
    let active = true;
    void accountApi.getAppConfig(lang).then((cfg) => {
      if (active) setRegistrationEnabled(cfg.registrationEnabled);
    });
    return () => {
      active = false;
    };
  }, [lang]);

  useEffect(() => {
    if (!invite) return;
    let active = true;
    void accountApi
      .invitation(invite)
      .then((info) => {
        if (!active) return;
        setInviteInfo(info);
        if (info.intendedEmail) {
          setEmail(info.intendedEmail);
          setEmailLocked(true);
        }
      })
      .catch(() => {
        if (active) setInviteNotFound(true);
      });
    return () => {
      active = false;
    };
  }, [invite]);

  const inviteNoPayment =
    inviteInfo?.type === "complimentary" ||
    inviteInfo?.type === "organization_prepaid" ||
    inviteInfo?.type === "organization_pay_per_activation";

  const signupBlocked = !registrationEnabled && !inviteInfo?.valid;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(copy.mismatch);
      return;
    }
    if (!terms) {
      setError(copy.needTerms);
      return;
    }
    setBusy(true);
    try {
      await accountApi.register({ name, email, password, inviteToken: invite || undefined, source, lang });
      router.push(accountPath(lang, "/verify-email"));
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "INTENDED_EMAIL_MISMATCH") setError(copy.intendedEmailMismatch);
      else if (code === "EMAIL_ALREADY_EXISTS") setError(copy.emailExists);
      else if (code === "REGISTRATION_DISABLED") setError(copy.registrationDisabled);
      else if (code === "INVITATION_INVALID") setError(copy.inviteInvalid);
      else if (code === "ACTIVATIONS_BLOCKED") setError(copy.inviteBlocked);
      else if (code === "WEAK_PASSWORD") setError(copy.weakPassword);
      else if (code === "TERMS_NOT_ACCEPTED") setError(copy.needTerms);
      else if (code === "RATE_LIMITED") setError(copy.rateLimited);
      else setError(copy.requestFailed);
      setBusy(false);
    }
  }

  return (
    <form className="account-form" method="post" onSubmit={(event) => void onSubmit(event)}>
      {signupBlocked ? <AlertBox tone="error">{copy.registrationDisabled}</AlertBox> : null}
      {inviteNotFound ? <AlertBox tone="error">{copy.inviteInvalid}</AlertBox> : null}
      {inviteInfo?.valid && !inviteInfo.used ? (
        <AlertBox tone="info">
          <p>
            <strong>{inviteTypeLabel(lang, inviteInfo.type)}</strong>
            {inviteInfo.type !== "complimentary" ? (
              <>
                {" "}
                — {copy.org}: <strong>{inviteInfo.organizationName}</strong>
              </>
            ) : null}
          </p>
          {inviteInfo.isLifetime ? <p>{copy.lifetimeLabel}</p> : inviteInfo.durationLabel ? <p>{inviteInfo.durationLabel}</p> : null}
          {inviteNoPayment ? <p>{copy.registerNoPayment}</p> : null}
          {inviteInfo.intendedEmail ? (
            <p>
              {copy.intendedEmailLabel}: <strong>{inviteInfo.intendedEmail}</strong>
            </p>
          ) : null}
        </AlertBox>
      ) : inviteInfo?.used ? (
        <AlertBox tone="error">{copy.inviteUsed}</AlertBox>
      ) : null}

      <div className="field">
        <label htmlFor={nameId}>{copy.name}</label>
        <input
          id={nameId}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={copy.namePlaceholder}
          autoComplete="name"
          required
        />
      </div>

      <div className="field">
        <label htmlFor={emailId}>{copy.email}</label>
        <input
          id={emailId}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={copy.emailPlaceholder}
          autoComplete="email"
          readOnly={emailLocked}
          required
        />
      </div>

      <PasswordInput
        id={passwordId}
        label={copy.password}
        hint={copy.passwordHint}
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        minLength={8}
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />

      <PasswordInput
        id={confirmId}
        label={copy.confirm}
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        minLength={8}
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />

      <label className="account-check">
        <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
        <span>
          {copy.termsPrefix}{" "}
          <Link className="account-text-link is-strong" href={routes[lang].terms}>
            {copy.termsLink}
          </Link>{" "}
          {copy.termsJoin}{" "}
          <Link className="account-text-link is-strong" href={routes[lang].privacy}>
            {copy.privacy}
          </Link>
        </span>
      </label>

      {error ? <AlertBox tone="error">{error}</AlertBox> : null}

      <button className="button account-submit" type="submit" disabled={busy || inviteInfo?.used === true || signupBlocked}>
        {busy ? copy.creating : copy.create}
      </button>

      <div className="account-divider-footer">
        <span>{copy.haveAccount}</span>
        <Link
          className="account-text-link is-strong"
          href={invite ? `${accountPath(lang, "/login")}?invite=${encodeURIComponent(invite)}` : accountPath(lang, "/login")}
        >
          {copy.login}
        </Link>
      </div>
    </form>
  );
}

export function ForgotForm({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await accountApi.forgot(email, lang);
      setSent(true);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(code === "RATE_LIMITED" ? copy.rateLimited : copy.requestFailed);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="account-stack">
        <AlertBox tone="success">{copy.resetSent}</AlertBox>
        <div className="account-actions-row">
          <Link className="button button-secondary" href={accountPath(lang, "/login")}>
            {copy.backToLogin}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="account-form" method="post" onSubmit={(event) => void onSubmit(event)}>
      <div className="field">
        <label htmlFor={emailId}>{copy.email}</label>
        <input
          id={emailId}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={copy.emailPlaceholder}
          autoComplete="email"
          required
        />
      </div>

      {error ? <AlertBox tone="error">{error}</AlertBox> : null}

      <button className="button account-submit" type="submit" disabled={busy}>
        {busy ? copy.sending : copy.sendReset}
      </button>

      <div className="account-divider-footer">
        <Link className="account-text-link is-strong" href={accountPath(lang, "/login")}>
          {copy.backToLogin}
        </Link>
      </div>
    </form>
  );
}

export function ChangePasswordForm({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const ready = useSyncExternalStore(accountApi.subscribeSession, accountApi.sessionReady, () => false);
  const currentId = useId();
  const passwordId = useId();
  const confirmId = useId();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return (
      <div className="account-skeleton" aria-busy="true">
        <span />
        <span />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="account-empty">
        <h2>{copy.notSignedInTitle}</h2>
        <p>{copy.notSignedInBody}</p>
        <div className="account-actions-row">
          <Link className="button" href={accountPath(lang, "/login")}>
            {copy.login}
          </Link>
        </div>
      </div>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(copy.mismatch);
      return;
    }
    setBusy(true);
    try {
      await accountApi.changePassword(current, password);
      setDone(true);
      setCurrent("");
      setPassword("");
      setConfirm("");
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "INVALID_CURRENT_PASSWORD") setError(copy.badCurrentPassword);
      else if (code === "WEAK_PASSWORD") setError(copy.weakPassword);
      else if (code === "NOT_SIGNED_IN" || code === "SESSION_EXPIRED") router.push(accountPath(lang, "/login"));
      else setError(copy.requestFailed);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="account-stack">
        <AlertBox tone="success">{copy.changePasswordDone}</AlertBox>
        <div className="account-actions-row">
          <Link className="button" href={accountPath(lang, "/account")}>
            {copy.goToAccount}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="account-form" method="post" onSubmit={(event) => void onSubmit(event)}>
      <PasswordInput
        id={currentId}
        label={copy.currentPassword}
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />
      <PasswordInput
        id={passwordId}
        label={copy.password}
        hint={copy.passwordHint}
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        minLength={8}
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />
      <PasswordInput
        id={confirmId}
        label={copy.confirm}
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        minLength={8}
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />
      {error ? <AlertBox tone="error">{error}</AlertBox> : null}
      <button className="button account-submit" type="submit" disabled={busy}>
        {busy ? copy.savingPassword : copy.savePassword}
      </button>
      <div className="account-divider-footer">
        <Link className="account-text-link" href={accountPath(lang, "/forgot-password")}>
          {copy.forgotLink}
        </Link>
      </div>
    </form>
  );
}

export function ResetForm({ lang, token }: { lang: Lang; token?: string }) {
  const copy = copyOf(lang);
  const params = useSearchParams();
  const resolvedToken = token || params.get("token") || "";
  const passwordId = useId();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!resolvedToken) {
      setError(copy.verifyFail);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const ok = await accountApi.reset(resolvedToken, password);
      if (!ok) setError(copy.verifyFail);
      else setDone(true);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "WEAK_PASSWORD") setError(copy.weakPassword);
      else if (code === "RATE_LIMITED") setError(copy.rateLimited);
      else setError(copy.verifyFail);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="account-stack">
        <AlertBox tone="success">{copy.resetDone}</AlertBox>
        <div className="account-actions-row">
          <Link className="button" href={accountPath(lang, "/login")}>
            {copy.login}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="account-form" method="post" onSubmit={(event) => void onSubmit(event)}>
      <PasswordInput
        id={passwordId}
        label={copy.password}
        hint={copy.passwordHint}
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        minLength={8}
        showLabel={copy.showPassword}
        hideLabel={copy.hidePassword}
      />
      {error ? <AlertBox tone="error">{error}</AlertBox> : null}
      <button className="button account-submit" type="submit" disabled={busy}>
        {copy.changePassword}
      </button>
    </form>
  );
}

const VERIFY_RESEND_COOLDOWN_KEY = "khidi_verify_resend_until";

export function VerifyPanel({ lang, token }: { lang: Lang; token?: string }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const params = useSearchParams();
  const value = token || params.get("token") || "";
  const [state, setState] = useState<"idle" | "checking" | "ok" | "bad">(value ? "checking" : "idle");
  const [verifiedNextStep, setVerifiedNextStep] = useState<"payment" | "account" | null>(null);
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const emailId = useId();
  const [resendEmailInput, setResendEmailInput] = useState<string | null>(null);
  const resendEmail = resendEmailInput ?? (session?.user.email || accountApi.readPendingVerifyEmail());
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const resendCooldown = useResendCooldown(VERIFY_RESEND_COOLDOWN_KEY);

  useEffect(() => {
    if (!value) return;
    let active = true;
    void accountApi
      .verify(value)
      .then((res) => {
        if (!active) return;
        setState(res.ok ? "ok" : "bad");
        setVerifiedNextStep(res.nextStep ?? null);
        if (res.ok && accountApi.session()) {
          router.replace(accountPath(lang, "/account"));
        }
      })
      .catch(() => {
        if (active) setState("bad");
      });
    return () => {
      active = false;
    };
  }, [value, lang, router]);

  async function onResend(event: FormEvent) {
    event.preventDefault();
    if (!resendEmail.trim() || resendCooldown.active) return;
    setResending(true);
    setResendNote(null);
    try {
      await accountApi.resendVerification(resendEmail.trim(), lang);
      setResendNote({ tone: "success", text: copy.resendDone });
      resendCooldown.start();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setResendNote({ tone: "error", text: code === "RATE_LIMITED" ? copy.resendCooldown : copy.requestFailed });
      if (code === "RATE_LIMITED") {
        resendCooldown.start();
      }
    } finally {
      setResending(false);
    }
  }

  const resendLabel = resending ? (
    copy.resending
  ) : resendCooldown.active ? (
    <span className="resend-cooldown-label">
      <span>{copy.resendWait}</span>
      <span className="resend-cooldown-digits">{resendCooldown.timeLabel}</span>
    </span>
  ) : (
    copy.resendVerification
  );

  if (!value && state === "idle") {
    return (
      <div className="account-stack">
        <AlertBox tone="info">{copy.verifySent}</AlertBox>
        <form className="account-form" onSubmit={(e) => void onResend(e)}>
          <div className="field">
            <label htmlFor={emailId}>{copy.email}</label>
            <input
              id={emailId}
              type="email"
              value={resendEmail}
              onChange={(e) => setResendEmailInput(e.target.value)}
              placeholder={copy.emailPlaceholder}
              required
            />
          </div>
          {resendNote ? <AlertBox tone={resendNote.tone}>{resendNote.text}</AlertBox> : null}
          <div className="account-actions-row">
            <a
              className="button"
              href="https://mail.google.com/mail/u/0/#inbox"
              target="_blank"
              rel="noopener noreferrer"
            >
              <GmailIcon />
              <span>{copy.openGmail}</span>
            </a>
            <button type="submit" className="button button-secondary" disabled={resending || resendCooldown.active}>
              {resendLabel}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (state === "ok") {
    const skipPayment =
      verifiedNextStep === "account" ||
      (session &&
        session.entitlement.status === "active" &&
        (session.entitlement.source === "complimentary" || session.entitlement.source === "organization"));
    return (
      <div className="account-stack">
        <AlertBox tone="success">{skipPayment ? copy.verifiedNoPayment : copy.verified}</AlertBox>
        <div className="account-actions-row">
          {skipPayment ? (
            <a className="button" href="khidi://invite/accepted">
              {copy.openApp}
              <Icon name="arrowRight" size={16} />
            </a>
          ) : (
            <Link className="button" href={accountPath(lang, "/payment")}>
              {copy.paymentTitle}
              <Icon name="arrowRight" size={16} />
            </Link>
          )}
          <Link className="button button-secondary" href={accountPath(lang, "/account")}>
            {copy.goToAccount}
          </Link>
        </div>
      </div>
    );
  }

  if (state === "bad") {
    return (
      <div className="account-stack">
        <AlertBox tone="error">{copy.verifyFail}</AlertBox>
        <form className="account-form" onSubmit={(e) => void onResend(e)}>
          <div className="field">
            <label htmlFor={emailId}>{copy.email}</label>
            <input
              id={emailId}
              type="email"
              value={resendEmail}
              onChange={(e) => setResendEmailInput(e.target.value)}
              placeholder={copy.emailPlaceholder}
              required
            />
          </div>
          {resendNote ? <AlertBox tone={resendNote.tone}>{resendNote.text}</AlertBox> : null}
          <div className="account-actions-row">
            <button type="submit" className="button" disabled={resending || resendCooldown.active}>
              {resendLabel}
            </button>
            <Link className="button button-secondary" href={accountPath(lang, "/login")}>
              {copy.backToLogin}
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return <AlertBox tone="info">{copy.verifyChecking}</AlertBox>;
}

const SANDBOX_CARDS = [
  { key: "approveNo3ds" as const, number: "4444555511116666", formatted: "4444 5555 1111 6666", tone: "ok" as const },
  { key: "approve3ds" as const, number: "4444555566669999", formatted: "4444 5555 6666 9999", tone: "ok" as const },
  { key: "decline" as const, number: "4444111155556666", formatted: "4444 1111 5555 6666", tone: "bad" as const },
];

export function PaymentPanel({ lang, purpose }: { lang: Lang; purpose: "register" | "renew" }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const ready = useSyncExternalStore(accountApi.subscribeSession, accountApi.sessionReady, () => false);
  const [quote, setQuote] = useState<PricingQuote>(() => accountApi.quotePricing(session?.user.email ?? ""));
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copiedCard, setCopiedCard] = useState<string | null>(null);
  const flittMode = accountApi.flittEnabled();

  useEffect(() => {
    let active = true;
    void accountApi.getAppConfig(lang).then((cfg) => {
      if (active) setConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, [lang]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void accountApi
      .fetchPricingQuote(purpose)
      .then((liveQuote) => {
        if (active) setQuote(liveQuote);
      })
      .catch(() => {
        if (active) setQuote(accountApi.quotePricing(session.user.email));
      });
    return () => {
      active = false;
    };
  }, [purpose, session]);

  if (!ready) {
    return (
      <div className="account-skeleton" aria-busy="true">
        <span />
        <span />
      </div>
    );
  }

  if (!session && !accountApi.mockEnabled() && !flittMode) {
    return (
      <div className="account-empty">
        <h2>{copy.notSignedInTitle}</h2>
        <p>{copy.notSignedInBody}</p>
        <div className="account-actions-row">
          <Link className="button" href={accountPath(lang, "/login")}>
            {copy.login}
          </Link>
        </div>
      </div>
    );
  }

  const paymentsDisabled = config?.paymentsEnabled === false;
  const durationLabel = quote.accessDurationLabel || copy.planPeriod;
  const payLabel =
    lang === "ka"
      ? `გადახდა Flitt-ით — ${formatMoney(quote.finalAmount, quote.currency)}`
      : `Pay ${formatMoney(quote.finalAmount, quote.currency)} with Flitt`;

  async function start() {
    setError("");
    setBusy(true);
    try {
      const payment = await accountApi.createPayment(purpose, lang);
      if (payment.provider === "flitt" && payment.checkoutUrl.startsWith("https://")) {
        window.location.assign(payment.checkoutUrl);
        return;
      }
      router.push(`${accountPath(lang, "/payment/pending")}?id=${encodeURIComponent(payment.id)}`);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "PAYMENTS_DISABLED") setError(copy.paymentsDisabled);
      else if (code === "EMAIL_NOT_VERIFIED") setError(copy.emailNotVerified);
      else if (code === "ACCOUNT_SUSPENDED") setError(copy.accountSuspended);
      else setError(copy.payError);
      setBusy(false);
    }
  }

  function copyNumber(num: string) {
    void navigator.clipboard?.writeText(num);
    setCopiedCard(num);
    window.setTimeout(() => setCopiedCard((cur) => (cur === num ? null : cur)), 1600);
  }

  return (
    <div className="account-stack">
      <div className="plan-summary">
        <div className="plan-summary-top">
          <div>
            <p className="plan-title">{copy.planTitle}</p>
            <p className="plan-period">{durationLabel}</p>
          </div>
          <p className="plan-price">{formatMoney(quote.finalAmount, quote.currency)}</p>
        </div>
        <ul className="plan-perks">
          {copy.planPerks.map((perk) => (
            <li key={perk}>
              <Icon name="check" size={16} strokeWidth={2.4} />
              <span>{perk}</span>
            </li>
          ))}
        </ul>
      </div>

      <PricingBreakdown
        lang={lang}
        originalPrice={quote.originalPrice}
        appliedRule={quote.appliedRule}
        finalAmount={quote.finalAmount}
        currency={quote.currency}
      />

      <AlertBox tone="info">{copy.payHint}</AlertBox>

      {paymentsDisabled ? <AlertBox tone="error">{copy.paymentsDisabled}</AlertBox> : null}
      {error ? <AlertBox tone="error">{error}</AlertBox> : null}

      <button
        className="button account-submit"
        type="button"
        disabled={busy || paymentsDisabled || quote.finalAmount <= 0}
        onClick={() => void start()}
      >
        <Icon name="card" size={18} />
        <span>{busy ? copy.payStarting : payLabel}</span>
      </button>

      {flittMode ? (
        <div className="sandbox-panel">
          <div className="sandbox-head">
            <span className="status-pill is-info">SANDBOX</span>
            <strong>{copy.sandboxTitle}</strong>
          </div>
          <p className="sandbox-note">{copy.sandboxNote}</p>
          <ul className="sandbox-cards">
            {SANDBOX_CARDS.map((card) => {
              const label =
                card.key === "approveNo3ds"
                  ? copy.sandboxApproveNo3ds
                  : card.key === "approve3ds"
                    ? copy.sandboxApprove3ds
                    : copy.sandboxDecline;
              return (
                <li key={card.number} className="sandbox-card-row">
                  <div className="sandbox-card-meta">
                    <span className={`sandbox-dot is-${card.tone}`} aria-hidden="true" />
                    <div>
                      <p className="sandbox-card-label">{label}</p>
                      <code className="sandbox-card-num">{card.formatted}</code>
                    </div>
                  </div>
                  <button type="button" className="account-chip-btn" onClick={() => copyNumber(card.number)}>
                    <Icon name={copiedCard === card.number ? "check" : "copy"} size={14} />
                    <span>{copiedCard === card.number ? copy.copied : copy.copy}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function PendingPanel({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const [record, setRecord] = useState<PaymentRecord | null>(null);
  const [checking, setChecking] = useState(false);

  const checkOnce = useCallback(async () => {
    if (!id) return;
    setChecking(true);
    try {
      const payment = await accountApi.payment(id);
      if (!payment) return;
      setRecord(payment);
      if (payment.status === "paid") {
        window.location.replace(`${accountPath(lang, "/payment/success")}?id=${encodeURIComponent(id)}`);
      }
    } finally {
      setChecking(false);
    }
  }, [id, lang]);

  useEffect(() => {
    if (!id) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const payment = await accountApi.payment(id).catch(() => null);
      if (stop || !payment) return;
      setRecord(payment);
      if (payment.status === "paid") {
        window.location.replace(`${accountPath(lang, "/payment/success")}?id=${encodeURIComponent(id)}`);
      }
      if (payment.status === "failed") {
        stop = true;
      }
    };
    void tick();
    const timer = window.setInterval(() => {
      if (!stop) void tick();
    }, 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [id, lang]);

  if (record?.status === "failed") {
    return (
      <div className="account-stack">
        <AlertBox tone="error">
          <strong>{copy.paymentFailedTitle}</strong>
          <p>{record.responseDescription || copy.paymentFailedBody}</p>
        </AlertBox>

        <dl className="receipt-grid">
          <div>
            <dt>{copy.orderRef}</dt>
            <dd className="mono">{record.id}</dd>
          </div>
          {record.flittStatus ? (
            <div>
              <dt>{copy.flittStatusLabel}</dt>
              <dd>
                <span className="status-pill is-bad">{record.flittStatus}</span>
              </dd>
            </div>
          ) : null}
          {record.maskedCard ? (
            <div>
              <dt>{copy.cardLabel}</dt>
              <dd className="mono">{record.maskedCard}</dd>
            </div>
          ) : null}
        </dl>

        <div className="account-actions-row">
          <Link className="button" href={accountPath(lang, "/payment")}>
            {copy.tryAgain}
          </Link>
          <Link className="button button-secondary" href={accountPath(lang, "/account")}>
            {copy.goToAccount}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="account-stack">
      <div className="pending-status-banner" role="status" aria-live="polite">
        <span className="pending-pulse" aria-hidden="true" />
        <p>{copy.pendingBody}</p>
      </div>

      {id ? (
        <dl className="receipt-grid">
          <div>
            <dt>{copy.orderRef}</dt>
            <dd className="mono">{id}</dd>
          </div>
          {record?.flittStatus ? (
            <div>
              <dt>{copy.flittStatusLabel}</dt>
              <dd>
                <span className="status-pill is-warn">{record.flittStatus}</span>
              </dd>
            </div>
          ) : null}
          {record?.amountLabel ? (
            <div>
              <dt>{copy.amountLabel}</dt>
              <dd className="tabular">{record.amountLabel}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <div className="account-actions-row">
        <button type="button" className="button button-secondary" disabled={checking} onClick={() => void checkOnce()}>
          <Icon name="refresh" size={16} />
          <span>{copy.pendingCheckNow}</span>
        </button>
        {record?.checkoutUrl && record.checkoutUrl.startsWith("https://") ? (
          <a className="button" href={record.checkoutUrl}>
            {copy.pendingReopen}
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function SuccessPanel({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const [record, setRecord] = useState<PaymentRecord | null>(null);

  useEffect(() => {
    if (!id) return;
    void accountApi.payment(id).then((payment) => {
      if (payment?.status === "paid") setRecord(payment);
    });
  }, [id]);

  if (!record) {
    return (
      <div className="pending-status-banner" role="status" aria-live="polite">
        <span className="pending-pulse" aria-hidden="true" />
        <p>{copy.pendingBody}</p>
      </div>
    );
  }

  return (
    <div className="account-stack">
      <AlertBox tone="success">
        <span>{copy.successBody}</span>
      </AlertBox>

      <dl className="receipt-grid">
        <div>
          <dt>{copy.validUntil}</dt>
          <dd className="tabular">{formatDate(record.expiresAt, lang)}</dd>
        </div>
        {record.amountLabel ? (
          <div>
            <dt>{copy.amountLabel}</dt>
            <dd className="tabular">{record.amountLabel}</dd>
          </div>
        ) : null}
        <div>
          <dt>{copy.orderRef}</dt>
          <dd className="mono">{record.id}</dd>
        </div>
        {record.maskedCard ? (
          <div>
            <dt>{copy.cardLabel}</dt>
            <dd className="mono">{record.maskedCard}</dd>
          </div>
        ) : null}
      </dl>

      {record.signatureVerified ? (
        <p className="verified-footnote">
          <Icon name="check" size={15} strokeWidth={2.5} />
          <span>{copy.verifiedBadge}</span>
        </p>
      ) : null}

      <div className="account-actions-row">
        <a className="button" href="khidi://payment/complete">
          {copy.openApp}
        </a>
        <Link className="button button-secondary" href={accountPath(lang, "/account")}>
          {copy.goToAccount}
        </Link>
      </div>
    </div>
  );
}

export function AccountPanel({ lang }: { lang: Lang }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const ready = useSyncExternalStore(accountApi.subscribeSession, accountApi.sessionReady, () => false);
  const [historyState, setHistoryState] = useState<{ userId: string | null; items: PaymentHistoryItem[] }>(() => ({
    userId: session?.user.id ?? null,
    items: session ? accountApi.history() : [],
  }));
  const [confirm, setConfirm] = useState<"logout" | "delete" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const sessionUserId = session?.user.id ?? null;

  useEffect(() => {
    if (!sessionUserId) return;
    let active = true;
    void accountApi.getEntitlement();
    void accountApi
      .fetchHistory()
      .then((items) => {
        if (active) setHistoryState({ userId: sessionUserId, items });
      })
      .catch(() => {
        if (active) setHistoryState({ userId: sessionUserId, items: [] });
      });
    return () => {
      active = false;
    };
  }, [sessionUserId]);

  const history = sessionUserId && historyState.userId === sessionUserId ? historyState.items : [];

  if (!ready) {
    return (
      <div className="account-skeleton" aria-busy="true">
        <span />
        <span />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="account-empty">
        <h2>{copy.notSignedInTitle}</h2>
        <p>{copy.notSignedInBody}</p>
        <div className="account-actions-row">
          <Link className="button" href={accountPath(lang, "/login")}>
            {copy.login}
          </Link>
          <Link className="button button-secondary" href={accountPath(lang, "/register")}>
            {copy.createAccount}
          </Link>
        </div>
      </div>
    );
  }

  const org = session.user.organizationName || session.entitlement.organizationName;
  const tone = statusTone(session.entitlement.status);
  const statusLabel = copy.statuses[session.entitlement.status] ?? session.entitlement.status;
  const needsPayment = session.entitlement.status === "payment_pending" || session.entitlement.status === "expired";
  const classification = accountClassification(session.user, session.entitlement);
  const complimentary = classification === "complimentary";
  const activeComplimentary = complimentary && session.entitlement.status === "active";
  const lifetimeComplimentary = activeComplimentary && session.entitlement.isLifetime;
  const freeAccess = isFreeAccessSession(session);
  const showBilling = !freeAccess && (needsPayment || (!lifetimeComplimentary && session.entitlement.status === "active"));

  return (
    <div className="account-dashboard">
      <div className="account-profile-bar">
        <div className="account-profile-id">
          <div className="account-avatar" aria-hidden="true">
            {initialsOf(session.user.name)}
          </div>
          <div>
            <h2 className="account-user-name">{session.user.name}</h2>
            <p className="account-user-email">{session.user.email}</p>
          </div>
        </div>
        <span className={`status-pill is-${tone}`}>{statusLabel}</span>
      </div>

      <dl className="account-kv-grid">
        <div className="account-kv-item">
          <dt>{copy.status}</dt>
          <dd>{statusLabel}</dd>
        </div>
        <div className="account-kv-item">
          <dt>{copy.classificationLabel}</dt>
          <dd>{classificationLabel(lang, classification)}</dd>
        </div>
        <div className="account-kv-item">
          <dt>{org ? copy.org : copy.accountTypeLabel}</dt>
          <dd>{org || classificationLabel(lang, classification)}</dd>
        </div>
        <div className="account-kv-item">
          <dt>{copy.starts}</dt>
          <dd className="tabular">{formatDate(session.entitlement.startsAt, lang)}</dd>
        </div>
        <div className="account-kv-item">
          <dt>{lifetimeComplimentary ? copy.lifetimeLabel : copy.expires}</dt>
          <dd className="tabular">
            {activeComplimentary ? complimentaryDurationLabel(lang, session.entitlement) : formatDate(session.entitlement.expiresAt, lang)}
          </dd>
        </div>
      </dl>

      {activeComplimentary ? (
        <div className="complimentary-card">
          <p className="complimentary-card-title">{copy.complimentaryFreeAccess}</p>
          <p className="complimentary-card-body">{copy.complimentaryNotice}</p>
        </div>
      ) : null}

      <div className="account-actions-row">
        {session.entitlement.status === "pending_verification" ? (
          <button
            type="button"
            className="button"
            disabled={resending}
            onClick={() => {
              setResending(true);
              setResendNote(null);
              void accountApi
                .resendVerification(session.user.email, lang)
                .then(() => setResendNote({ tone: "success", text: copy.resendDone }))
                .catch((err) => {
                  const code = err instanceof Error ? err.message : "";
                  setResendNote({ tone: "error", text: code === "RATE_LIMITED" ? copy.resendCooldown : copy.requestFailed });
                })
                .finally(() => setResending(false));
            }}
          >
            {resending ? copy.resending : copy.resendVerification}
          </button>
        ) : null}
        {showBilling ? (
          <Link className="button" href={accountPath(lang, needsPayment ? "/payment" : "/renew")}>
            <Icon name="card" size={18} />
            <span>{needsPayment ? copy.payNow : copy.renew}</span>
          </Link>
        ) : null}
        <Link className="button button-secondary" href={accountPath(lang, "/change-password")}>
          {copy.changePassword}
        </Link>
        <button type="button" className="ghost account-logout-btn" onClick={() => setConfirm("logout")}>
          <Icon name="logout" size={16} />
          <span>{copy.logout}</span>
        </button>
      </div>
      {resendNote ? <AlertBox tone={resendNote.tone}>{resendNote.text}</AlertBox> : null}

      <AccountConfirm
        lang={lang}
        open={confirm === "logout"}
        title={copy.logoutTitle}
        body={copy.logoutBody}
        confirmLabel={copy.logoutConfirm}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          accountApi.logout();
          router.push(accountPath(lang, "/login"));
        }}
      />
      <AccountConfirm
        lang={lang}
        open={confirm === "delete"}
        title={copy.deleteAccountTitle}
        body={copy.deleteAccountBody}
        confirmLabel={copy.deleteAccountConfirm}
        destructive
        loading={deleting}
        loadingLabel={copy.deletingAccount}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setDeleting(true);
          void accountApi
            .deleteAccount()
            .then(() => {
              setConfirm(null);
              router.push(accountPath(lang, "/login"));
            })
            .catch(() => setDeleting(false));
        }}
      />

      <section className="account-history-section" aria-labelledby="history-heading">
        <div className="account-section-head">
          <h2 id="history-heading">{copy.history}</h2>
        </div>
        {history.length === 0 ? (
          <div className="history-empty">
            <p className="history-empty-title">{copy.noHistory}</p>
            <p className="history-empty-hint">{copy.noHistoryHint}</p>
          </div>
        ) : (
          <ul className="history-list">
            {history.map((item) => (
              <li key={item.id} className="history-row">
                <div className="history-main">
                  <span className="history-date tabular">{formatDate(item.paidAt, lang)}</span>
                  <span className="history-meta mono">
                    {item.id}
                    {item.maskedCard ? ` · ${item.maskedCard}` : ""}
                  </span>
                </div>
                <div className="history-right">
                  <strong className="history-amount tabular">{item.amountLabel}</strong>
                  {item.appliedRule ? (
                    <span className="history-pricing-meta">{pricingRuleLabel(lang, item.appliedRule)}</span>
                  ) : null}
                  {item.originalPrice != null && item.finalAmount != null && item.originalPrice !== item.finalAmount ? (
                    <span className="history-pricing-meta tabular">
                      {formatMoney(item.originalPrice, item.currency ?? "GEL")} → {formatMoney(item.finalAmount, item.currency ?? "GEL")}
                    </span>
                  ) : null}
                  <span className="status-pill is-ok">{item.provider === "flitt" ? "Flitt" : copy.statuses.active}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="account-delete-row">
        <button
          type="button"
          className="account-delete-btn"
          disabled={deleting}
          onClick={() => setConfirm("delete")}
        >
          {copy.deleteAccount}
        </button>
      </div>
    </div>
  );
}

export function InvitePanel({ lang, token }: { lang: Lang; token: string }) {
  const copy = copyOf(lang);
  const router = useRouter();
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const [info, setInfo] = useState<InvitationInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void accountApi
      .invitation(token)
      .then((res) => {
        if (active) setInfo(res);
      })
      .catch(() => {
        if (active) {
          setInfo({
            token,
            valid: false,
            expired: true,
            organizationName: "",
            activationsBlocked: false,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function acceptInvite() {
    setError("");
    setBusy(true);
    try {
      await accountApi.activate(token);
      router.push(accountPath(lang, "/account"));
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "INTENDED_EMAIL_MISMATCH") setError(copy.intendedEmailMismatch);
      else if (code === "EMAIL_NOT_VERIFIED") setError(copy.emailNotVerified);
      else if (code === "ACTIVATIONS_BLOCKED") setError(copy.inviteBlocked);
      else setError(copy.inviteInvalid);
      setBusy(false);
    }
  }

  if (!info) {
    return (
      <div className="account-skeleton" aria-busy="true">
        <span />
        <span />
      </div>
    );
  }

  if (info.used) {
    return (
      <div className="account-stack">
        <AlertBox tone="error">{copy.inviteUsed}</AlertBox>
        <div className="account-actions-row">
          <Link className="button button-secondary" href={accountPath(lang, "/login")}>
            {copy.login}
          </Link>
        </div>
      </div>
    );
  }

  if (!info.valid || info.expired) {
    return (
      <div className="account-stack">
        <AlertBox tone="error">{copy.inviteInvalid}</AlertBox>
        <div className="account-actions-row">
          <Link className="button button-secondary" href={accountPath(lang, "/login")}>
            {copy.login}
          </Link>
        </div>
      </div>
    );
  }

  if (info.activationsBlocked) {
    return (
      <div className="account-stack">
        <AlertBox tone="error">{copy.inviteBlocked}</AlertBox>
        <div className="account-actions-row">
          <Link className="button button-secondary" href={routes[lang].home}>
            {copy.home}
          </Link>
        </div>
      </div>
    );
  }

  const loginHref = `${accountPath(lang, "/login")}?invite=${encodeURIComponent(token)}`;
  const registerHref = `${accountPath(lang, "/register")}?invite=${encodeURIComponent(token)}&source=invite`;

  return (
    <div className="account-stack">
      <div className={`invite-org-card${info.type === "complimentary" ? " is-complimentary" : ""}`}>
        <span className="invite-org-label">{inviteTypeLabel(lang, info.type)}</span>
        <strong className="invite-org-name">
          {info.type === "complimentary" ? copy.complimentaryFreeAccess : info.organizationName}
        </strong>
        {info.isLifetime ? <span className="invite-org-meta">{copy.lifetimeLabel}</span> : null}
        {info.durationLabel && !info.isLifetime ? <span className="invite-org-meta">{info.durationLabel}</span> : null}
        {info.intendedEmail ? (
          <span className="invite-org-meta">
            {copy.intendedEmailLabel}: {info.intendedEmail}
          </span>
        ) : null}
      </div>
      <p className="account-body-copy">{info.type === "complimentary" ? copy.registerNoPayment : copy.inviteBody}</p>
      {error ? <AlertBox tone="error">{error}</AlertBox> : null}
      <div className="account-actions-row">
        {session ? (
          <button type="button" className="button" disabled={busy} onClick={() => void acceptInvite()}>
            {busy ? copy.loggingIn : copy.acceptInvite}
            <Icon name="arrowRight" size={16} />
          </button>
        ) : (
          <>
            <Link className="button" href={registerHref}>
              {copy.createAccount}
              <Icon name="arrowRight" size={16} />
            </Link>
            <Link className="button button-secondary" href={loginHref}>
              {copy.login}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
