import { useReducedMotion } from "framer-motion";
import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../lib/i18n";
import type { ScreenText } from "./PhoneScreen";

// The 3D library is large, so it only loads where the scene is shown.
const FarmScene = lazy(() => import("./FarmScene"));

function Still() {
  return (
    <div className="grid h-full place-items-center bg-gradient-to-b from-sky-300 via-sky-100 to-leaf-500 p-10">
      <img src="/logo.png" alt="KisanConnect" className="max-h-full w-72 max-w-full object-contain drop-shadow-xl" />
    </div>
  );
}

/** Shows a simple picture if the device cannot run 3D. */
class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? <Still /> : this.props.children;
  }
}

function hasWebGL() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

export function FarmStage({ step, paused = false }: { step: number; paused?: boolean }) {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [supported] = useState(hasWebGL);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry!.isIntersecting));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  const text = useMemo<ScreenText>(
    () => ({
      example: t("scene.example"),
      hello: t("scene.hello"),
      helloText: t("scene.helloText"),
      crops: [t("scene.tomato"), t("scene.onion"), t("scene.ragi")],
      rain: t("scene.rain"),
      hold: t("scene.hold"),
      question: t("scene.question"),
      answer: t("scene.answer"),
      saved: t("scene.saved"),
      happy: t("scene.happy"),
    }),
    [lang, t],
  );

  return (
    <div ref={ref} role="img" aria-label={t("scene.label")} className="relative h-full w-full overflow-hidden">
      {supported ? (
        <Safe>
          <Suspense fallback={<Still />}>
            <FarmScene step={step} text={text} animate={!reduced} running={visible && !paused} />
          </Suspense>
        </Safe>
      ) : (
        <Still />
      )}
    </div>
  );
}
