"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import type { Lang } from "@/config/site";
import { accountPath } from "@/content/account";
import { accountApi } from "@/lib/account/api";
import { Icon } from "@/components/Icon";

const ACCOUNT_SEGMENTS = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/change-password",
  "/verify-email",
  "/account",
  "/payment",
  "/renew",
  "/invite",
];

function isAccountRoute(pathname: string): boolean {
  const clean = pathname.replace(/^\/en(?=\/|$)/, "") || "/";
  return ACCOUNT_SEGMENTS.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`));
}

export function ProfileLink({
  lang,
  signedInLabel,
  registerLabel,
  loginLabel,
}: {
  lang: Lang;
  signedInLabel: string;
  registerLabel: string;
  loginLabel: string;
}) {
  const pathname = usePathname() ?? "";
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const active = isAccountRoute(pathname);

  if (session) {
    const text = `${signedInLabel} (${session.user.name})`;
    return (
      <Link
        className={`pill icon-only profile-link is-signed-in${active ? " is-active" : ""}`}
        href={accountPath(lang, "/account")}
        aria-label={text}
        title={text}
        aria-current={active ? "page" : undefined}
      >
        <Icon name="person" size={18} />
        <span className="profile-dot" aria-hidden="true" />
      </Link>
    );
  }

  // DRAFT (legacy mode): hide Register / Sign in in the desktop navbar.
  // Uncomment the block below to restore the auth buttons.
  void registerLabel;
  void loginLabel;
  return null;
  /*
  return (
    <>
      <Link className="button header-cta" href={accountPath(lang, "/register")}>
        {registerLabel}
      </Link>
      <Link className="pill header-auth-btn" href={accountPath(lang, "/login")}>
        {loginLabel}
      </Link>
    </>
  );
  */
}
