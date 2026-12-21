import Link from "next/link";
import type { Dict } from "@/content";
import { site, type Lang } from "@/config/site";
import { accountCopy } from "@/content/account";
import { Icon } from "@/components/Icon";
import { LogoMark } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { ProfileLink } from "./ProfileLink";

type Props = { nav: Dict["nav"]; badges?: Dict["badges"]; home: string; otherHref: string; otherLang: string };

export function Header({ nav, home, otherHref, otherLang }: Props) {
  const lang: Lang = otherLang === "en" ? "ka" : "en";
  return (
    <header className="site-header">
      <a className="skip" href="#main">
        {nav.skip}
      </a>
      <div className="wrap header-inner">
        <Link className="logo" href={home} aria-label={site.name}>
          <LogoMark />
          <span>{site.name}</span>
        </Link>

        <div className="header-actions">
          <a className="pill lang-switch" href={otherHref} hrefLang={otherLang} lang={otherLang} aria-label={nav.otherLangLabel}>
            <Icon name="globe" size={18} />
            <span>{nav.otherLang}</span>
          </a>
          <ProfileLink
            lang={lang}
            signedInLabel={nav.accountSignedIn}
            registerLabel={nav.register}
            loginLabel={nav.login}
          />
        </div>

        <MobileMenu
          lang={lang}
          home={home}
          otherHref={otherHref}
          otherLang={otherLang}
          otherLangLabel={nav.otherLangLabel}
          otherLangText={nav.otherLang}
          homeLabel={accountCopy[lang].home}
          signedInLabel={nav.accountSignedIn}
          registerLabel={nav.register}
          loginLabel={nav.login}
          closeLabel={nav.close}
        />
      </div>
    </header>
  );
}
