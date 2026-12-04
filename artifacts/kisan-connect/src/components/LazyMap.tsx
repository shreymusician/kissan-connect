import { lazy, Suspense } from "react";
import { useI18n } from "../lib/i18n";
import type { Mark, Spot } from "./CropMap";

// The map library is only fetched where a map is shown.
const CropMap = lazy(() => import("./CropMap"));

export function LazyMap(props: { marks: Mark[]; you: { at: Spot; label: string } | null }) {
  const { t } = useI18n();
  return (
    <Suspense fallback={<p className="card grid h-[27rem] place-items-center text-sm text-stone-500 sm:h-[30rem]">{t("common.loading")}</p>}>
      <CropMap {...props} />
    </Suspense>
  );
}
