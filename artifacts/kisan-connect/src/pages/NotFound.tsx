import { Sprout } from "lucide-react";
import { Link } from "wouter";
import { useI18n } from "../lib/i18n";

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="py-16 text-center">
      <Sprout aria-hidden className="mx-auto size-16 text-leaf-600" />
      <h1 className="my-4 text-2xl font-bold">{t("notFound.title")}</h1>
      <Link href="/" className="btn">{t("nav.home")}</Link>
    </div>
  );
}
