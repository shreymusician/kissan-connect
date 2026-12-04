import { useMe } from "@workspace/api-client-react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, CloudRain, IndianRupee, Landmark, Languages, Mic, Smartphone, Sprout, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { LanguageMenu, Logo } from "../components/LanguageMenu";
import { useI18n, type Key } from "../lib/i18n";
import { FarmStage } from "../three/FarmStage";

type Item = { icon: typeof Users; title: Key; text: Key };

const STORY: Item[] = [
  { icon: IndianRupee, title: "landing.step1Title", text: "landing.step1Text" },
  { icon: CloudRain, title: "landing.step2Title", text: "landing.step2Text" },
  { icon: Mic, title: "landing.step3Title", text: "landing.step3Text" },
  { icon: Landmark, title: "landing.step4Title", text: "landing.step4Text" },
];

const BENEFITS: Item[] = [
  { icon: Languages, title: "landing.b1Title", text: "landing.b1Text" },
  { icon: Sprout, title: "landing.b2Title", text: "landing.b2Text" },
  { icon: Users, title: "landing.b3Title", text: "landing.b3Text" },
  { icon: Smartphone, title: "landing.b4Title", text: "landing.b4Text" },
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

function Actions({ onDark }: { onDark?: boolean }) {
  const { t } = useI18n();
  const me = useMe();
  const main = "btn btn-sun min-h-12 px-5 text-[15px] sm:px-7 sm:text-base short:min-h-11 short:px-4 short:text-[13px]";
  if (me.data)
    return (
      <Link href="/app" className={main}>
        {t("landing.dashboard")}
      </Link>
    );
  return (
    <div className="flex flex-wrap justify-[inherit] gap-2.5 sm:gap-3">
      <Link href="/signup" className={main}>
        {t("landing.signup")}
      </Link>
      <Link href="/login" className={`btn min-h-12 px-5 text-[15px] sm:px-7 sm:text-base short:min-h-11 short:px-4 short:text-[13px] ${onDark ? "bg-white/20 backdrop-blur hover:bg-white/30" : "btn-soft side:bg-white/15 side:text-white side:backdrop-blur side:hover:bg-white/25"}`}>
        {t("landing.login")}
      </Link>
    </div>
  );
}

/** A slide whose lower sheet (or left column, side by side) holds words about the 3D view. */
function StorySlide({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <section className="flex h-full w-full shrink-0 snap-center snap-always flex-col justify-end side:justify-center">
      <div
        data-scroll
        className="no-bar h-[50%] overflow-y-auto tight:h-[54%] rounded-t-[2rem] bg-white px-6 pb-24 pt-5 shadow-[0_-12px_40px_-20px_rgb(0_0_0/0.5)] sm:px-12 side:h-auto side:max-h-full side:w-[46%] side:overflow-y-auto side:rounded-none side:bg-transparent side:px-[5vw] side:pb-20 side:pt-24 side:shadow-none short:w-[52%] short:px-7 short:pb-4 short:pt-[4.6rem]"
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
      <div data-scroll className="no-bar flex h-full flex-col overflow-y-auto px-5 pb-28 pt-24 sm:px-12 side:pb-20 side:pt-20 short:pb-16 short:pt-[4.6rem]">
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
  const arrow = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white shadow transition active:scale-90 disabled:cursor-default disabled:opacity-35";

  const tabs = (className: string) => (
    <nav className={`items-center gap-0.5 rounded-full bg-black/[0.05] p-1 ${className}`}>
      {SECTIONS.map(({ label, first, last }) => {
        const on = index >= first && index <= last;
        return (
          <button key={label} onClick={() => go(first)} aria-current={on ? "true" : undefined} className={`relative h-9 flex-1 cursor-pointer whitespace-nowrap rounded-full px-3 text-[13px] font-semibold ${on ? "text-leaf-900" : "text-stone-600"}`}>
            {on && <motion.span layoutId={`slide-pill-${className}`} transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgb(0_0_0/0.12)]" />}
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

      <div ref={track} className="no-bar absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain">
        <StorySlide active={index === 0}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.25 }}>
            <p className="mb-2 text-sm font-semibold text-leaf-700 side:text-base side:text-sun tight:hidden short:hidden">{t("landing.badge")}</p>
            <h1 className="font-display text-balance text-[1.65rem] font-extrabold leading-[1.2] text-field sm:text-5xl side:text-[clamp(1.75rem,4.2vw,4.25rem)] side:text-white tight:text-[1.35rem] short:text-[1.45rem]">{t("landing.heroTitle")}</h1>
            <p className="mb-4 mt-2 max-w-md text-[15px] leading-relaxed text-stone-600 sm:text-lg side:text-white/85 short:mb-3 short:mt-1.5 tight:mb-3 tight:text-[13px] tight:leading-snug short:text-[13px] short:leading-snug">{t("landing.heroText")}</p>
            <Actions />
            <p className="mt-8 hidden text-sm text-white/65 lg:block">{t("landing.scroll")}</p>
          </motion.div>
        </StorySlide>

        {STORY.map(({ icon: Icon, title, text }, i) => (
          <StorySlide key={title} active={index === i + 1}>
            <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-leaf-600/10 text-leaf-700 side:bg-white/15 side:text-sun side:backdrop-blur short:hidden">
              <Icon className="size-8" strokeWidth={1.7} />
            </span>
            <h2 className="font-display text-balance text-[1.55rem] font-extrabold leading-tight text-field sm:text-4xl side:text-[clamp(1.6rem,3.4vw,3.25rem)] side:text-white short:text-[1.45rem]">{t(title)}</h2>
            <p className="mt-3 max-w-md leading-relaxed text-stone-600 sm:text-lg side:text-white/85 short:text-sm short:leading-normal">{t(text)}</p>
          </StorySlide>
        ))}

        <FullSlide className="bg-field text-white">
          <h2 className="font-display mb-6 max-w-2xl text-balance text-3xl font-extrabold leading-tight sm:mb-10 sm:text-5xl">{t("landing.benefitsTitle")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-[1.5rem] bg-white/[0.08] p-4 ring-1 ring-white/10 sm:p-6">
                <Icon className="mb-3 size-8 text-sun sm:mb-6 sm:size-10" strokeWidth={1.6} />
                <h3 className="font-display font-bold sm:text-xl">{t(title)}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/72 sm:text-base">{t(text)}</p>
              </div>
            ))}
          </div>
        </FullSlide>

        <FullSlide className="bg-leaf-50">
          <h2 className="font-display mb-6 text-balance text-3xl font-extrabold text-field sm:mb-10 sm:text-5xl">{t("landing.useTitle")}</h2>
          <ol className="grid gap-3 md:grid-cols-3 md:gap-4 side:grid-cols-3">
            {USAGE.map(([title, text], i) => (
              <li key={title} className="card flex gap-4 md:block md:p-7 side:block">
                <span className="font-display grid size-12 shrink-0 place-items-center rounded-full bg-sun text-xl font-extrabold text-field">{i + 1}</span>
                <div className="md:mt-8 side:mt-3">
                  <h3 className="font-display text-lg font-bold text-field sm:text-2xl side:text-lg">{t(title)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600 sm:text-base side:text-sm">{t(text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </FullSlide>

        <FullSlide
          className="bg-gradient-to-b from-[#2b3768] via-[#a85a6a] to-[#ffa95c] text-center text-white"
          footer={
            <>
              <WheatLine />
              <p className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.8rem)] z-10 mx-auto max-w-xl rounded-2xl bg-field/80 px-4 py-2 text-xs text-white backdrop-blur side:bottom-3 side:right-64 side:text-left">{t("landing.footer")}</p>
            </>
          }
        >
          <span aria-hidden className="absolute left-1/2 top-full -z-10 size-48 -translate-x-1/2 -translate-y-1/3 rounded-full bg-[#ffd98a]/80 blur-[2px]" />
          <div className="flex flex-col items-center justify-center gap-7">
            <h2 className="font-display max-w-3xl text-balance text-4xl font-extrabold leading-tight drop-shadow-lg sm:text-6xl side:text-5xl">{t("landing.ctaTitle")}</h2>
            <div className="flex justify-center rounded-[2rem] bg-field/80 p-2.5 shadow-2xl backdrop-blur">
              <Actions onDark />
            </div>
          </div>
        </FullSlide>
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)]">
        <div className="glass pointer-events-auto mx-auto flex h-14 max-w-7xl items-center gap-2 rounded-full pl-4 pr-1.5">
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
        <div className="glass pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-full p-1.5 side:w-auto">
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
