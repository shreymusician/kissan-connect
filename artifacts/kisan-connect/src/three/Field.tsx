import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

// A fixed pseudo-random sequence, so the field looks the same on every visit.
const random = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const dummy = new THREE.Object3D();
const ROWS = Array.from({ length: 23 }, (_, i) => (i - 11) * 0.62);

function Crops({ animate }: { animate: boolean }) {
  const stalks = useRef<THREE.InstancedMesh>(null);
  const grains = useRef<THREE.InstancedMesh>(null);
  const plants = useMemo(() => {
    const list: { x: number; z: number; h: number; phase: number }[] = [];
    let seed = 1;
    for (const row of ROWS)
      for (let z = -7.5; z < 2.6; z += 0.34) {
        const x = row + (random(seed++) - 0.5) * 0.12;
        const h = 0.28 + random(seed++) * 0.22;
        // Keep a clearing around the farmer and the floating screen.
        if (Math.abs(x - 0.45) < 1.35 && z > -0.9) continue;
        list.push({ x, z: z + (random(seed++) - 0.5) * 0.1, h: z > 1 ? h * 0.7 : h, phase: random(seed++) * 6 });
      }
    return list;
  }, []);

  const arrange = (time: number) => {
    plants.forEach((p, i) => {
      const sway = Math.sin(time * 1.6 + p.x * 1.3 + p.phase * 0.3) * 0.13;
      dummy.rotation.set(sway * 0.4, p.phase, sway);
      dummy.position.set(p.x, p.h / 2, p.z);
      dummy.scale.set(1, p.h, 1);
      dummy.updateMatrix();
      stalks.current?.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x - sway * p.h * 0.9, p.h, p.z + sway * p.h * 0.35);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      grains.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of [stalks.current, grains.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => arrange(0));
  useFrame(({ clock }) => animate && arrange(clock.elapsedTime));

  return (
    <>
      <instancedMesh ref={stalks} args={[undefined, undefined, plants.length]} frustumCulled={false}>
        <coneGeometry args={[0.085, 1, 5]} />
        <meshStandardMaterial color="#5f9b34" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={grains} args={[undefined, undefined, plants.length]} frustumCulled={false}>
        <capsuleGeometry args={[0.032, 0.09, 3, 7]} />
        <meshStandardMaterial color="#e9bd42" roughness={0.8} />
      </instancedMesh>
    </>
  );
}

function Cloud({ position, color, animate }: { position: [number, number, number]; color: string; animate: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current && animate) ref.current.position.x = position[0] + Math.sin(clock.elapsedTime * 0.12 + position[2]) * 0.8;
  });
  return (
    <group ref={ref} position={position}>
      {[[0, 0, 0, 0.5], [0.5, -0.05, 0, 0.38], [-0.5, -0.08, 0, 0.34], [0.12, 0.22, 0, 0.34]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x!, y!, z!]} scale={[1.2, 0.72, 0.8]}>
          <sphereGeometry args={[r!, 18, 14]} />
          <meshStandardMaterial color={color} roughness={1} fog={false} />
        </mesh>
      ))}
    </group>
  );
}

function Tree({ position, size }: { position: [number, number, number]; size: number }) {
  return (
    <group position={position} scale={size}>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.11, 0.17, 1.2, 9]} />
        <meshStandardMaterial color="#6d4a2c" />
      </mesh>
      {[[0, 1.55, 0, 0.65], [0.45, 1.3, 0.1, 0.42], [-0.45, 1.32, 0, 0.45]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x!, y!, z!]}>
          <icosahedronGeometry args={[r!, 1]} />
          <meshStandardMaterial color={i ? "#3f7f31" : "#4c9139"} flatShading />
        </mesh>
      ))}
    </group>
  );
}

export function Field({ cloudy, animate }: { cloudy: boolean; animate: boolean }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color="#8aab45" roughness={1} />
      </mesh>
      {ROWS.map((x) => (
        <mesh key={x} position={[x, 0.006, -2.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.34, 10.6]} />
          <meshStandardMaterial color="#8b6236" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0.45, 0.012, 0.35]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.35, 1.1, 1]} receiveShadow>
        <circleGeometry args={[1, 40]} />
        <meshStandardMaterial color="#b08555" roughness={1} />
      </mesh>
      <Crops animate={animate} />
      {[[-7, -13, 5.5, "#6f9a48"], [3, -15, 7, "#7da552"], [11, -13, 5, "#638f42"]].map(([x, z, r, c]) => (
        <mesh key={String(x)} position={[x as number, -0.4, z as number]} scale={[1.5, 0.42, 1]}>
          <sphereGeometry args={[r as number, 32, 20]} />
          <meshStandardMaterial color={c as string} roughness={1} />
        </mesh>
      ))}
      <Tree position={[-3.6, 0, -5]} size={1.25} />
      <Tree position={[4.8, 0, -7]} size={1.4} />
      <Tree position={[-5.8, 0, -8]} size={1} />
      <group position={[-3.4, 4.3, -10]} visible={!cloudy}>
        <mesh>
          <sphereGeometry args={[0.6, 28, 28]} />
          <meshBasicMaterial color="#ffd257" fog={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.95, 28, 28]} />
          <meshBasicMaterial color="#ffe9a3" transparent opacity={0.35} fog={false} depthWrite={false} />
        </mesh>
      </group>
      <Cloud position={[-2.6, 3.5, -8]} color={cloudy ? "#8c99ab" : "#ffffff"} animate={animate} />
      <Cloud position={[2.8, 4, -9]} color={cloudy ? "#79869a" : "#ffffff"} animate={animate} />
      <Cloud position={[0.4, 3.2, -7]} color={cloudy ? "#96a2b3" : "#f4fbff"} animate={animate} />
    </group>
  );
}

type Kind = "rain" | "coins" | "confetti";
const CONFETTI = ["#f28c28", "#ffd257", "#4f9a36", "#2f6fb0", "#c8402f"];

/** Rain for the weather step, rising coins for prices, confetti for the happy ending. */
export function Particles({ kind, animate }: { kind: Kind; animate: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = kind === "rain" ? 150 : kind === "confetti" ? 70 : 16;

  const arrange = (time: number) => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      const a = random(i + 3);
      const b = random(i + 71);
      const c = random(i + 193);
      if (kind === "coins") {
        const t = (time * 0.22 + a) % 1;
        dummy.position.set(0.35 + (b - 0.5) * 1.1, 0.5 + t * 2.1, 0.35 + (c - 0.5) * 0.6);
        dummy.rotation.set(Math.PI / 2, 0, time * 2 + a * 6);
        dummy.scale.setScalar(Math.sin(t * Math.PI));
      } else {
        const speed = kind === "rain" ? 1.5 : 0.28;
        const t = (a + time * speed * (0.8 + c * 0.4)) % 1;
        dummy.position.set(-2.4 + b * 5.4, 3.6 - t * 3.5, -2 + c * 3);
        dummy.rotation.set(kind === "rain" ? 0 : time * 3 + a * 9, 0, kind === "rain" ? 0.12 : time * 2 + b * 9);
        dummy.scale.setScalar(1);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (kind === "confetti") mesh.setColorAt(i, new THREE.Color(CONFETTI[i % CONFETTI.length]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  useLayoutEffect(() => arrange(0));
  useFrame(({ clock }) => animate && arrange(clock.elapsedTime));

  return (
    <instancedMesh key={kind} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      {kind === "rain" && <boxGeometry args={[0.008, 0.13, 0.008]} />}
      {kind === "coins" && <cylinderGeometry args={[0.075, 0.075, 0.018, 20]} />}
      {kind === "confetti" && <planeGeometry args={[0.055, 0.085]} />}
      {kind === "rain" && <meshBasicMaterial color="#cfe6ff" transparent opacity={0.8} />}
      {kind === "coins" && <meshStandardMaterial color="#ffc933" metalness={0.5} roughness={0.35} emissive="#6b4a00" />}
      {kind === "confetti" && <meshBasicMaterial side={THREE.DoubleSide} />}
    </instancedMesh>
  );
}
