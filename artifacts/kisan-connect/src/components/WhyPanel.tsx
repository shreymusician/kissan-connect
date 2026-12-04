import type { Language, Trend } from "@workspace/api-zod";
import { Smartphone } from "lucide-react";
import { LANGUAGE_LABELS, useI18n } from "../lib/i18n";
import { localName } from "../lib/names";
import { TrendLabel } from "./ui";

const GREETINGS: [Language, string][] = [
  ["kn", "ನಮಸ್ಕಾರ"],
  ["hi", "नमस्ते"],
  ["en", "Namaste"],
];

/** Made-up figures, shown under an "Example" tag. */
const ROWS: [crop: string, price: string, trend: Trend][] = [
  ["Tomato", "₹1,800", "rising"],
  ["Onion", "₹2,200", "falling"],
  ["Potato", "₹1,250", "stable"],
];

/** Curved plough lines running into the distance. */
export function Furrows() {
  return (
    <svg aria-hidden viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 w-full text-leaf-500 opacity-25">
      {Array.from({ length: 17 }, (_, i) => {
        const end = (i - 8) * 150 + 400;
        return <path key={i} d={`M400 40 Q${400 + (end - 400) * 0.25} 150 ${end} 300`} fill="none" stroke="currentColor" strokeWidth="2" />;
      })}
      <path d="M0 40 Q200 22 400 40 T800 40" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** Why to use the app, with each reason shown rather than just described. */
export function WhyPanel() {
  const { t, lang, setLang } = useI18n();
  const heading = "font-display text-xl font-bold leading-tight sm:text-2xl";
  const tag = "shrink-0 rounded-tag border border-current px-2 py-0.5 text-[11px] font-semibold opacity-70";

  return (
    <div className="grid items-center gap-x-12 gap-y-7 md:grid-cols-2 side:grid-cols-2">
      <div className="space-y-6">
        <h2 className="font-display max-w-xl text-balance text-4xl font-extrabold leading-[1.1] sm:text-5xl lg:text-6xl">{t("landing.benefitsTitle")}</h2>

        {/* Language: the greetings are the switch. */}
        <section className="rounded-panel bg-sun p-5 text-field sm:p-6">
          <h3 className={heading}>{t("landing.b1Title")}</h3>
          <p className="mt-1 text-sm sm:text-base">{t("landing.b1Text")}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {GREETINGS.map(([code, word]) => (
              <button key={code} lang={code} onClick={() => setLang(code)} aria-pressed={lang === code} className={`min-w-0 cursor-pointer rounded-control px-1 py-3 text-center transition active:scale-95 ${lang === code ? "bg-field text-white" : "bg-white/45 hover:bg-white/70"}`}>
                <span className="font-display block truncate text-[clamp(0.9rem,4.6vw,1.25rem)] font-extrabold leading-relaxed sm:text-2xl">{word}</span>
                <span className="block text-xs opacity-75">{LANGUAGE_LABELS[code]}</span>
              </button>
            ))}
          </div>
        </section>

        <p className="hidden items-start gap-3 border-t border-white/15 pt-5 md:flex side:flex short:hidden">
          <Smartphone aria-hidden className="mt-0.5 size-6 shrink-0 text-sun" />
          <span><strong className="block">{t("landing.b4Title")}</strong><span className="text-white/75">{t("landing.b4Text")}</span></span>
        </p>
      </div>

      <div className="space-y-7">
        {/* Crops: a slice of the dashboard. */}
        <section>
          <h3 className={heading}>{t("landing.b2Title")}</h3>
          <p className="mt-1 text-sm text-white/75 sm:text-base">{t("landing.b2Text")}</p>
          <div className="mt-3 rounded-panel bg-white p-4 text-stone-900">
            <div className="flex items-center justify-between gap-3 text-leaf-700">
              <strong className="text-sm">{t("dash.myCrops")}</strong>
              <span className={tag}>{t("why.example")}</span>
            </div>
            <ul className="mt-1 divide-y divide-black/[0.07]">
              {ROWS.map(([crop, price, trend]) => (
                <li key={crop} className="grid grid-cols-[1fr_auto_6.5rem] items-center gap-3 py-2.5">
                  <span className="truncate font-semibold">{localName(crop, lang)}</span>
                  <span className="font-display text-xl font-extrabold tabular-nums">{price}</span>
                  <span className="justify-self-end text-xs text-stone-600"><TrendLabel trend={trend} /></span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Community: a question and its reply. */}
        <section>
          <div className="flex items-center justify-between gap-3">
            <h3 className={heading}>{t("landing.b3Title")}</h3>
            <span className={tag}>{t("why.example")}</span>
          </div>
          <p className="mt-1 text-sm text-white/75 sm:text-base">{t("landing.b3Text")}</p>
          <div className="mt-3 space-y-2 text-sm">
            <p className="w-fit max-w-[85%] rounded-control rounded-bl-none bg-white px-4 py-2.5 text-stone-900">{t("why.question")}</p>
            <p className="ml-auto w-fit max-w-[85%] rounded-control rounded-br-none bg-leaf-600 px-4 py-2.5">{t("why.answer")}</p>
          </div>
        </section>

        <p className="flex items-start gap-3 border-t border-white/15 pt-5 md:hidden side:hidden">
          <Smartphone aria-hidden className="mt-0.5 size-6 shrink-0 text-sun" />
          <span><strong className="block">{t("landing.b4Title")}</strong><span className="text-sm text-white/75">{t("landing.b4Text")}</span></span>
        </p>
      </div>
    </div>
  );
}
