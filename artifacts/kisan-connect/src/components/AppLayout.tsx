import * as Dialog from "@radix-ui/react-dialog";
import { useLogout } from "@workspace/api-client-react";
import type { User } from "@workspace/api-zod";
import { motion } from "framer-motion";
import { Bot, IndianRupee, Landmark, LayoutDashboard, LogOut, Menu, Newspaper, Tractor, UserRound, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useI18n, type Key } from "../lib/i18n";
import { LanguageMenu, Logo } from "./LanguageMenu";

const agrigo: string | undefined = import.meta.env.VITE_AGRIGO_URL;

const NAV: { href: string; label: Key; icon: typeof Bot }[] = [
  { href: "/app", label: "nav.dashboard", icon: LayoutDashboard },
  { href: "/app/prices", label: "nav.prices", icon: IndianRupee },
  { href: "/app/assistant", label: "nav.ai", icon: Bot },
  { href: "/app/community", label: "nav.community", icon: Users },
  { href: "/app/schemes", label: "nav.schemes", icon: Landmark },
  { href: "/app/news", label: "nav.news", icon: Newspaper },
  { href: "/app/profile", label: "nav.profile", icon: UserRound },
];

function Links({ onPick }: { onPick?: () => void }) {
  const { t } = useI18n();
  const [location, navigate] = useLocation();
  const logout = useLogout();
  const item = "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition";
  return (
    <>
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} onClick={onPick} aria-current={location === href ? "page" : undefined} className={`${item} ${location === href ? "bg-leaf-600 text-white shadow-md" : "text-stone-600 hover:bg-leaf-50"}`}>
          <Icon className="size-5" /> {t(label)}
        </Link>
      ))}
      {agrigo && /^https?:\/\//.test(agrigo) && (
        <a href={agrigo} target="_blank" rel="noopener noreferrer" className={`${item} text-stone-600 hover:bg-leaf-50`}>
          <Tractor className="size-5" /> AgriGo
        </a>
      )}
      <button onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/") })} className={`${item} mt-auto cursor-pointer text-red-700 hover:bg-red-50`}>
        <LogOut className="size-5" /> {t("nav.logout")}
      </button>
    </>
  );
}

export function AppLayout({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  // Braces matter: newer browsers return a promise from scrollTo, and React would treat it as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-1 overflow-y-auto border-r border-stone-200 bg-white p-4 lg:flex">
        <Link href="/" className="mb-5 px-2"><Logo /></Link>
        <Links />
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200 bg-soil/90 px-4 py-3 backdrop-blur">
        <Link href="/app" className="mr-auto lg:hidden"><Logo /></Link>
        <span className="mr-auto hidden text-sm text-stone-500 lg:block">{[user.village, user.district].filter(Boolean).join(", ")}</span>
        <LanguageMenu />
        <Link href="/app/profile" aria-label={t("nav.profile")} className="font-display grid size-10 place-items-center rounded-full bg-sun text-lg font-bold text-leaf-900">
          {user.name.charAt(0).toUpperCase()}
        </Link>
      </header>

      <motion.main key={location} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="mx-auto max-w-6xl px-4 pb-28 pt-6 lg:pb-10">
        {children}
      </motion.main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.slice(0, 4).map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex min-w-0 flex-col items-center gap-1 px-1 py-2 text-[11px] font-semibold ${location === href ? "text-leaf-700" : "text-stone-500"}`}>
            <Icon className="size-5" />
            <span className="w-full truncate text-center">{t(label)}</span>
          </Link>
        ))}
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="flex cursor-pointer flex-col items-center gap-1 py-2 text-[11px] font-semibold text-stone-500">
            <Menu className="size-5" /> {t("nav.more")}
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85svh] flex-col gap-1 overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl">
              <Dialog.Title className="font-display mb-2 px-2 text-lg font-bold">{user.name}</Dialog.Title>
              <Links onPick={() => setOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </div>
  );
}
