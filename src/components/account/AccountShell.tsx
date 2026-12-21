import Link from "next/link";
import type { ReactNode } from "react";
import type { Lang } from "@/config/site";
import { routes } from "@/config/site";
import { accountCopy, accountPath } from "@/content/account";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Icon } from "@/components/Icon";
import { getDict } from "@/content";
import { WebConfigNotices } from "./WebConfigNotices";

type ShellProps = {
  lang: Lang;
  path: string;
  title: string;
  lead?: string;
  icon?: string;
  wide?: boolean;
  authTabs?: "login" | "register";
  showAccountShortcut?: boolean;
  children: ReactNode;
};

export function AccountShell({
  lang,
  path,
  title,
  lead,
  icon = "person",
  wide = false,
  authTabs,
  showAccountShortcut = true,
  children,
}: ShellProps) {
  const t = getDict(lang);
  const copy = accountCopy[lang];
  const other: Lang = lang === "ka" ? "en" : "ka";

  return (
    <>
      <Header nav={t.nav} badges={t.badges} home={routes[lang].home} otherHref={accountPath(other, path)} otherLang={other} />
      <main id="main" className="account-stage">
        <div className={`account-wrap${wide ? " is-wide" : ""}`}>
          <nav className="account-topbar" aria-label="Account navigation">
            <Link className="account-back" href={routes[lang].home}>
              <Icon name="arrowLeft" size={16} />
              <span>{copy.home}</span>
            </Link>

            {authTabs ? (
              <div className="account-tabs" role="tablist">
                <Link
                  className={`account-tab${authTabs === "login" ? " is-active" : ""}`}
                  href={accountPath(lang, "/login")}
                  aria-current={authTabs === "login" ? "page" : undefined}
                >
                  {copy.login}
                </Link>
                <Link
                  className={`account-tab${authTabs === "register" ? " is-active" : ""}`}
                  href={accountPath(lang, "/register")}
                  aria-current={authTabs === "register" ? "page" : undefined}
                >
                  {copy.register}
                </Link>
              </div>
            ) : showAccountShortcut ? (
              <Link className="account-back" href={accountPath(lang, "/account")}>
                <Icon name="person" size={16} />
                <span>{copy.accountTitle}</span>
              </Link>
            ) : (
              <span className="account-topbar-spacer" aria-hidden="true" />
            )}
          </nav>

          <WebConfigNotices lang={lang} />

          <section className="account-card">
            <header className="account-card-head">
              <div className="account-badge" aria-hidden="true">
                <Icon name={icon} size={22} />
              </div>
              <div className="account-head-copy">
                <h1>{title}</h1>
                {lead ? <p className="account-lead">{lead}</p> : null}
              </div>
            </header>
            <div className="account-card-body">{children}</div>
          </section>
        </div>
      </main>
      <Footer lang={lang} />
    </>
  );
}
