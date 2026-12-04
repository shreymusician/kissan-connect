import { ApiError, useLogin, useSignup } from "@workspace/api-client-react";
import { dobSchema, farmSizeSchema, loginSchema, phoneSchema, pincodeSchema, signupSchema, type Signup, type User } from "@workspace/api-zod";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, Languages, Sprout, Users } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { Link, useLocation } from "wouter";
import { DobField, EducationField, FarmFields, GenderField, PlaceFields, type Details } from "../components/DetailsFields";
import { LanguageMenu, Logo } from "../components/LanguageMenu";
import { useI18n, type Key } from "../lib/i18n";

const ERRORS: Record<string, Key> = {
  phone_taken: "auth.taken",
  wrong_credentials: "auth.wrong",
  invalid_input: "auth.invalid",
  rate_limited: "ai.rateLimited",
};
const errorKey = (err: unknown): Key => ERRORS[err instanceof ApiError ? err.code : ""] ?? "common.error";

function Input({ label, value, onChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input className="field mt-1.5 font-normal" value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    </label>
  );
}

const phoneProps = { type: "tel", inputMode: "numeric", autoComplete: "tel", maxLength: 16, placeholder: "98XXXXXXXX" } as const;

function Password({ value, onChange, fresh }: { value: string; onChange: (v: string) => void; fresh: boolean }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="relative">
        <Input label={t("auth.password")} value={value} onChange={onChange} type={show ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} maxLength={72} />
        <button type="button" onClick={() => setShow(!show)} aria-label={t("auth.show")} aria-pressed={show} className="absolute bottom-0.5 right-1 grid size-11 cursor-pointer place-items-center text-stone-500">
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {fresh && <p className="mt-1.5 text-xs text-stone-500">{t("auth.passwordHint")}</p>}
    </div>
  );
}

const Alert = ({ text }: { text: Key | null }) => {
  const { t } = useI18n();
  return text && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{t(text)}</p>;
};

function LoginForm() {
  const { t, setLang } = useI18n();
  const [, navigate] = useLocation();
  const login = useLogin();
  const [form, setForm] = useState({ phone: "", password: "" });
  const [error, setError] = useState<Key | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginSchema.safeParse(form).success) return setError("auth.wrong");
    login.mutate(form, {
      onSuccess: (user: User) => {
        setLang(user.language);
        navigate("/app", { replace: true });
      },
      onError: (err) => setError(errorKey(err)),
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h1 className="font-display text-balance text-3xl font-extrabold text-stone-900">{t("auth.loginTitle")}</h1>
      <Input label={t("auth.phone")} value={form.phone} onChange={(phone) => setForm({ ...form, phone })} {...phoneProps} />
      <Password value={form.password} onChange={(password) => setForm({ ...form, password })} fresh={false} />
      <Alert text={error} />
      <button className="btn min-h-12 w-full text-base" disabled={login.isPending}>{t(login.isPending ? "common.loading" : "landing.login")}</button>
    </form>
  );
}

type SignupState = Details & { name: string; phone: string; password: string };

const EMPTY: SignupState = { name: "", phone: "", password: "", gender: "", dob: "", pincode: "", district: "", state: "", education: "", hasFarm: null, farmSize: "", crops: [] };

const TITLES: Key[] = ["signup.you", "signup.place", "signup.farm"];

/** The first thing still missing on a step, if anything. */
function missing(step: number, f: SignupState): Key | null {
  if (step === 0) {
    if (f.name.trim().length < 2) return "signup.needName";
    if (!f.gender) return "signup.needGender";
    if (!dobSchema.safeParse(f.dob).success) return "signup.needDob";
    if (!phoneSchema.safeParse(f.phone).success) return "signup.needPhone";
    if (f.password.length < 8) return "signup.needPassword";
  } else if (step === 1) {
    if (!pincodeSchema.safeParse(f.pincode).success) return "signup.needPincode";
    if (!f.district.trim() || !f.state) return "signup.needPlace";
    if (!f.education) return "signup.needEducation";
  } else {
    if (f.hasFarm === null) return "signup.needFarm";
    if (f.hasFarm && !farmSizeSchema.safeParse(Number(f.farmSize)).success) return "signup.needSize";
    if (f.hasFarm && !f.crops.length) return "signup.needCrops";
  }
  return null;
}

/** Three short pages that slide from right to left. */
function SignupForm() {
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const signup = useSignup();
  const [form, setForm] = useState(EMPTY);
  const [[step, direction], setPage] = useState([0, 1]);
  const [error, setError] = useState<Key | null>(null);
  const set = useCallback((changes: Partial<SignupState>) => {
    setError(null);
    setForm((f) => ({ ...f, ...changes }));
  }, []);
  const go = (next: number) => {
    setError(null);
    setPage([next, Math.sign(next - step)]);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const last = step === TITLES.length - 1;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = missing(step, form);
    if (problem) return setError(problem);
    if (!last) return go(step + 1);
    const body = { ...form, language: lang, farmSize: form.hasFarm ? Number(form.farmSize) : null } as Signup;
    if (!signupSchema.safeParse(body).success) return setError("auth.invalid");
    signup.mutate(body, {
      onSuccess: () => navigate("/app", { replace: true }),
      onError: (err) => {
        const key = errorKey(err);
        // The number is asked for on the first page, so go back there to fix it.
        if (key === "auth.taken") setPage([0, -1]);
        setError(key);
      },
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h1 className="font-display text-balance text-3xl font-extrabold text-stone-900">{t("auth.signupTitle")}</h1>
      <div>
        <div role="progressbar" aria-valuemin={1} aria-valuemax={TITLES.length} aria-valuenow={step + 1} aria-label={t(TITLES[step]!)} className="flex gap-1.5">
          {TITLES.map((key, i) => (
            <span key={key} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-leaf-600" : "bg-black/10"}`} />
          ))}
        </div>
        <p className="mt-2 flex justify-between gap-3 text-sm font-semibold text-leaf-700">
          {t(TITLES[step]!)} <span className="text-stone-400">{step + 1}/{TITLES.length}</span>
        </p>
      </div>

      <motion.div key={step} initial={{ opacity: 0, x: direction * 40 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 320, damping: 32 }} className="space-y-4">
        {step === 0 && (
          <>
            <Input label={t("auth.name")} value={form.name} onChange={(name) => set({ name })} autoComplete="name" maxLength={60} />
            <GenderField value={form} set={set} />
            <DobField value={form} set={set} />
            <Input label={t("auth.phone")} value={form.phone} onChange={(phone) => set({ phone })} {...phoneProps} />
            <Password value={form.password} onChange={(password) => set({ password })} fresh />
          </>
        )}
        {step === 1 && (
          <>
            <PlaceFields value={form} set={set} />
            <EducationField value={form} set={set} />
          </>
        )}
        {step === 2 && <FarmFields value={form} set={set} />}
      </motion.div>

      <Alert text={error} />
      <div className="flex gap-2">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)} className="btn btn-soft min-h-12 px-4 text-base">
            <ArrowLeft className="size-5" /> {t("landing.prev")}
          </button>
        )}
        <button className="btn min-h-12 flex-1 text-base" disabled={signup.isPending}>
          {t(signup.isPending ? "common.loading" : last ? "signup.submit" : "landing.next")}
        </button>
      </div>
    </form>
  );
}

export function Auth({ mode }: { mode: "login" | "signup" }) {
  const { t } = useI18n();
  const isSignup = mode === "signup";

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-leaf-900 via-leaf-700 to-leaf-500 p-12 text-white lg:sticky lg:top-0 lg:flex lg:h-svh">
        <Link href="/"><Logo light /></Link>
        <div>
          <motion.img src="/logo.png" alt="KisanConnect" width={224} height={224} animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 4 }} className="mb-8 size-56 drop-shadow-2xl" />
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

      <main className="flex min-w-0 flex-col overflow-x-clip p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)] sm:p-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:invisible"><Logo /></Link>
          <LanguageMenu />
        </div>
        <motion.div key={mode} initial={{ opacity: 0, x: isSignup ? 28 : -28 }} animate={{ opacity: 1, x: 0 }} className={`card m-auto my-6 w-full space-y-4 sm:my-auto sm:p-7 ${isSignup ? "max-w-md" : "max-w-sm"}`}>
          {/* Log in and sign up sit side by side. */}
          <nav className="grid grid-cols-2 rounded-full bg-black/[0.05] p-1">
            {(["login", "signup"] as const).map((m) => (
              <Link key={m} href={`/${m}`} replace aria-current={mode === m ? "page" : undefined} className={`flex min-h-10 items-center justify-center rounded-full px-2 text-center text-sm font-semibold ${mode === m ? "bg-white shadow" : "text-stone-500"}`}>
                {t(m === "login" ? "landing.login" : "landing.signup")}
              </Link>
            ))}
          </nav>
          {isSignup ? <SignupForm /> : <LoginForm />}
          <p className="text-center text-sm text-stone-600">
            {t(isSignup ? "auth.haveAccount" : "auth.noAccount")}{" "}
            <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-leaf-700 underline">
              {t(isSignup ? "landing.login" : "landing.signup")}
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}
