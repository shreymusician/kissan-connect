import type { Scheme } from "@workspace/api-zod";
import { Bookmark, ChevronDown, ExternalLink, Landmark } from "lucide-react";
import { useId, useState } from "react";
import { useI18n } from "../lib/i18n";
import { SCHEME_PHOTOS } from "../lib/schemePhotos";

/**
 * Three shapes, so the page does not read as one card repeated:
 * "lead" is the large first one, "plain" has its headline in a coloured band under the picture,
 * and "poster" is a wide one with the headline written on the picture itself.
 */
export type Shape = "lead" | "plain" | "poster";

export function SchemeCard({ scheme: s, shape, saved, onSave, className = "" }: { scheme: Scheme; shape: Shape; saved: boolean; onSave: () => void; className?: string }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const more = useId();
  const photo = SCHEME_PHOTOS[s.id];
  const tone = photo?.tone ?? "bg-leaf-700 text-white";
  const lead = shape === "lead";
  const poster = shape === "poster";

  const headline = (
    <p className="min-w-0">
      <span className={`block font-display font-extrabold leading-none ${lead ? "text-6xl" : "text-4xl"}`}>{s.highlight.figure[lang]}</span>
      <span className="mt-1.5 block text-sm font-semibold leading-snug">{s.highlight.caption[lang]}</span>
    </p>
  );

  return (
    <article className={`overflow-hidden rounded-panel border border-stone-300/70 bg-white ${lead ? "md:grid md:grid-cols-[6fr_5fr]" : "flex flex-col"} ${className}`}>
      <div className={`relative ${lead ? "aspect-square sm:aspect-[16/10] md:aspect-auto md:min-h-[26rem]" : poster ? "aspect-[4/5] sm:aspect-[16/9] md:aspect-[21/9]" : "aspect-[16/10]"} ${photo ? "bg-stone-200" : tone}`}>
        {photo ? (
          <img src={photo.src} alt="" loading={lead ? "eager" : "lazy"} className={`absolute inset-0 size-full object-cover ${photo.focus}`} />
        ) : (
          <Landmark aria-hidden className="absolute inset-0 m-auto size-16 opacity-60" />
        )}
        {/* Darkened only where words sit on the picture. */}
        {(lead || poster) && <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />}
        <span className="absolute left-3 top-3 rounded-tag bg-white px-2.5 py-1 text-xs font-bold text-leaf-900">
          {s.level === "central" ? t("schemes.central") : (s.state ?? t("schemes.state"))}
        </span>
        <button type="button" onClick={onSave} aria-pressed={saved} className={`absolute right-3 top-3 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold shadow-float transition active:scale-95 ${saved ? "bg-sun text-leaf-900" : "bg-white/95 text-leaf-900"}`}>
          <Bookmark aria-hidden className={`size-4 ${saved ? "fill-current" : ""}`} />
          {t(saved ? "schemes.savedLabel" : "schemes.save")}
        </button>
        {lead && (
          <div className="absolute inset-x-0 bottom-0 p-4 text-white md:hidden">
            <h2 className="mb-3 text-xl font-bold">{s.name[lang]}</h2>
            {headline}
          </div>
        )}
        {poster && <div className="absolute inset-x-0 bottom-0 p-4 text-white md:p-6">{headline}</div>}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {lead && <div className={`hidden p-6 md:block ${tone}`}>{headline}</div>}
        {shape === "plain" && <div className={`px-4 py-3.5 ${tone}`}>{headline}</div>}
        {/* Paid in equal parts: one block for each. */}
        {s.highlight.split && (
          <ol className="grid auto-cols-fr grid-flow-col gap-px bg-leaf-900/20">
            {s.highlight.split.map((part, i) => (
              <li key={i} className="bg-sun py-2.5 text-center font-mono text-lg font-bold text-leaf-900">
                {part}
              </li>
            ))}
          </ol>
        )}

        <div className={`flex flex-1 flex-col gap-3 p-4 ${lead ? "md:p-6" : ""}`}>
          <div>
            <h2 className={`font-bold ${lead ? "hidden text-2xl md:block" : "text-xl"}`}>{s.name[lang]}</h2>
            <p className="text-[15px] text-stone-600">{s.description[lang]}</p>
          </div>

          <div className="border-y border-stone-200">
            <button type="button" aria-expanded={open} aria-controls={more} onClick={() => setOpen(!open)} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 text-left text-sm font-semibold text-leaf-700">
              {t(open ? "schemes.less" : "schemes.more")}
              <ChevronDown aria-hidden className={`size-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            <dl id={more} hidden={!open} className="space-y-3 pb-3 text-sm">
              {([["schemes.benefit", s.benefit], ["schemes.eligibility", s.eligibility], ["schemes.apply", s.howToApply]] as const).map(([label, value]) => (
                <div key={label}>
                  <dt className="font-semibold">{t(label)}</dt>
                  <dd className="text-stone-600">{value[lang]}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-auto space-y-2">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className={`btn w-full ${lead ? "" : "btn-soft"}`}>
              {t("schemes.official")} <ExternalLink aria-hidden className="size-4" />
            </a>
            {photo && (
              <a href={photo.page} target="_blank" rel="noopener noreferrer" className="block text-[11px] leading-snug text-stone-500 underline-offset-2 hover:underline">
                {t("schemes.photo")}: {photo.by} ({photo.licence})
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
