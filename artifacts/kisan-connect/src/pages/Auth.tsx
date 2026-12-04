import { ApiError, useLogin, useSignup } from "@workspace/api-client-react";
import { loginSchema, signupSchema, type User } from "@workspace/api-zod";
import { motion } from "framer-motion";
import { Eye, EyeOff, Languages, Sprout, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { LanguageMenu, Logo } from "../components/LanguageMenu";
import { useI18n, type Key } from "../lib/i18n";

export function Auth({ mode }: { mode: "login" | "signup" }) {
  const { t, lang, setLang } = useI18n();
  const [, navigate] = useLocation();
  const signup = useSignup();
  const login = useLogin();
  const isSignup = mode === "signup";
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const busy = signup.isPending || login.isPending;

  const done = (user: User) => {
    if (!isSignup) setLang(user.language);
    navigate(isSignup ? "/app/profile" : "/app", { replace: true });
  };

  const failed = (err: unknown) => {
    const code = err instanceof ApiError ? err.code : "";
    const messages: Record<string, Key> = {
      phone_taken: "auth.taken",
      wrong_credentials: "auth.wrong",
      invalid_input: "auth.invalid",
      rate_limited: "ai.rateLimited",
    };
    setError(messages[code] ?? "common.error");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSignup) {
      const body = { ...form, language: lang };
      if (!signupSchema.safeParse(body).success) return setError("auth.invalid");
      signup.mutate(body, { onSuccess: done, onError: failed });
    } else {
      if (!loginSchema.safeParse(form).success) return setError("auth.wrong");
      login.mutate(form, { onSuccess: done, onError: failed });
    }
  };

  const field = (name: keyof typeof form, label: Key, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block text-sm font-semibold">
      {t(label)}
      <input className="field mt-1.5 font-normal" required value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
    </label>
  );

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-leaf-900 via-leaf-700 to-leaf-500 p-12 text-white lg:flex">
        <Link href="/"><Logo light /></Link>
        <div>
          <motion.p animate={{ y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 3.5 }} className="mb-6 text-8xl">👨‍🌾📱</motion.p>
          <h2 className="font-display text-4xl font-extrabold leading-tight">{t("landing.heroTitle")}</h2>
          <ul className="mt-8 space-y-4">
            {([[Languages, "landing.b1Text"], [Sprout, "landing.b2Text"], [Users, "landing.b3Text"]] as const).map(([Icon, key]) => (
              <li key={key} className="flex items-center gap-3">
                <span className="rounded-xl bg-white/15 p-2.5"><Icon className="size-5" /></span>
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
        <span aria-hidden className="absolute -bottom-8 right-4 text-[9rem] opacity-20">🌾🌾</span>
      </aside>

      <main className="flex min-w-0 flex-col p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)] sm:p-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:invisible"><Logo /></Link>
          <LanguageMenu />
        </div>
        <motion.form key={mode} onSubmit={submit} noValidate initial={{ opacity: 0, x: isSignup ? 28 : -28 }} animate={{ opacity: 1, x: 0 }} className="card m-auto my-6 w-full max-w-sm space-y-4 sm:my-auto sm:p-7">
          {/* Log in and sign up sit side by side. */}
          <nav className="grid grid-cols-2 rounded-full bg-black/[0.05] p-1">
            {(["login", "signup"] as const).map((m) => (
              <Link key={m} href={`/${m}`} replace aria-current={mode === m ? "page" : undefined} className={`flex min-h-10 items-center justify-center rounded-full px-2 text-center text-sm font-semibold ${mode === m ? "bg-white shadow" : "text-stone-500"}`}>
                {t(m === "login" ? "landing.login" : "landing.signup")}
              </Link>
            ))}
          </nav>
          <h1 className="font-display text-balance text-3xl font-extrabold text-stone-900">{t(isSignup ? "auth.signupTitle" : "auth.loginTitle")}</h1>
          {isSignup && field("name", "auth.name", { autoComplete: "name", maxLength: 60 })}
          {field("phone", "auth.phone", { type: "tel", inputMode: "numeric", autoComplete: "tel", maxLength: 16, placeholder: "98XXXXXXXX" })}
          <div className="relative">
            {field("password", "auth.password", { type: show ? "text" : "password", autoComplete: isSignup ? "new-password" : "current-password", maxLength: 72 })}
            <button type="button" onClick={() => setShow(!show)} aria-label={t("auth.show")} aria-pressed={show} className="absolute bottom-0.5 right-1 grid size-11 cursor-pointer place-items-center text-stone-500">
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          {isSignup && <p className="text-xs text-stone-500">{t("auth.passwordHint")}</p>}
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{t(error)}</p>}
          <button className="btn min-h-12 w-full text-base" disabled={busy}>
            {t(busy ? "common.loading" : isSignup ? "landing.signup" : "landing.login")}
          </button>
          <p className="text-center text-sm text-stone-600">
            {t(isSignup ? "auth.haveAccount" : "auth.noAccount")}{" "}
            <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-leaf-700 underline">
              {t(isSignup ? "landing.login" : "landing.signup")}
            </Link>
          </p>
        </motion.form>
      </main>
    </div>
  );
}
