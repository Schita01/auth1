"use client";

import { createPortal } from "react-dom";
import { useEffect, useId, useRef } from "react";
import type { Lang } from "@/config/site";
import { accountCopy } from "@/content/account";

type Props = {
  lang: Lang;
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function AccountConfirm({ lang, open, title, body, confirmLabel, destructive, onCancel, onConfirm }: Props) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const copy = accountCopy[lang];

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="account-overlay" onClick={onCancel}>
      <div
        className="account-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        <p>{body}</p>
        <div className="account-confirm-actions">
          <button ref={cancelRef} className="button button-secondary" type="button" onClick={onCancel}>
            {copy.cancel}
          </button>
          <button className={`button${destructive ? " is-danger" : ""}`} type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}