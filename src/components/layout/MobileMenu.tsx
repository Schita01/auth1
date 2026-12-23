"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Lang } from "@/config/site";
import { site } from "@/config/site";
import { accountPath } from "@/content/account";
import { accountApi } from "@/lib/account/api";
import { Icon } from "@/components/Icon";
import { LogoMark } from "./Logo";

type Props = {
  lang: Lang;
  home: string;
  otherHref: string;
  otherLang: string;
  otherLangLabel: string;
  otherLangText: string;
  homeLabel: string;
  signedInLabel: string;
  registerLabel: string;
  loginLabel: string;
  closeLabel: string;
};

export function MobileMenu({
  lang,
  home,
  otherHref,
  otherLang,
  otherLangLabel,
  otherLangText,
  homeLabel,
  signedInLabel,
  registerLabel,
  loginLabel,
  closeLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        className="pill icon-only menu-button"
        aria-label={lang === "ka" ? "მენიუ" : "Menu"}
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
        onClick={() => setOpen(true)}
      >
        <Icon name="menu" size={20} />
      </button>

      {mounted
        ? createPortal(
            <div
              className={`mobile-drawer-backdrop${open ? " is-open" : ""}`}
              aria-hidden={!open}
              onClick={close}
            >
              <aside
                id="mobile-nav-drawer"
                className={`mobile-drawer${open ? " is-open" : ""}`}
                role="dialog"
                aria-modal="true"
                aria-label={lang === "ka" ? "ნავიგაცია" : "Navigation"}
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mobile-drawer-head">
                  <Link className="logo" href={home} onClick={close}>
                    <LogoMark size={34} />
                    <span>{site.name}</span>
                  </Link>
                  <button
                    type="button"
                    className="pill icon-only"
                    aria-label={closeLabel}
                    onClick={close}
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>

                <nav className="mobile-drawer-body">
                  <Link className="mobile-drawer-link" href={home} onClick={close}>
                    <Icon name="home" size={18} />
                    <span>{homeLabel}</span>
                  </Link>

                  <a
                    className="mobile-drawer-link"
                    href={otherHref}
                    hrefLang={otherLang}
                    lang={otherLang}
                    aria-label={otherLangLabel}
                    onClick={close}
                  >
                    <Icon name="globe" size={18} />
                    <span>{otherLangText}</span>
                  </a>

                  <div className="mobile-drawer-divider" />

                  {session ? (
                    <Link
                      className="mobile-drawer-profile"
                      href={accountPath(lang, "/account")}
                      onClick={close}
                    >
                      <span className="mobile-drawer-avatar" aria-hidden="true">
                        <Icon name="person" size={18} />
                      </span>
                      <span className="mobile-drawer-profile-meta">
                        <strong>{signedInLabel}</strong>
                        <span>{session.user.name}</span>
                      </span>
                    </Link>
                  ) : (
                    // DRAFT (legacy mode): hide Register / Sign in in the mobile navbar.
                    // Uncomment the block below to restore the auth buttons.
                    null
                    /*
                    <div className="mobile-drawer-auth">
                      <Link
                        className="button mobile-drawer-btn"
                        href={accountPath(lang, "/register")}
                        onClick={close}
                      >
                        {registerLabel}
                      </Link>
                      <Link
                        className="button button-secondary mobile-drawer-btn"
                        href={accountPath(lang, "/login")}
                        onClick={close}
                      >
                        {loginLabel}
                      </Link>
                    </div>
                    */
                  )}
                </nav>
              </aside>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
