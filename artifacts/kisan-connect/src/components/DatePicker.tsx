import * as Dialog from "@radix-ui/react-dialog";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useI18n } from "../lib/i18n";
import { Select } from "./Select";

/** Dates are written YYYY-MM-DD and worked out in UTC, so no time zone can move them by a day. */
const day = (year: number, month: number, date: number) => new Date(Date.UTC(year, month, date));
const iso = (date: Date) => date.toISOString().slice(0, 10);

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/**
 * The app's own calendar, used instead of the browser's date box. Month and year have their own
 * lists, because a date of birth can be decades back. It is a sheet on phones and a box elsewhere.
 */
export function DatePicker({
  label,
  placeholder,
  value,
  onChange,
  years,
  allowed,
  startYear,
  className = "",
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** First and last year offered */
  years: [number, number];
  allowed: (date: string) => boolean;
  /** Year the calendar opens at while nothing is chosen */
  startYear: number;
  className?: string;
}) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ year: startYear, month: 0 });
  const grid = useRef<HTMLDivElement>(null);
  const moveTo = useRef("");

  const chosen = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  const say = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${lang}-IN`, { ...options, timeZone: "UTC" }).format(date);
  const current = chosen ? say(chosen, { day: "numeric", month: "long", year: "numeric" }) : "";

  const show = (next: boolean) => {
    if (next) setView(chosen ? { year: chosen.getUTCFullYear(), month: chosen.getUTCMonth() } : { year: startYear, month: 0 });
    setOpen(next);
  };

  const { year, month } = view;
  const length = day(year, month + 1, 0).getUTCDate();
  const dates = Array.from({ length }, (_, i) => iso(day(year, month, i + 1)));
  const blanks = day(year, month, 1).getUTCDay();
  // One day of the month is reachable with Tab; the arrow keys move from there.
  const entry = dates.includes(value) ? value : dates.find(allowed);

  const turn = (by: number) => {
    const first = day(year, month + by, 1);
    setView({ year: first.getUTCFullYear(), month: first.getUTCMonth() });
  };
  // A month can be turned to only if it holds a day that may be chosen.
  const holds = (by: number) => allowed(iso(day(year, month + by, 1))) || allowed(iso(day(year, month + by + 1, 0)));

  const keys = (e: KeyboardEvent, date: number) => {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    const next = day(year, month, date + by);
    if (!allowed(iso(next))) return;
    moveTo.current = iso(next);
    setView({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };
  useEffect(() => {
    if (!moveTo.current) return;
    grid.current?.querySelector<HTMLElement>(`[data-date="${moveTo.current}"]`)?.focus();
    moveTo.current = "";
  });

  const step = "grid size-11 cursor-pointer place-items-center rounded-control bg-leaf-600/10 text-leaf-700 disabled:cursor-default disabled:opacity-35";

  return (
    <Dialog.Root open={open} onOpenChange={show}>
      <Dialog.Trigger type="button" aria-label={`${label}: ${current || placeholder}`} className={`field flex cursor-pointer items-center justify-between gap-2 text-left font-normal data-[state=open]:border-leaf-500 ${className}`}>
        <span className={`min-w-0 truncate ${current ? "" : "text-stone-400"}`}>{current || placeholder}</span>
        <CalendarDays aria-hidden className="size-5 shrink-0 text-leaf-700" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay data-no-swipe className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          data-no-swipe
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (grid.current?.querySelector<HTMLElement>('[tabindex="0"]') ?? (e.currentTarget as HTMLElement)).focus();
          }}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[100dvh] overflow-y-auto rounded-t-sheet bg-white p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-float outline-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[23rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-sheet sm:pb-4"
        >
          <div className="mx-auto max-w-md">
            <div className="mb-3 flex items-center justify-between gap-3">
              <Dialog.Title className="font-display text-xl font-bold">{label}</Dialog.Title>
              <Dialog.Close aria-label={t("common.close")} className="grid size-11 cursor-pointer place-items-center rounded-full bg-black/5">
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </div>
            <div className="grid grid-cols-[3fr_2fr] gap-2">
              <Select
                label={t("date.month")}
                value={String(month)}
                onChange={(m) => setView({ year, month: Number(m) })}
                options={Array.from({ length: 12 }, (_, m) => ({ value: String(m), label: say(day(2000, m, 1), { month: "long" }) }))}
              />
              <Select
                label={t("date.year")}
                value={String(year)}
                onChange={(y) => setView({ year: Number(y), month })}
                options={Array.from({ length: years[1] - years[0] + 1 }, (_, i) => String(years[1] - i)).map((y) => ({ value: y, label: y }))}
              />
            </div>
            <div aria-hidden className="mt-3 grid grid-cols-7 text-center text-xs font-semibold text-stone-500">
              {/* 2 January 2000 was a Sunday. */}
              {Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1">{say(day(2000, 0, 2 + i), { weekday: "narrow" })}</span>)}
            </div>
            {/* Room for six weeks always, so the sheet does not jump from month to month. */}
            <div ref={grid} className="grid min-h-[17.5rem] grid-cols-7 content-start gap-y-1">
              {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
              {dates.map((date, i) => (
                <button
                  key={date}
                  type="button"
                  data-date={date}
                  tabIndex={date === entry ? 0 : -1}
                  disabled={!allowed(date)}
                  aria-pressed={date === value}
                  aria-label={say(day(year, month, i + 1), { day: "numeric", month: "long", year: "numeric" })}
                  onKeyDown={(e) => keys(e, i + 1)}
                  onClick={() => {
                    onChange(date);
                    setOpen(false);
                  }}
                  className={`mx-auto grid size-11 max-w-full cursor-pointer place-items-center rounded-control text-[15px] tabular-nums disabled:cursor-default disabled:text-stone-300 ${date === value ? "bg-leaf-700 font-bold text-white" : "enabled:hover:bg-leaf-100"}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-between">
              <button type="button" aria-label={t("date.previous")} disabled={!holds(-1)} onClick={() => turn(-1)} className={step}>
                <ChevronLeft aria-hidden className="size-5" />
              </button>
              <button type="button" aria-label={t("date.next")} disabled={!holds(1)} onClick={() => turn(1)} className={step}>
                <ChevronRight aria-hidden className="size-5" />
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
