import type { Trend } from "@workspace/api-zod";
import { MoveRight, TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "../lib/i18n";

const TRENDS = { rising: [TrendingUp, "text-leaf-600"], falling: [TrendingDown, "text-red-600"], stable: [MoveRight, "text-stone-400"] } as const;

export function TrendLabel({ trend }: { trend: Trend }) {
  const { t } = useI18n();
  const [Icon, color] = TRENDS[trend];
  return (
    <span className="inline-flex items-center gap-1">
      <Icon aria-hidden className={`size-4 shrink-0 ${color}`} /> {t(`prices.${trend}`)}
    </span>
  );
}

export function PageTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-5 min-w-0">
      <h1 className="font-display text-balance text-[2rem] font-extrabold leading-tight text-stone-900 sm:text-4xl">{title}</h1>
      {note && <p className="mt-1 text-sm text-stone-500">{note}</p>}
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return <p className="py-8 text-center text-stone-500">{t("common.loading")}</p>;
}

export function Failed({ retry, message }: { retry: () => void; message?: string }) {
  const { t } = useI18n();
  return (
    <div className="card text-center">
      <p className="mb-3">{message ?? t("common.error")}</p>
      <button className="btn" onClick={retry}>
        {t("common.retry")}
      </button>
    </div>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T | ""; label: ReactNode }[];
  value: T | "";
  onChange: (v: T | "") => void;
}) {
  return (
    <div className="swipe gap-2">
      {options.map((o) => (
        <button key={o.value} aria-pressed={value === o.value} className={`chip ${value === o.value ? "chip-on" : ""}`} onClick={() => onChange(value === o.value ? "" : o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
