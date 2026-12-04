import { useMe } from "@workspace/api-client-react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, CloudRain, IndianRupee, Landmark, MapPin, Mic, Phone, Wheat, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { LanguageMenu, Logo } from "../components/LanguageMenu";
import { Furrows, WhyPanel } from "../components/WhyPanel";
import { useI18n, type Key } from "../lib/i18n";
import { FarmStage } from "../three/FarmStage";

type Item = { icon: LucideIcon; title: Key; text: Key };

const STORY: Item[] = [
  { icon: IndianRupee, title: "landing.step1Title", text: "landing.step1Text" },
  { icon: CloudRain, title: "landing.step2Title", text: "landing.step2Text" },
  { icon: Mic, title: "landing.step3Title", text: "landing.step3Text" },
  { icon: Landmark, title: "landing.step4Title", text: "landing.step4Text" },
];

const USAGE: [Key, Key][] = [
  ["landing.u1Title", "landing.u1Text"],
  ["landing.u2Title", "landing.u2Text"],
  ["landing.u3Title", "landing.u3Text"],
];

// Slides, left to right: welcome, four story slides, benefits, how to start, sign up.
const WHY = STORY.length + 1;
const START = WHY + 1;
const COUNT = START + 2;

const SECTIONS: { label: Key; first: number; last: number }[] = [
  { label: "landing.navHome", first: 0, last: 0 },
  { label: "landing.navTour", first: 1, last: STORY.length },
  { label: "landing.navWhy", first: WHY, last: WHY },
  { label: "landing.navStart", first: START, last: COUNT - 1 },
];

/** A page that moves left and right: by finger, mouse wheel, arrow keys or buttons. */
function useSlides() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const current = useRef(0);
  const reduced = useReducedMotion();

  const go = useCallback(
    (to: number) => {
      const el = track.current;
      if (!el) return;
      const next = Math.max(0, Math.min(COUNT - 1, to));
      current.current = next;
      el.scrollTo({ left: next * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
    },
    [reduced],
  );

  useEffect(() => {
    const el = track.current!;
    let quiet = 0;
    const onScroll = () => {
      const now = Math.round(el.scrollLeft / el.clientWidth);
      setIndex(now);
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => (current.current = now), 120);
    };
    let lockedUntil = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      // A slide that is taller than the screen scrolls up and down first.
      const inner = (e.target as HTMLElement).closest<HTMLElement>("[data-scroll]");
      if (inner && (e.deltaY > 0 ? inner.scrollTop + inner.clientHeight < inner.scrollHeight - 2 : inner.scrollTop > 0)) return;
      e.preventDefault();
      if (Date.now() < lockedUntil || Math.abs(e.deltaY) < 8) return;
      lockedUntil = Date.now() + 750;
      go(current.current + Math.sign(e.deltaY));
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [role=menu]")) return;
      const move = e.key === "ArrowRight" || e.key === "PageDown" ? 1 : e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 0;
      if (!move) return;
      e.preventDefault();
      go(current.current + move);
    };
    const onResize = () => el.scrollTo({ left: current.current * el.clientWidth });
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(quiet);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [go]);

  return { track, index, go };
}

/** One clear button. Logging in is an ordinary link beneath it. */
function Actions({ onDark }: { onDark?: boolean }) {
  const { t } = useI18n();
  const me = useMe();
  const main = "btn btn-sun min-h-13 w-full justify-between px-5 text-base sm:w-80 short:min-h-11 short:text-sm";
  if (me.data)
    return (
      <Link href="/app" className={main}>
        {t("landing.dashboard")} <ArrowRight aria-hidden className="size-5" />
      </Link>
    );
  return (
    <div>
      <Link href="/signup" className={main}>
        {t("landing.signup")} <ArrowRight aria-hidden className="size-5" />
      </Link>
      <p className={`mt-3 text-sm short:mt-1.5 ${onDark ? "text-white/90" : "text-stone-600 side:text-white/85"}`}>
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className={`inline-block py-1 font-bold underline underline-offset-4 ${onDark ? "text-white" : "text-leaf-700 side:text-white"}`}>
          {t("landing.login")}
        </Link>
      </p>
    </div>
  );
}

/** A slide whose lower sheet (or left column, side by side) holds words about the 3D view. */
function StorySlide({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <section className="flex h-full w-full shrink-0 snap-center snap-always flex-col justify-end side:justify-center">
      <div
        data-scroll
        className="no-bar h-[50%] overflow-y-auto tight:h-[54%] rounded-t-sheet bg-white px-6 pb-24 pt-5 sm:px-12 side:h-auto side:max-h-full side:w-[46%] side:overflow-y-auto side:rounded-none side:bg-transparent side:px-[5vw] side:pb-20 side:pt-24 short:w-[52%] short:px-7 short:pb-4 short:pt-[4.6rem]"
      >
        <div className={`mx-auto max-w-xl transition duration-500 side:mx-0 ${active ? "" : "opacity-0 side:translate-x-8"}`}>{children}</div>
      </div>
    </section>
  );
}

/** A slide that fills the screen on its own. */
function FullSlide({ className, children, footer }: { className: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className={`relative h-full w-full shrink-0 snap-center snap-always overflow-hidden ${className}`}>
      {/* Words fade away as they scroll towards the bars, so none show around their edges. */}
      <div data-scroll className="no-bar relative z-10 flex h-full flex-col overflow-y-auto px-5 pb-28 pt-24 [mask-image:linear-gradient(to_bottom,transparent_0.5rem,black_4.5rem,black_calc(100%-4rem),transparent_calc(100%-0.5rem))] sm:px-12 side:pb-20 side:pt-20 short:pb-16 short:pt-[4.6rem]">
        <div className="relative z-10 m-auto w-full max-w-6xl">{children}</div>
      </div>
      {footer}
    </section>
  );
}

/** A strip of standing wheat, drawn once, for the closing scene. */
function WheatLine() {
  return (
    <svg aria-hidden viewBox="0 0 1200 130" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full text-field">
      {Array.from({ length: 150 }, (_, i) => {
        const x = i * 8.1 + ((i * 37) % 7);
        const h = 40 + ((i * 53) % 55);
        const lean = ((i * 29) % 19) - 9;
        return (
          <g key={i} stroke="currentColor" fill="currentColor">
            <path d={`M${x} 130 Q${x} ${130 - h * 0.6} ${x + lean} ${130 - h}`} fill="none" strokeWidth="2.2" />
            <ellipse cx={x + lean} cy={130 - h - 7} rx="3.4" ry="11" transform={`rotate(${lean * 1.6} ${x + lean} ${130 - h - 7})`} stroke="none" />
          </g>
        );
      })}
      <rect y="108" width="1200" height="22" fill="currentColor" />
    </svg>
  );
}

export function Landing() {
  const { t } = useI18n();
  const me = useMe();
  const { track, index, go } = useSlides();
  const arrow = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-control border border-black/10 bg-white transition active:scale-90 disabled:cursor-default disabled:opacity-35";

  const tabs = (className: string) => (
    <nav className={`items-center gap-0.5 rounded-control bg-black/[0.05] p-1 ${className}`}>
      {SECTIONS.map(({ label, first, last }) => {
        const on = index >= first && index <= last;
        return (
          <button key={label} onClick={() => go(first)} aria-current={on ? "true" : undefined} className={`relative h-9 flex-1 cursor-pointer whitespace-nowrap rounded-tag px-3 text-[13px] font-semibold ${on ? "text-leaf-900" : "text-stone-600"}`}>
            {on && <motion.span layoutId={`slide-pill-${className}`} transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-tag border border-black/10 bg-white" />}
            <span className="relative">{t(label)}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="fixed inset-0 overflow-hidden bg-field">
      <div className="absolute inset-x-0 top-0 h-[53%] tight:h-[49%] side:h-full">
        <FarmStage step={Math.min(index, STORY.length)} paused={index > WHY} />
        {/* Shade behind the words when they sit beside the farmer. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-field/90 via-field/55 via-35% to-transparent to-60% side:block" />
        <div aria-hidden className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(20,25,10,0.32)]" />
      </div>

      {/* "isolate" keeps the layers inside the slides from climbing over the top bar and the page buttons. */}
      <div ref={track} className="no-bar absolute inset-0 isolate flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain">
        <StorySlide active={index === 0}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.25 }}>
            <h1 className="font-display text-balance text-[1.65rem] font-extrabold leading-[1.2] text-field sm:text-5xl side:text-[clamp(1.75rem,4.2vw,4.25rem)] side:text-white tight:text-[1.35rem] short:text-[1.45rem]">{t("landing.heroTitle")}</h1>
            <p className="mb-4 mt-2 max-w-md text-[15px] leading-relaxed text-stone-600 sm:text-lg side:text-white/85 short:mb-3 short:mt-1.5 tight:mb-3 tight:text-[13px] tight:leading-snug short:text-[13px] short:leading-snug">{t("landing.heroText")}</p>
            <Actions />
            <p className="mt-10 hidden max-w-md border-t border-white/25 pt-4 text-sm text-white/65 lg:block">{t("landing.scroll")}</p>
          </motion.div>
        </StorySlide>

        {STORY.map(({ icon: Icon, title, text }, i) => (
          <StorySlide key={title} active={index === i + 1}>
            <Icon aria-hidden className="mb-4 size-10 text-leaf-600 side:text-sun short:hidden" strokeWidth={1.5} />
            <h2 className="font-display text-balance text-[1.55rem] font-extrabold leading-tight text-field sm:text-4xl side:text-[clamp(1.6rem,3.4vw,3.25rem)] side:text-white short:text-[1.45rem]">{t(title)}</h2>
            <p className="mt-3 max-w-md leading-relaxed text-stone-600 sm:text-lg side:text-white/85 short:text-sm short:leading-normal">{t(text)}</p>
          </StorySlide>
        ))}

        <FullSlide className="bg-field text-white" footer={<Furrows />}>
          <WhyPanel />
        </FullSlide>

        <FullSlide className="bg-leaf-50">
          <div className="grid gap-8 md:grid-cols-[2fr_3fr] md:gap-14 side:grid-cols-[2fr_3fr]">
            <h2 className="font-display text-balance text-4xl font-extrabold leading-[1.1] text-field sm:text-6xl side:text-5xl">{t("landing.useTitle")}</h2>
            <ol className="border-t-2 border-field">
              {USAGE.map(([title, text], i) => (
                <li key={title} className="grid grid-cols-[3.5rem_1fr] gap-3 border-b border-field/25 py-5 sm:grid-cols-[6rem_1fr] short:py-3">
                  <span aria-hidden className="font-display text-6xl font-extrabold leading-[0.9] text-leaf-600 sm:text-7xl short:text-4xl">{i + 1}</span>
                  <div>
                    <h3 className="font-display text-xl font-bold leading-tight text-field sm:text-2xl">{t(title)}</h3>
                    <p className="mt-1 max-w-md leading-relaxed text-stone-700 short:text-sm short:leading-normal">{t(text)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </FullSlide>

        <FullSlide
          className="bg-gradient-to-b from-[#2b3768] via-[#a85a6a] to-[#ffa95c] text-white"
          footer={<WheatLine />}
        >
          <span aria-hidden className="absolute -right-16 top-full -z-10 size-48 -translate-y-1/3 rounded-full bg-[#ffd98a]/80 blur-[2px] md:right-24" />
          <div className="grid items-end gap-8 pb-16 md:grid-cols-[3fr_2fr] side:grid-cols-[3fr_2fr] side:pb-6">
            <div>
              <h2 className="font-display max-w-2xl text-balance text-[2.6rem] font-extrabold leading-[1.05] sm:text-7xl side:text-6xl short:text-3xl">{t("landing.ctaTitle")}</h2>
              <div className="mt-7 short:mt-3">
                <Actions onDark />
              </div>
            </div>
            <div className="short:hidden">
              <h3 className="border-b-2 border-white pb-2 font-bold">{t("landing.ready")}</h3>
              <ul>
                {([[Phone, "auth.phone"], [MapPin, "details.pincode"], [Wheat, "landing.readyCrops"]] as const).map(([Icon, key]) => (
                  <li key={key} className="flex items-center gap-3 border-b border-white/35 py-2.5">
                    <Icon aria-hidden className="size-5 shrink-0 text-sun" /> {t(key)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </FullSlide>
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)]">
        <div className="glass pointer-events-auto mx-auto flex h-14 max-w-7xl items-center gap-2 rounded-control pl-3 pr-1.5">
          <Link href="/" onClick={() => go(0)} className="mr-auto">
            <Logo />
          </Link>
          {tabs("mx-auto hidden md:flex")}
          <span className="md:ml-0">
            <LanguageMenu />
          </span>
          <Link href={me.data ? "/app" : "/login"} className="btn hidden sm:inline-flex">
            {t(me.data ? "landing.dashboard" : "landing.login")}
          </Link>
        </div>
      </header>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-3 pb-[calc(env(safe-area-inset-bottom)+0.7rem)] side:justify-end side:px-6 side:pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="glass pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-sheet p-1.5 side:w-auto">
          <button className={arrow} onClick={() => go(index - 1)} disabled={index === 0} aria-label={t("landing.prev")}>
            <ChevronLeft className="size-5" />
          </button>
          <div className="flex flex-1 items-center justify-center gap-1.5">
            {Array.from({ length: COUNT }, (_, i) => (
              <button key={i} onClick={() => go(i)} aria-label={`${i + 1} / ${COUNT}`} aria-current={i === index ? "step" : undefined} className="cursor-pointer py-3">
                <span className={`block h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-6 bg-leaf-600" : "w-1.5 bg-black/25"}`} />
              </button>
            ))}
          </div>
          <button className={`${arrow} ${index === 0 ? "bg-sun" : ""}`} onClick={() => go(index + 1)} disabled={index === COUNT - 1} aria-label={t("landing.next")}>
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
