"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Lang } from "@/config/site";
import { accountCopy } from "@/content/account";
import { accountApi } from "@/lib/account/api";
import type { AppConfig } from "@/lib/account/types";
import { Icon } from "@/components/Icon";

const DISMISSED_KEY = "khidi_web_dismissed_popups";

function readDismissed(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveDismissed(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage errors
  }
}

export function WebConfigNotices({ lang }: { lang: Lang }) {
  const copy = accountCopy[lang];
  const session = useSyncExternalStore(accountApi.subscribeSession, accountApi.session, () => null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(() => readDismissed());

  useEffect(() => {
    let active = true;
    void accountApi.getAppConfig(lang).then((next) => {
      if (active) setConfig(next);
    });
    return () => {
      active = false;
    };
  }, [lang]);

  if (!config) return null;

  const accountType = session?.user.accountType ?? null;
  const maintenance = config.maintenance?.enabled ? config.maintenance : null;
  const restrictions = (config.restrictions ?? []).filter((item) => {
    if (item.dismissible && dismissed.has(item.id)) return false;
    if (item.targetAccountTypes.length > 0 && (!accountType || !item.targetAccountTypes.includes(accountType))) {
      return false;
    }
    return true;
  });
  const alerts = (config.alerts ?? []).filter((item) => !(item.dismissible && dismissed.has(item.id)));

  if (!maintenance && restrictions.length === 0 && alerts.length === 0) return null;

  function dismiss(id: string) {
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(id);
      saveDismissed(next);
      return next;
    });
  }

  return (
    <div className="account-stack" style={{ marginBottom: "1rem" }}>
      {maintenance ? (
        <div className={`account-alert ${maintenance.blocking ? "is-error" : "is-info"}`} role="alert">
          <Icon name="alert" size={18} className="account-alert-icon" />
          <div className="account-alert-copy">
            {maintenance.title?.[lang] ? <strong>{maintenance.title[lang]}</strong> : null}
            {maintenance.body?.[lang] ? <p>{maintenance.body[lang]}</p> : null}
          </div>
        </div>
      ) : null}

      {restrictions.map((item) => (
        <div key={item.id} className="account-alert is-error" role="alert">
          <Icon name="alert" size={18} className="account-alert-icon" />
          <div className="account-alert-copy">
            <strong>{item.title[lang] || item.title.en || item.title.ka}</strong>
            <p>{item.body[lang] || item.body.en || item.body.ka}</p>
            <div className="account-actions-row" style={{ marginTop: "0.5rem" }}>
              {item.cta?.url ? (
                <a className="account-text-link is-strong" href={item.cta.url} target="_blank" rel="noreferrer">
                  {item.cta.label[lang] || item.cta.label.en || item.cta.label.ka}
                </a>
              ) : null}
              {item.dismissible ? (
                <button type="button" className="account-chip-btn" onClick={() => dismiss(item.id)}>
                  {copy.dismiss}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ))}

      {alerts.map((item) => (
        <div
          key={item.id}
          className={`account-alert ${item.severity === "critical" ? "is-error" : "is-info"}`}
          role="status"
          aria-live="polite"
        >
          <Icon name={item.severity === "critical" ? "alert" : "lock"} size={18} className="account-alert-icon" />
          <div className="account-alert-copy">
            <strong>{item.title[lang] || item.title.en || item.title.ka}</strong>
            <p>{item.body[lang] || item.body.en || item.body.ka}</p>
            <div className="account-actions-row" style={{ marginTop: "0.5rem" }}>
              {item.cta?.url ? (
                <a className="account-text-link is-strong" href={item.cta.url} target="_blank" rel="noreferrer">
                  {item.cta.label[lang] || item.cta.label.en || item.cta.label.ka}
                </a>
              ) : null}
              {item.dismissible ? (
                <button type="button" className="account-chip-btn" onClick={() => dismiss(item.id)}>
                  {copy.dismiss}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
