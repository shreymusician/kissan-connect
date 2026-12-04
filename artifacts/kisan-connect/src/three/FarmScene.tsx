import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { Farmer } from "./Farmer";
import { Field, Particles } from "./Field";
import { PhoneScreen, type ScreenText } from "./PhoneScreen";

// Camera position and target for each step of the story.
const SHOTS: [number[], number[]][] = [
  [[0.35, 2.05, 4.5], [0.6, 1.35, 0]],
  [[1.15, 1.9, 4.2], [0.65, 1.38, 0]],
  [[-0.45, 1.65, 4.6], [0.6, 1.5, 0]],
  [[1.0, 2.2, 3.9], [0.62, 1.42, 0]],
  [[0.1, 1.75, 4.35], [0.5, 1.38, 0]],
];

function CameraRig({ step, animate }: { step: number; animate: boolean }) {
  const goal = useMemo(() => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3(0.6, 1.35, 0) }), []);
  useFrame(({ camera, size, pointer, clock }, delta) => {
    const [position, target] = SHOTS[step]!;
    goal.target.fromArray(target!);
    // Step back on narrow screens so the farmer and the screen both fit.
    const distance = Math.max(1, 1.08 / (size.width / size.height));
    goal.position.fromArray(position!).sub(goal.target).multiplyScalar(distance).add(goal.target);
    if (animate) {
      goal.position.x += pointer.x * 0.18 + Math.sin(clock.elapsedTime * 0.25) * 0.07;
      goal.position.y += pointer.y * 0.1;
    }
    const ease = animate ? 1 - Math.exp(-2.6 * delta) : 1;
    camera.position.lerp(goal.position, ease);
    goal.look.lerp(goal.target, ease);
    camera.lookAt(goal.look);
  });
  return null;
}

const SKIES = { clear: "#cdeafb", rain: "#aab9c9", evening: "#fde8c4" };

export default function FarmScene({ step, text, animate, running }: { step: number; text: ScreenText; animate: boolean; running: boolean }) {
  const rainy = step === 2;
  const sky = rainy ? SKIES.rain : step === 4 ? SKIES.evening : SKIES.clear;
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      frameloop={!running ? "never" : animate ? "always" : "demand"}
      camera={{ position: [0.35, 2.05, 4.5], fov: 38 }}
      style={{ background: `linear-gradient(180deg, ${rainy ? "#7d8fa6" : "#8fd0f5"}, ${sky} 62%)`, touchAction: "pan-y" }}
    >
      <fog attach="fog" args={[sky, 9, 24]} />
      <hemisphereLight args={["#e8f6ff", "#6f5a35", rainy ? 0.9 : 1.15]} />
      <directionalLight
        position={[2.5, 5, 4]}
        intensity={rainy ? 0.8 : 1.9}
        color={step === 4 ? "#ffd9a0" : "#fff6e0"}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0004}
      />
      <CameraRig step={step} animate={animate} />
      <Field cloudy={rainy} animate={animate} />
      <Farmer celebrate={step === 4} animate={animate} />
      <PhoneScreen step={step} text={text} animate={animate} />
      {step === 1 && <Particles kind="coins" animate={animate} />}
      {step === 2 && <Particles kind="rain" animate={animate} />}
      {step === 4 && <Particles kind="confetti" animate={animate} />}
    </Canvas>
  );
}
