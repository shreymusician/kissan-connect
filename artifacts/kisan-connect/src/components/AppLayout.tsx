import * as Menu from "@radix-ui/react-dropdown-menu";
import { useLogout } from "@workspace/api-client-react";
import type { User } from "@workspace/api-zod";
import { motion } from "framer-motion";
import { Bot, IndianRupee, Landmark, LogOut, Newspaper, Sprout, Tractor, UserRound, Users } from "lucide-react";
import { useEffect, useRef, type ReactNode, type TouchEvent } from "react";
import { Link, useLocation } from "wouter";
import { useI18n, type Key } from "../lib/i18n";
import { LanguageMenu, Logo } from "./LanguageMenu";

const agrigo: string | undefined = import.meta.env.VITE_AGRIGO_URL;

// The order here is also the order pages follow when swiping left and right.
// "short" is the name that fits under an icon in the phone's tab bar.
interface Page { href: string; label: Key; short: Key; icon: typeof Bot }
const NAV: Page[] = [
  { href: "/app", label: "nav.dashboard", short: "tab.home", icon: Sprout },
  { href: "/app/prices", label: "nav.prices", short: "tab.prices", icon: IndianRupee },
  { href: "/app/schemes", label: "nav.schemes", short: "tab.schemes", icon: Landmark },
  { href: "/app/community", label: "nav.community", short: "tab.community", icon: Users },
  { href: "/app/news", label: "nav.news", short: "tab.news", icon: Newspaper },
];
/** Not a tab on phones, where it has its own button above the bar. */
const ASSISTANT: Page = { href: "/app/assistant", label: "nav.ai", short: "tab.ai", icon: Bot };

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

/** The farmer's initial, opening their profile and the way out. */
function AccountMenu({ user }: { user: User }) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const logout = useLogout();
  const item = "flex min-h-12 cursor-pointer items-center gap-3 rounded-tag px-3 text-[15px] font-semibold outline-none";
  return (
    <Menu.Root>
      <Menu.Trigger aria-label={t("nav.account")} title={[user.name, user.village, user.district].filter(Boolean).join(", ")} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-gradient-to-br from-sun to-amber-500 text-lg font-bold text-leaf-900">
        {user.name.charAt(0).toUpperCase()}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="glass z-[60] min-w-56 rounded-control bg-white/95 p-1.5">
          <Menu.Item onSelect={() => navigate("/app/profile")} className={`${item} data-[highlighted]:bg-leaf-600/10`}>
            <UserRound aria-hidden className="size-5 text-leaf-600" /> {t("profile.title")}
          </Menu.Item>
          {agrigo && /^https?:\/\//.test(agrigo) && (
            <Menu.Item asChild className={`${item} data-[highlighted]:bg-leaf-600/10`}>
              <a href={agrigo} target="_blank" rel="noopener noreferrer">
                <Tractor aria-hidden className="size-5 text-leaf-600" /> {t("nav.agrigo")}
              </a>
            </Menu.Item>
          )}
          <Menu.Separator className="mx-2 my-1 h-px bg-black/10" />
          <Menu.Item onSelect={() => logout.mutate(undefined, { onSuccess: () => navigate("/") })} className={`${item} text-red-600 data-[highlighted]:bg-red-50`}>
            <LogOut aria-hidden className="size-5" /> {t("nav.logout")}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** Wide screens: one floating bar with a pill that slides to the open page. */
function TopTabs({ location }: { location: string }) {
  const { t } = useI18n();
  return (
    <nav className="mx-auto hidden items-center gap-0.5 rounded-control bg-black/[0.05] p-1 lg:flex">
      {[...NAV, ASSISTANT].map(({ href, label, short, icon: Icon }) => {
        const on = location === href;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} title={t(label)} className={`relative flex h-10 items-center gap-2 rounded-tag px-3 text-[13px] font-semibold transition-colors ${on ? "text-leaf-900" : "text-stone-600 hover:text-stone-900"}`}>
            {on && <motion.span layoutId="top-pill" transition={SPRING} className="absolute inset-0 rounded-tag border border-black/10 bg-white" />}
            <Icon className="relative size-[18px] xl:hidden 2xl:block" strokeWidth={on ? 2.4 : 1.9} />
            <span className={`relative whitespace-nowrap ${on ? "" : "sr-only xl:not-sr-only"}`}>{t(short)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: a floating tab bar within thumb reach. */
function TabBar({ location }: { location: string }) {
  const { t } = useI18n();
  return (
    <nav className="glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.6rem)] z-30 mx-auto flex max-w-xl gap-0.5 rounded-sheet p-1.5 lg:hidden">
      {NAV.map(({ href, short, icon: Icon }) => (
        <Link key={href} href={href} aria-current={location === href ? "page" : undefined} className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-control px-0.5 py-2 text-[10.5px] font-semibold transition-colors ${location === href ? "text-leaf-700" : "text-stone-500"}`}>
          {location === href && <motion.span layoutId="bottom-pill" transition={SPRING} className="absolute inset-0 rounded-control bg-leaf-600/12" />}
          <Icon className="relative size-[22px]" strokeWidth={location === href ? 2.4 : 1.8} />
          <span className="relative w-full truncate text-center">{t(short)}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AppLayout({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const { index, direction, handlers } = useSwipePages();
  // The assistant needs no button on its own page, and on the profile it would cover "Save".
  const offerAssistant = location !== ASSISTANT.href && location !== "/app/profile";
  // Braces matter: newer browsers return a promise from scrollTo, and React would treat it as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  return (
    <div className="min-h-svh overflow-x-clip">
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] lg:px-4 lg:pt-3">
        <div className="glass relative flex h-16 items-center gap-2 border-x-0 border-t-0 px-4 shadow-none lg:mx-auto lg:max-w-7xl lg:rounded-control lg:border lg:px-3 lg:pl-5">
          <Link href="/app" className="mr-auto lg:mr-0">
            <Logo />
          </Link>
          <TopTabs location={location} />
          <LanguageMenu />
          <AccountMenu user={user} />
          {/* Where you are among the pages you can swipe through. */}
          {index >= 0 && (
            <div aria-hidden className="absolute inset-x-0 bottom-[3px] flex justify-center gap-1 lg:hidden">
              {NAV.map((n, i) => (
                <span key={n.href} className={`h-[3px] rounded-full transition-all duration-300 ${i === index ? "w-4 bg-leaf-600" : "w-[3px] bg-black/20"}`} />
              ))}
            </div>
          )}
        </div>
      </header>

      <main {...handlers} className="min-h-[calc(100svh-5rem)]">
        <motion.div
          key={location}
          initial={{ opacity: 0.35, x: direction * 56 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 32 }}
          className={`mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:pb-12 lg:pt-8 ${offerAssistant ? "pb-44" : "pb-32"}`}
        >
          {children}
        </motion.div>
      </main>

      {offerAssistant && (
        <Link href={ASSISTANT.href} aria-label={t(ASSISTANT.label)} title={t(ASSISTANT.label)} className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] right-4 z-30 grid size-14 place-items-center rounded-full bg-leaf-700 text-white shadow-float lg:hidden">
          <Bot aria-hidden className="size-7" />
        </Link>
      )}
      <TabBar location={location} />
    </div>
  );
}
