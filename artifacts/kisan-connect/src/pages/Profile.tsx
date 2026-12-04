import { useUpdateProfile } from "@workspace/api-client-react";
import { dobSchema, farmSizeSchema, GENDERS, pincodeSchema, type ProfileUpdate, type User } from "@workspace/api-zod";
import { MapPin, UserRound, Wheat } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { DobField, EducationField, FarmFields, GenderField, PlaceFields, type Details } from "../components/DetailsFields";
import { ChangePassword } from "../components/ChangePassword";
import { PageTitle } from "../components/ui";
import { useI18n, type Key } from "../lib/i18n";

type ProfileState = Details & { name: string; village: string };

export function Profile({ user }: { user: User }) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const update = useUpdateProfile();
  const [form, setForm] = useState<ProfileState>({
    name: user.name,
    village: user.village,
    gender: GENDERS.find((g) => g === user.gender) ?? "",
    dob: user.dob,
    pincode: user.pincode,
    district: user.district,
    state: user.state,
    education: user.education,
    hasFarm: user.hasFarm,
    farmSize: user.farmSize ? String(user.farmSize) : "",
    crops: user.crops,
  });
  const [problem, setProblem] = useState<Key | null>(null);
  const set = useCallback((changes: Partial<ProfileState>) => {
    setProblem(null);
    setForm((f) => ({ ...f, ...changes }));
  }, []);

  // Older accounts may leave details blank; anything filled in must make sense.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return setProblem("signup.needName");
    if (form.dob && !dobSchema.safeParse(form.dob).success) return setProblem("signup.needDob");
    if (form.pincode && !pincodeSchema.safeParse(form.pincode).success) return setProblem("signup.needPincode");
    const size = form.hasFarm && form.farmSize ? Number(form.farmSize) : null;
    if (size !== null && !farmSizeSchema.safeParse(size).success) return setProblem("signup.needSize");
    const changes: ProfileUpdate = {
      name: form.name,
      village: form.village,
      district: form.district,
      state: form.state,
      crops: form.crops,
      gender: form.gender || undefined,
      dob: form.dob || undefined,
      pincode: form.pincode || undefined,
      education: form.education || undefined,
      hasFarm: form.hasFarm ?? undefined,
      farmSize: form.hasFarm === null ? undefined : size,
    };
    // Undefined entries would blank the cached copy while saving.
    const filled = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) as ProfileUpdate;
    update.mutate(filled, { onSuccess: () => navigate("/app") });
  };

  const input = (key: "name" | "village", label: Key) => (
    <label className="block text-sm font-semibold">
      {t(label)}
      <input className="field mt-1.5 font-normal" maxLength={60} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <form onSubmit={submit} noValidate>
        <PageTitle title={t("profile.title")} note={`+91 ${user.phone}`} />
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <section className="card space-y-4">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold"><UserRound aria-hidden className="size-5 text-leaf-600" /> {t("signup.you")}</h2>
            {input("name", "auth.name")}
            <GenderField value={form} set={set} />
            <DobField value={form} set={set} />
          </section>
          <section className="card space-y-4">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold"><MapPin aria-hidden className="size-5 text-leaf-600" /> {t("signup.place")}</h2>
            <PlaceFields value={form} set={set} />
            {input("village", "profile.village")}
            <EducationField value={form} set={set} />
          </section>
          <section className="card space-y-4">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold"><Wheat aria-hidden className="size-5 text-leaf-600" /> {t("signup.farm")}</h2>
            <FarmFields value={form} set={set} />
          </section>
        </div>
        {(problem || update.isError) && <p role="alert" className="mt-3 rounded-tag bg-red-50 px-3 py-2 text-sm text-red-700">{t(problem ?? "common.error")}</p>}
        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] mt-4 lg:static">
          <button className="btn w-full text-base shadow-float sm:w-auto sm:px-10 lg:shadow-none" disabled={update.isPending}>{t("profile.save")}</button>
        </div>
      </form>
      <ChangePassword phone={user.phone} />
    </div>
  );
}
