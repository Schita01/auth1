import { Suspense, type ReactNode } from "react";
import type { Lang } from "@/config/site";
import { accountCopy } from "@/content/account";
import { AccountShell } from "./AccountShell";
import {
  AccountPanel,
  ChangePasswordForm,
  ForgotForm,
  InvitePanel,
  LoginForm,
  PaymentPanel,
  PendingPanel,
  RegisterForm,
  ResetForm,
  SuccessPanel,
  VerifyPanel,
} from "./Forms";
import { InviteQueryInner } from "./InviteQueryInner";

function Wait({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="account-skeleton" aria-busy="true">
          <span />
          <span />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export function LoginPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/login" title={c.loginTitle} lead={c.loginLead} icon="lock" authTabs="login">
      <Wait>
        <LoginForm lang={lang} />
      </Wait>
    </AccountShell>
  );
}

export function RegisterPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/register" title={c.registerTitle} lead={c.registerLead} icon="person" authTabs="register">
      <Wait>
        <RegisterForm lang={lang} />
      </Wait>
    </AccountShell>
  );
}

export function ForgotPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/forgot-password" title={c.forgotTitle} lead={c.forgotLead} icon="mail">
      <ForgotForm lang={lang} />
    </AccountShell>
  );
}

export function ResetPage({ lang, token }: { lang: Lang; token?: string }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/reset-password" title={c.resetTitle} lead={c.resetLead} icon="lock">
      <Wait>
        <ResetForm lang={lang} token={token} />
      </Wait>
    </AccountShell>
  );
}

export function VerifyPage({ lang, token }: { lang: Lang; token?: string }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/verify-email" title={c.verifyTitle} lead={c.verifyLead} icon="mail" showAccountShortcut={false}>
      <Wait>
        <VerifyPanel lang={lang} token={token} />
      </Wait>
    </AccountShell>
  );
}

export function PaymentPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/payment" title={c.paymentTitle} lead={c.paymentLead} icon="card">
      <PaymentPanel lang={lang} purpose="register" />
    </AccountShell>
  );
}

export function RenewPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/renew" title={c.renewTitle} lead={c.renewLead} icon="refresh">
      <PaymentPanel lang={lang} purpose="renew" />
    </AccountShell>
  );
}

export function PendingPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/payment/pending" title={c.pendingTitle} lead={c.pendingLead} icon="clock">
      <Wait>
        <PendingPanel lang={lang} />
      </Wait>
    </AccountShell>
  );
}

export function SuccessPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/payment/success" title={c.successTitle} lead={c.successLead} icon="check">
      <Wait>
        <SuccessPanel lang={lang} />
      </Wait>
    </AccountShell>
  );
}

export function AccountPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/account" title={c.accountTitle} lead={c.accountLead} icon="person" wide>
      <AccountPanel lang={lang} />
    </AccountShell>
  );
}

export function ChangePasswordPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/change-password" title={c.changePasswordTitle} lead={c.changePasswordLead} icon="lock">
      <ChangePasswordForm lang={lang} />
    </AccountShell>
  );
}

export function InvitePage({ lang, token }: { lang: Lang; token: string }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/invite" title={c.inviteTitle} lead={c.inviteLead} icon="folder">
      <InvitePanel lang={lang} token={token} />
    </AccountShell>
  );
}

export function InviteQueryPage({ lang }: { lang: Lang }) {
  const c = accountCopy[lang];
  return (
    <AccountShell lang={lang} path="/invite" title={c.inviteTitle} lead={c.inviteLead} icon="folder">
      <Wait>
        <InviteQueryInner lang={lang} />
      </Wait>
    </AccountShell>
  );
}
