import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Atmosphere } from "./Atmosphere";
import { Farmer } from "./Farmer";
import { Field, Particles } from "./Field";
import { PhoneScreen, type ScreenText } from "./PhoneScreen";

// Camera position and target for each step of the story.
const SHOTS: [number[], number[]][] = [
  [[0.25, 1.72, 4.05], [0.55, 1.24, 0]],
  [[1.2, 1.62, 3.65], [0.62, 1.28, 0]],
  [[-0.65, 1.38, 4.25], [0.55, 1.36, 0]],
  [[0.85, 1.86, 3.3], [0.55, 1.4, 0]],
  [[-0.05, 1.45, 4.2], [0.45, 1.22, 0]],
];

/** Wide screens carry text on the left, so the picture is shifted to the right. */
const SIDE_BY_SIDE = "(min-width: 1024px), ((orientation: landscape) and (max-height: 600px))";

const useWide = () => {
  const [wide, setWide] = useState(() => window.matchMedia(SIDE_BY_SIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(SIDE_BY_SIDE);
    const update = () => setWide(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
};

function CameraRig({ step, animate, wide }: { step: number; animate: boolean; wide: boolean }) {
  const goal = useMemo(() => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3(0.55, 1.5, 0) }), []);
  useFrame(({ camera, size, pointer, clock }, delta) => {
    const lens = camera as THREE.PerspectiveCamera;
    const shift = wide ? -Math.round(size.width * 0.19) : 0;
    // Upright phones have a bar across the top, so the picture sits a little lower.
    const drop = wide ? 0 : -Math.round(size.height * 0.07);
    if ((lens.view?.offsetX ?? 0) !== shift || (lens.view?.offsetY ?? 0) !== drop || (lens.view && lens.view.fullWidth !== size.width)) {
      if (shift || drop) lens.setViewOffset(size.width, size.height, shift, drop, size.width, size.height);
      else lens.clearViewOffset();
    }
    const [position, target] = SHOTS[step]!;
    goal.target.fromArray(target!);
    // Step back on narrow screens so the farmer and the screen both fit.
    const aspect = size.width / size.height;
    const distance = Math.max(1, (wide ? 1.5 : 1.12) / aspect);
    goal.position.fromArray(position!).sub(goal.target).multiplyScalar(distance).add(goal.target);
    if (animate) {
      goal.position.x += pointer.x * 0.14 + Math.sin(clock.elapsedTime * 0.22) * 0.05;
      goal.position.y += pointer.y * 0.08;
    }
    const ease = animate ? 1 - Math.exp(-2 * Math.min(delta, 0.05)) : 1;
    camera.position.lerp(goal.position, ease);
    goal.look.lerp(goal.target, ease);
    camera.lookAt(goal.look);
  });
  return null;
}

/** Reports once the first picture is on screen; the first one can take a moment to prepare. */
function FirstFrame({ onShown }: { onShown: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) onShown();
  });
  return null;
}

export default function FarmScene({ step, text, animate, running }: { step: number; text: ScreenText; animate: boolean; running: boolean }) {
  const wide = useWide();
  const [large] = useState(() => window.innerWidth >= 1024);
  const [shown, setShown] = useState(false);
  // Sharpness is traded for smoothness on slower graphics chips.
  const [sharpness, setSharpness] = useState(() => Math.min(window.devicePixelRatio, 1.25));
  return (
    <>
      <Canvas
        shadows
        dpr={sharpness}
        frameloop={!running ? "never" : animate || !shown ? "always" : "demand"}
        // The opening shot starts high and far, then settles in front of the farmer.
        camera={{ position: [-1.3, 2.7, 6.6], fov: 36, near: 0.1, far: 120 }}
        style={{ touchAction: "pan-y" }}
      >
        <PerformanceMonitor onDecline={() => setSharpness((s) => Math.max(0.75, s - 0.2))} flipflops={2} />
        <FirstFrame onShown={() => setShown(true)} />
        <Atmosphere step={step} animate={animate} shadowSize={1024} />
        <CameraRig step={step} animate={animate} wide={wide} />
        <Field animate={animate} dense={large} />
        <Farmer celebrate={step === 4} animate={animate} />
        <PhoneScreen step={step} text={text} animate={animate} />
        {step === 1 && <Particles kind="coins" animate={animate} />}
        {step === 2 && <Particles kind="rain" animate={animate} />}
        {step === 4 && <Particles kind="confetti" animate={animate} />}
      </Canvas>
      {!shown && (
        <div aria-hidden className="absolute inset-0 grid place-items-center bg-gradient-to-b from-sky-300 via-amber-100 to-leaf-500">
          <img src="/logo.png" alt="" className="size-32 animate-pulse drop-shadow-xl" />
        </div>
      )}
    </>
  );
}
