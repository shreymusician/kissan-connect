import { Link } from "wouter";
import { useI18n } from "../lib/i18n";

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="py-16 text-center">
      <p className="text-6xl">🌱</p>
      <h1 className="my-4 text-2xl font-bold">{t("notFound.title")}</h1>
      <Link href="/" className="btn">{t("nav.home")}</Link>
    </div>
  );
}
