"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Icon } from "../icons";

/** Password input with a show / hide button. `fresh`: a new password is being chosen, not an existing one typed. */
export function PasswordField({ id, label, value, onChange, fresh = false, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; fresh?: boolean; hint?: string }) {
  const t = useTranslations("Auth");
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          required
          minLength={fresh ? 8 : undefined}
          autoComplete={fresh ? "new-password" : "current-password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="market-input pr-12"
        />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("hidePassword") : t("showPassword")} className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center text-foggy">
          <Icon name={show ? "eyeOff" : "eye"} size={18} />
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-foggy">
          {hint}
        </p>
      )}
    </div>
  );
}
