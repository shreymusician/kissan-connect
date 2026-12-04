import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../lib/i18n";

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** true for a password being chosen, which also shows the length rule */
  fresh: boolean;
  label?: string;
  hint?: boolean;
}

export function PasswordField({ value, onChange, fresh, label, hint = fresh }: Props) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="relative">
        <label className="block text-sm font-semibold">
          {label ?? t("auth.password")}
          <input className="field mt-1.5 pr-12 font-normal" value={value} onChange={(e) => onChange(e.target.value)} type={show ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} maxLength={72} />
        </label>
        <button type="button" onClick={() => setShow(!show)} aria-label={t("auth.show")} aria-pressed={show} className="absolute bottom-0.5 right-1 grid size-11 cursor-pointer place-items-center text-stone-500">
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-stone-500">{t("auth.passwordHint")}</p>}
    </div>
  );
}
