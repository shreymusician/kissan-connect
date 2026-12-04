import * as Dialog from "@radix-ui/react-dialog";
import { useLogout } from "@workspace/api-client-react";
import type { User } from "@workspace/api-zod";
import { motion } from "framer-motion";
import { Bot, IndianRupee, Landmark, LayoutGrid, LogOut, Newspaper, Sprout, Tractor, UserRound, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { Link, useLocation } from "wouter";
import { useI18n, type Key } from "../lib/i18n";
import { LanguageMenu, Logo } from "./LanguageMenu";

const agrigo: string | undefined = import.meta.env.VITE_AGRIGO_URL;

// The order here is also the order pages follow when swiping left and right.
// "short" is the name that fits under an icon in the phone's tab bar.
const NAV: { href: string; label: Key; short?: Key; icon: typeof Bot }[] = [
  { href: "/app", label: "nav.dashboard", short: "tab.home", icon: Sprout },
  { href: "/app/prices", label: "nav.prices", short: "tab.prices", icon: IndianRupee },
  { href: "/app/assistant", label: "nav.ai", short: "tab.ai", icon: Bot },
  { href: "/app/community", label: "nav.community", short: "tab.community", icon: Users },
  { href: "/app/schemes", label: "nav.schemes", icon: Landmark },
  { href: "/app/news", label: "nav.news", icon: Newspaper },
  { href: "/app/profile", label: "nav.profile", icon: UserRound },
];

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;

/** True when the finger started on something that itself moves or types sideways. */
function claimsSideways(target: EventTarget | null) {
  for (let el = target as HTMLElement | null; el && el.tagName !== "MAIN"; el = el.parentElement) {
    if (el.matches("input, textarea, select, [data-no-swipe]")) return true;
    if (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/** Swiping across a page moves to its neighbour, like turning pages. */
function useSwipePages() {
  const [location, navigate] = useLocation();
  const index = NAV.findIndex((n) => n.href === location);
  const start = useRef<{ x: number; y: number; time: number } | null>(null);
  const previous = useRef(index);
  const direction = useRef(0);
  if (previous.current !== index) {
    direction.current = Math.sign(index - previous.current);
    previous.current = index;
  }

  const onTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0]!;
    // The very edges belong to the phone's own "back" gesture.
    const edge = touch.clientX < 24 || touch.clientX > window.innerWidth - 24;
    start.current = e.touches.length > 1 || edge || claimsSideways(e.target) ? null : { x: touch.clientX, y: touch.clientY, time: Date.now() };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = start.current;
    start.current = null;
    if (!from || index < 0) return;
    const dx = e.changedTouches[0]!.clientX - from.x;
    const dy = e.changedTouches[0]!.clientY - from.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - from.time > 700) return;
    const next = NAV[index + (dx < 0 ? 1 : -1)];
    if (next) navigate(next.href);
  };
  return { index, direction: direction.current, handlers: { onTouchStart, onTouchEnd } };
}

function useSignOut() {
  const [, navigate] = useLocation();
  const logout = useLogout();
  return () => logout.mutate(undefined, { onSuccess: () => navigate("/") });
}

/** Wide screens: one floating bar with a pill that slides to the open page. */
function TopTabs({ location }: { location: string }) {
  const { t } = useI18n();
  return (
    <nav className="mx-auto hidden items-center gap-0.5 rounded-full bg-black/[0.05] p-1 lg:flex">
      {NAV.map(({ href, label, short, icon: Icon }) => {
        const on = location === href;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} title={t(label)} className={`relative flex h-10 items-center gap-2 rounded-full px-3 text-[13px] font-semibold transition-colors ${on ? "text-leaf-900" : "text-stone-600 hover:text-stone-900"}`}>
            {on && <motion.span layoutId="top-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgb(0_0_0/0.12)]" />}
            <Icon className="relative size-[18px] xl:hidden 2xl:block" strokeWidth={on ? 2.4 : 1.9} />
            <span className={`relative whitespace-nowrap ${on ? "" : "sr-only xl:not-sr-only"}`}>{t(short ?? label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: a floating tab bar within thumb reach, with the other pages in a sheet. */
function TabBar({ location, name }: { location: string; name: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const signOut = useSignOut();
  const main = NAV.slice(0, 4);
  const inMore = !main.some((n) => n.href === location);
  const tab = "relative flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-[1.35rem] px-1 py-2 text-[10.5px] font-semibold transition-colors";
  const pill = <motion.span layoutId="bottom-pill" transition={SPRING} className="absolute inset-0 rounded-[1.35rem] bg-leaf-600/12" />;
  return (
    <nav className="glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.6rem)] z-30 mx-auto flex max-w-xl gap-0.5 rounded-[1.75rem] p-1.5 lg:hidden">
      {main.map(({ href, label, short, icon: Icon }) => (
        <Link key={href} href={href} aria-current={location === href ? "page" : undefined} className={`${tab} ${location === href ? "text-leaf-700" : "text-stone-500"}`}>
          {location === href && pill}
          <Icon className="relative size-[22px]" strokeWidth={location === href ? 2.4 : 1.8} />
          <span className="relative w-full truncate text-center">{t(short ?? label)}</span>
        </Link>
      ))}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className={`${tab} ${inMore ? "text-leaf-700" : "text-stone-500"}`}>
          {inMore && pill}
          <LayoutGrid className="relative size-[22px]" strokeWidth={inMore ? 2.4 : 1.8} />
          <span className="relative w-full truncate text-center">{t("nav.more")}</span>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" />
          <Dialog.Content aria-describedby={undefined} asChild>
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              transition={SPRING}
              className="glass fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85svh] max-w-xl overflow-y-auto rounded-t-[2rem] bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3"
            >
              <span aria-hidden className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-black/15" />
              <Dialog.Title className="font-display mb-4 px-1 text-xl font-bold">{name}</Dialog.Title>
              <div className="grid grid-cols-3 gap-3">
                {NAV.slice(4).map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} onClick={() => setOpen(false)} className={`flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-center text-xs font-semibold ${location === href ? "bg-leaf-600 text-white" : "bg-white text-stone-700 ring-1 ring-black/5"}`}>
                    <Icon className="size-6" strokeWidth={1.8} />
                    {t(label)}
                  </Link>
                ))}
                {agrigo && /^https?:\/\//.test(agrigo) && (
                  <a href={agrigo} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 rounded-2xl bg-white px-2 py-4 text-xs font-semibold text-stone-700 ring-1 ring-black/5">
                    <Tractor className="size-6" strokeWidth={1.8} /> AgriGo
                  </a>
                )}
              </div>
              <button onClick={signOut} className="mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white font-semibold text-red-600 ring-1 ring-black/5">
                <LogOut className="size-5" /> {t("nav.logout")}
              </button>
            </motion.div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}

export function AppLayout({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const { index, direction, handlers } = useSwipePages();
  const signOut = useSignOut();
  // Braces matter: newer browsers return a promise from scrollTo, and React would treat it as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  return (
    <div className="min-h-svh overflow-x-clip">
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] lg:px-4 lg:pt-3">
        <div className="glass relative flex h-16 items-center gap-2 rounded-b-3xl border-t-0 px-4 lg:mx-auto lg:max-w-7xl lg:rounded-full lg:border-t lg:px-3 lg:pl-5">
          <Link href="/app" className="mr-auto lg:mr-0">
            <Logo />
          </Link>
          <TopTabs location={location} />
          <LanguageMenu />
          <Link href="/app/profile" aria-label={t("nav.profile")} title={[user.name, user.village, user.district].filter(Boolean).join(", ")} className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sun to-amber-500 text-lg font-bold text-leaf-900">
            {user.name.charAt(0).toUpperCase()}
          </Link>
          <button onClick={signOut} aria-label={t("nav.logout")} title={t("nav.logout")} className="hidden size-11 shrink-0 cursor-pointer place-items-center rounded-full text-stone-500 transition hover:bg-red-50 hover:text-red-600 lg:grid">
            <LogOut className="size-5" />
          </button>
          {/* Where you are among the pages you can swipe through. */}
          <div aria-hidden className="absolute inset-x-0 bottom-[3px] flex justify-center gap-1 lg:hidden">
            {NAV.map((n, i) => (
              <span key={n.href} className={`h-[3px] rounded-full transition-all duration-300 ${i === index ? "w-4 bg-leaf-600" : "w-[3px] bg-black/20"}`} />
            ))}
          </div>
        </div>
      </header>

      <main {...handlers} className="min-h-[calc(100svh-5rem)]">
        <motion.div
          key={location}
          initial={{ opacity: 0.35, x: direction * 56 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 32 }}
          className="mx-auto max-w-6xl px-4 pb-32 pt-4 sm:px-6 lg:pb-12 lg:pt-8"
        >
          {children}
        </motion.div>
      </main>

      <TabBar location={location} name={user.name} />
    </div>
  );
}
