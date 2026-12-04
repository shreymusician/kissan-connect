import { ApiError, useChangePassword } from "@workspace/api-client-react";
import { changePasswordSchema } from "@workspace/api-zod";
import { ChevronDown, CircleCheck, KeyRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useI18n, type Key } from "../lib/i18n";
import { PasswordField } from "./PasswordField";

const ERRORS: Record<string, Key> = { wrong_password: "password.wrong", rate_limited: "ai.rateLimited" };
const EMPTY = { current: "", next: "", again: "" };

export function ChangePassword({ phone }: { phone: string }) {
  const { t } = useI18n();
  const change = useChangePassword();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<Key | null>(null);
  const [done, setDone] = useState(false);
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setProblem(null);
    setForm((f) => ({ ...f, [key]: value }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = { currentPassword: form.current, newPassword: form.next };
    if (!form.current) return setProblem("password.needCurrent");
    if (!changePasswordSchema.safeParse(body).success) return setProblem("signup.needPassword");
    if (form.next !== form.again) return setProblem("password.mismatch");
    change.mutate(body, {
      onSuccess: () => {
        setForm(EMPTY);
        setOpen(false);
        setDone(true);
      },
      onError: (err) => setProblem(ERRORS[err instanceof ApiError ? err.code : ""] ?? "common.error"),
    });
  };

  return (
    <section className="card mt-4 lg:max-w-md">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            setDone(false);
            setProblem(null);
            setForm(EMPTY);
          }}
          className="font-display flex min-h-11 w-full cursor-pointer items-center gap-2 text-left text-lg font-bold"
        >
          <KeyRound aria-hidden className="size-5 text-leaf-600" /> {t("password.title")}
          <ChevronDown aria-hidden className={`ml-auto size-5 text-stone-500 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {done && (
        <p role="status" className="mt-2 flex items-start gap-2 rounded-tag bg-leaf-600/10 px-3 py-2 text-sm text-leaf-900">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" /> {t("password.done")}
        </p>
      )}
      {open && (
        <form onSubmit={submit} noValidate className="mt-3 space-y-4">
          {/* Lets password managers know which account is being changed. */}
          <input type="text" name="username" autoComplete="username" value={phone} readOnly hidden />
          <PasswordField label={t("password.current")} value={form.current} onChange={set("current")} fresh={false} />
          <PasswordField label={t("password.new")} value={form.next} onChange={set("next")} fresh />
          <PasswordField label={t("password.confirm")} value={form.again} onChange={set("again")} fresh hint={false} />
          {problem && <p role="alert" className="rounded-tag bg-red-50 px-3 py-2 text-sm text-red-700">{t(problem)}</p>}
          <button className="btn w-full" disabled={change.isPending}>{t("password.save")}</button>
        </form>
      )}
    </section>
  );
}
