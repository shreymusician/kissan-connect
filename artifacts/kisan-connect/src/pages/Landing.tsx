import { useMe } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { ArrowRight, Languages, Smartphone, Sprout, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { LanguageMenu, Logo } from "../components/LanguageMenu";
import { useI18n, type Key } from "../lib/i18n";
import { FarmStage } from "../three/FarmStage";

const STORY: { icon: string; title: Key; text: Key }[] = [
  { icon: "💰", title: "landing.step1Title", text: "landing.step1Text" },
  { icon: "🌦️", title: "landing.step2Title", text: "landing.step2Text" },
  { icon: "🎤", title: "landing.step3Title", text: "landing.step3Text" },
  { icon: "🏛️", title: "landing.step4Title", text: "landing.step4Text" },
];

const BENEFITS: { icon: typeof Users; title: Key; text: Key }[] = [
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

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.55 },
};

function Actions({ light }: { light?: boolean }) {
  const { t } = useI18n();
  const me = useMe();
  if (me.data)
    return (
      <Link href="/app" className="btn btn-sun px-6 py-3 text-base">
        {t("landing.dashboard")} <ArrowRight className="size-5" />
      </Link>
    );
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/signup" className="btn btn-sun px-6 py-3 text-base">
        {t("landing.signup")} <ArrowRight className="size-5" />
      </Link>
      <Link href="/login" className={`btn px-6 py-3 text-base ${light ? "bg-white/15 hover:bg-white/25" : "btn-soft"}`}>
        {t("landing.login")}
      </Link>
    </div>
  );
}

/** Which story section is nearest the reading line. */
function useActiveSection() {
  const sections = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const update = () => {
      // On phones the 3D view covers the top half, so read lower down.
      const line = window.innerHeight * (window.innerWidth >= 1024 ? 0.55 : 0.76);
      let best = 0;
      let distance = Infinity;
      sections.current.forEach((el, i) => {
        if (!el) return;
        const box = el.getBoundingClientRect();
        const d = Math.abs(box.top + box.height / 2 - line);
        if (d < distance) [best, distance] = [i, d];
      });
      setActive(best);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return { sections, active };
}

export function Landing() {
  const { t } = useI18n();
  const me = useMe();
  const { sections, active } = useActiveSection();

  return (
    <div>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-stone-200/70 bg-soil/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4">
          <Link href="/" className="mr-auto">
            <Logo />
          </Link>
          <LanguageMenu />
          <Link href={me.data ? "/app" : "/login"} className="btn hidden sm:inline-flex">
            {t(me.data ? "landing.dashboard" : "landing.login")}
          </Link>
        </div>
      </header>

      <div className="relative pt-16 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="sticky top-16 z-10 h-[46svh] lg:order-2 lg:h-[calc(100svh-4rem)]">
          <FarmStage step={active} />
          <div aria-hidden className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            {[0, ...STORY.map((_, i) => i + 1)].map((i) => (
              <span key={i} className={`h-2 rounded-full bg-white shadow transition-all ${active === i ? "w-7" : "w-2 opacity-60"}`} />
            ))}
          </div>
        </div>

        <div className="px-5 sm:px-10 lg:order-1">
          <section
            ref={(el) => void (sections.current[0] = el)}
            className="flex min-h-[54svh] flex-col justify-center py-8 lg:min-h-[calc(100svh-4rem)]"
          >
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
              <span className="mb-4 inline-block rounded-full bg-sun/25 px-4 py-1.5 text-sm font-semibold text-amber-900">🌱 {t("landing.badge")}</span>
              <h1 className="font-display text-4xl font-extrabold leading-tight text-leaf-900 sm:text-5xl xl:text-6xl">{t("landing.heroTitle")}</h1>
              <p className="my-5 max-w-lg text-lg text-stone-600">{t("landing.heroText")}</p>
              <Actions />
              <p className="mt-8 hidden animate-bounce text-sm text-stone-500 lg:block">↓ {t("landing.scroll")}</p>
            </motion.div>
          </section>

          {STORY.map((s, i) => (
            <section
              key={s.title}
              ref={(el) => void (sections.current[i + 1] = el)}
              className="flex min-h-[54svh] items-center py-8 lg:min-h-[78svh]"
            >
              <motion.div {...reveal} className={`card w-full max-w-lg border-2 p-7 transition-colors ${active === i + 1 ? "border-leaf-500 shadow-xl" : ""}`}>
                <div className="mb-4 flex items-center gap-3">
                  <span className="grid size-14 place-items-center rounded-2xl bg-leaf-50 text-3xl">{s.icon}</span>
                  <span className="font-display text-5xl font-extrabold text-leaf-100">0{i + 1}</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-leaf-900 sm:text-3xl">{t(s.title)}</h2>
                <p className="mt-3 text-stone-600">{t(s.text)}</p>
              </motion.div>
            </section>
          ))}
        </div>
      </div>

      <div className="relative z-20 bg-soil">
        <section className="mx-auto max-w-6xl px-5 py-20">
          <motion.h2 {...reveal} className="font-display mb-10 text-center text-3xl font-extrabold text-leaf-900 sm:text-4xl">
            {t("landing.benefitsTitle")}
          </motion.h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} {...reveal} transition={{ duration: 0.5, delay: i * 0.08 }} whileHover={{ y: -6 }} className="card">
                <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-leaf-500 to-leaf-700 text-white">
                  <Icon className="size-6" />
                </span>
                <h3 className="font-display text-lg font-bold">{t(title)}</h3>
                <p className="mt-1 text-sm text-stone-600">{t(text)}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="bg-leaf-50 px-5 py-20">
          <motion.h2 {...reveal} className="font-display mb-10 text-center text-3xl font-extrabold text-leaf-900 sm:text-4xl">
            {t("landing.useTitle")}
          </motion.h2>
          <ol className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
            {USAGE.map(([title, text], i) => (
              <motion.li key={title} {...reveal} transition={{ duration: 0.5, delay: i * 0.12 }} className="card text-center">
                <span className="font-display mx-auto mb-4 grid size-14 place-items-center rounded-full bg-sun text-2xl font-extrabold text-leaf-900">{i + 1}</span>
                <h3 className="font-display text-xl font-bold">{t(title)}</h3>
                <p className="mt-2 text-stone-600">{t(text)}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section className="px-5 py-20">
          <motion.div {...reveal} className="mx-auto flex max-w-4xl flex-col items-center gap-6 rounded-[2rem] bg-gradient-to-br from-leaf-900 via-leaf-700 to-leaf-500 px-6 py-14 text-center text-white shadow-2xl">
            <span className="text-5xl">👨‍🌾📱</span>
            <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("landing.ctaTitle")}</h2>
            <Actions light />
          </motion.div>
        </section>

        <footer className="border-t border-stone-200 px-5 py-8 text-center text-sm text-stone-500">
          <Logo />
          <p className="mt-2">{t("landing.footer")}</p>
        </footer>
      </div>
    </div>
  );
}
