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
      <Menu.Trigger className="btn btn-soft shrink-0 px-3.5" aria-label={t("nav.language")}>
        <Globe className="size-4" /> <span className="max-[359px]:hidden">{LANGUAGE_LABELS[lang]}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="glass z-[60] min-w-48 rounded-control bg-white/90 p-1.5">
          {LANGUAGES.map((code) => (
            <Menu.Item
              key={code}
              onSelect={() => {
                setLang(code);
                // Remember the choice on the account too.
                if (me.data) update.mutate({ language: code });
              }}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-tag px-3 text-[15px] outline-none data-[highlighted]:bg-leaf-600/10"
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
    <span className={`font-display flex items-center gap-2 whitespace-nowrap text-lg font-extrabold sm:text-xl ${light ? "text-white" : "text-leaf-900"}`}>
      <img src="/logo.png" alt="" width={40} height={40} className="size-10 shrink-0" />
      <span>
        Kisan<span className={light ? "text-sun" : "text-leaf-600"}>Connect</span>
      </span>
    </span>
  );
}
