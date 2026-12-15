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

export function ProfileLink({ lang, label, signedInLabel }: { lang: Lang; label: string; signedInLabel: string }) {
  const pathname = usePathname() ?? "";
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const href = accountPath(lang, session ? "/account" : "/login");
  const active = isAccountRoute(pathname);
  const text = session ? `${signedInLabel} (${session.user.name})` : label;

  return (
    <Link
      className={`pill icon-only profile-link${active ? " is-active" : ""}${session ? " is-signed-in" : ""}`}
      href={href}
      aria-label={text}
      title={text}
      aria-current={active ? "page" : undefined}
    >
      <Icon name="person" size={18} />
      {session ? <span className="profile-dot" aria-hidden="true" /> : null}
    </Link>
  );
}
