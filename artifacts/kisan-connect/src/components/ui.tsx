import { useI18n } from "../lib/i18n";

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
  options: { value: T | ""; label: string }[];
  value: T | "";
  onChange: (v: T | "") => void;
}) {
  return (
    <div className="swipe gap-2">
      {options.map((o) => (
        <button key={o.value} aria-pressed={value === o.value} className={`chip ${value === o.value ? "chip-on" : ""}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
