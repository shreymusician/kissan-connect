import * as Menu from "@radix-ui/react-dropdown-menu";
import { useMe, useUpdateProfile } from "@workspace/api-client-react";
import { LANGUAGES } from "@workspace/api-zod";
import { Check, Globe } from "lucide-react";
import { LANGUAGE_LABELS, useI18n } from "../lib/i18n";

export function LanguageMenu() {
  const { lang, setLang, t } = useI18n();
  const me = useMe();
  const update = useUpdateProfile();
  return (
    <Menu.Root>
      <Menu.Trigger className="btn btn-soft" aria-label={t("nav.language")}>
        <Globe className="size-4" /> {LANGUAGE_LABELS[lang]}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="z-[60] min-w-40 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
          {LANGUAGES.map((code) => (
            <Menu.Item
              key={code}
              onSelect={() => {
                setLang(code);
                // Remember the choice on the account too.
                if (me.data) update.mutate({ language: code });
              }}
              className="flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-leaf-50"
            >
              {LANGUAGE_LABELS[code]}
              {code === lang && <Check className="size-4 text-leaf-600" />}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={`font-display text-xl font-extrabold ${light ? "text-white" : "text-leaf-900"}`}>
      🌾 Kisan<span className={light ? "text-sun" : "text-leaf-600"}>Connect</span>
    </span>
  );
}
