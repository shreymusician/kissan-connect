import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { loft, random, ribbon, speckle, tube, type Point } from "./shapes";

const dummy = new THREE.Object3D();
const SPACING = 0.52;

/** The bare patch where the farmer stands, with room for the floating screen. */
const clearing = (x: number, z: number) => Math.hypot((x - 0.55) / 1.55, (z - 0.25) / 1.15);

/** Gives every vertex of a shape a colour that changes with height. */
function tint(geometry: THREE.BufferGeometry, low: string, high: string, top: number) {
  const position = geometry.getAttribute("position");
  const a = new THREE.Color(low);
  const b = new THREE.Color(high);
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const c = a.clone().lerp(b, THREE.MathUtils.clamp(position.getY(i) / top, 0, 1));
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** One tuft of wheat: bent leaves and a few heavy ears. */
function wheatTuft() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const lean = 0.07 + random(i + 1) * 0.13;
    const h = 0.24 + random(i + 20) * 0.22;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const blade = ribbon(
      [
        [dx * 0.015, 0, dz * 0.015],
        [dx * lean * 0.35, h * 0.65, dz * lean * 0.35],
        [dx * lean, h, dz * lean],
        [dx * lean * 1.45, h * 0.86, dz * lean * 1.45],
      ],
      (t) => 0.017 * (1 - t * t) + 0.001,
      { segments: 4, columns: 2, side: [-dz, 0, dx] },
    );
    parts.push(tint(blade, "#2e5a1e", "#9db340", 0.42));
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9 + 0.7;
    const out = 0.025 + random(i + 40) * 0.07;
    const h = 0.4 + random(i + 60) * 0.16;
    const x = Math.cos(a) * out;
    const z = Math.sin(a) * out;
    const stem = ribbon(
      [
        [x * 0.2, 0, z * 0.2],
        [x * 0.6, h * 0.6, z * 0.6],
        [x, h, z],
      ],
      () => 0.0065,
      { segments: 3, columns: 1 },
    );
    parts.push(tint(stem, "#4c7424", "#c8ac45", h));
    const ear = tube(
      [
        [x, h - 0.008, z],
        [x * 1.12, h + 0.045, z * 1.12],
        [x * 1.3, h + 0.092, z * 1.3],
      ],
      [0.007, 0.014, 0.004],
      { segments: 4, around: 5, fold: (_, t) => 1 + 0.3 * Math.sin(t * 22) },
    );
    parts.push(tint(ear, "#b48a2c", "#f4d368", h + 0.09));
  }
  return mergeGeometries(parts)!;
}

function Wheat({ animate, dense }: { animate: boolean; dense: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const time = useMemo(() => ({ value: 0 }), []);
  const geometry = useMemo(wheatTuft, []);
  const material = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    // The wind is applied on the graphics card, so thousands of tufts can sway cheaply.
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        float gust = sin(uTime * 1.5 + root.x * 1.2 + root.z * 0.8) + 0.45 * sin(uTime * 3.1 + root.x * 2.7);
        float bend = position.y * position.y * 0.2;
        transformed.x += gust * bend;
        transformed.z += gust * bend * 0.45;`,
      );
    };
    return m;
  }, [time]);
  const plants = useMemo(() => {
    const list: { x: number; z: number; size: number; turn: number; shade: number }[] = [];
    const gap = dense ? 0.24 : 0.34;
    let seed = 100;
    for (let row = -15; row <= 15; row++)
      // Tufts thin out in the distance, where the haze hides the gaps.
      for (let z = -10; z < 2.9; z += z < -4.5 ? gap * 1.7 : gap) {
        const x = row * SPACING + (random(seed++) - 0.5) * 0.16;
        const zz = z + (random(seed++) - 0.5) * 0.14;
        const size = 0.72 + random(seed++) * 0.45;
        const shade = random(seed++);
        if (clearing(x, zz) < 1 || (zz > 1.2 && Math.abs(x - 0.5) < 1.9)) continue;
        list.push({ x, z: zz, size: zz > 1 ? size * 0.82 : size, turn: random(seed++) * 6.3, shade });
      }
    return list;
  }, [dense]);

  useLayoutEffect(() => {
    const m = mesh.current!;
    const color = new THREE.Color();
    plants.forEach((p, i) => {
      dummy.position.set(p.x, 0.015, p.z);
      dummy.rotation.set(0, p.turn, 0);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, color.setRGB(0.86 + p.shade * 0.3, 0.9 + p.shade * 0.16, 0.85));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [plants]);

  useFrame(({ clock }) => {
    if (animate) time.value = clock.elapsedTime;
  });

  return <instancedMesh key={plants.length} ref={mesh} args={[geometry, material, plants.length]} frustumCulled={false} />;
}

function Ground() {
  const parts = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(70, 70, 300, 120);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.getAttribute("position") as THREE.BufferAttribute;
    const soil = new THREE.Color("#7a5230");
    const dry = new THREE.Color("#b58c5c");
    const grass = new THREE.Color("#66822f");
    const colors: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const open = THREE.MathUtils.smoothstep(clearing(x, z), 0.72, 1.15);
      const ridge = Math.cos((x / SPACING) * Math.PI * 2);
      const far = THREE.MathUtils.smoothstep(Math.max(-z - 9, Math.abs(x) - 8), 0, 3);
      const rough = random(i) * 0.012;
      position.setY(i, open * (1 - far) * ((ridge + 1) * 0.022 + rough) - (1 - open) * 0.003);
      const furrow = soil.clone().lerp(grass, Math.max(0, ridge) * 0.3);
      const c = dry.clone().lerp(furrow, open).lerp(grass, far);
      c.offsetHSL(0, 0, (random(i + 31) - 0.5) * 0.05);
      colors.push(c.r, c.g, c.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return { geometry, grain: speckle([34, 34]) };
  }, []);
  return (
    <mesh geometry={parts.geometry} receiveShadow>
      <meshLambertMaterial vertexColors map={parts.grain} />
    </mesh>
  );
}

function Pebbles() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    for (let i = 0; i < 110; i++) {
      const a = random(i + 500) * Math.PI * 2;
      const r = 0.25 + random(i + 900) * 0.85;
      dummy.position.set(0.55 + Math.cos(a) * r * 1.5, 0.004, 0.25 + Math.sin(a) * r * 1.1);
      dummy.rotation.set(random(i) * 3, random(i + 1) * 3, 0);
      dummy.scale.set(1, 0.55, 1).multiplyScalar(0.007 + random(i + 7) ** 3 * 0.026);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    }
    mesh.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 110]} receiveShadow castShadow>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#9a7a58" roughness={1} flatShading />
    </instancedMesh>
  );
}

const LEAVES = 700;

/** A shady tree built from hundreds of single leaves. */
function Tree({ position, size, seed }: { position: Point; size: number; seed: number }) {
  const leaves = useRef<THREE.InstancedMesh>(null);
  const trunk = useMemo(() => {
    const wood = [
      tube([[0, 0, 0], [0.04, 0.6, 0], [-0.02, 1.15, 0.02]], [0.2, 0.13, 0.1], { fold: (a, t) => 1 + 0.18 * Math.sin(a * 5 + t * 9) }),
      tube([[0, 0.95, 0], [0.35, 1.4, 0.05], [0.75, 1.75, 0]], [0.08, 0.05, 0.025]),
      tube([[0, 1, 0], [-0.35, 1.45, 0], [-0.7, 1.7, 0.1]], [0.08, 0.05, 0.025]),
      tube([[0, 1.1, 0], [0.02, 1.6, -0.1], [0.1, 2.05, 0]], [0.07, 0.04, 0.02]),
    ];
    return mergeGeometries(wood)!;
  }, []);
  const leaf = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.085);
    shape.quadraticCurveTo(0.062, -0.01, 0, 0.095);
    shape.quadraticCurveTo(-0.062, -0.01, 0, -0.085);
    return new THREE.ShapeGeometry(shape, 3);
  }, []);
  useLayoutEffect(() => {
    const clumps = [[0, 2.15, 0, 0.62], [0.78, 1.82, 0, 0.46], [-0.74, 1.78, 0.1, 0.48], [0.38, 2.45, -0.1, 0.4], [-0.36, 2.35, 0, 0.42], [0.12, 1.65, 0.25, 0.36]];
    const color = new THREE.Color();
    for (let i = 0; i < LEAVES; i++) {
      const [x, y, z, r] = clumps[i % clumps.length]!;
      const a = random(seed + i) * Math.PI * 2;
      const up = random(seed + i + 3000) * 2 - 1;
      const out = r! * (0.5 + 0.55 * random(seed + i + 6000));
      const flat = Math.sqrt(1 - up * up);
      dummy.position.set(x! + Math.cos(a) * flat * out, y! + up * out * 0.72, z! + Math.sin(a) * flat * out);
      dummy.rotation.set(random(i) * 6, random(i + 1) * 6, random(i + 2) * 6);
      dummy.scale.setScalar(1.15 + random(i + 8) * 0.8);
      dummy.updateMatrix();
      leaves.current!.setMatrixAt(i, dummy.matrix);
      leaves.current!.setColorAt(i, color.setHSL(0.26 + random(i + 50) * 0.06, 0.5, 0.17 + (up + 1) * 0.07 + random(i + 80) * 0.05));
    }
    leaves.current!.instanceMatrix.needsUpdate = true;
    leaves.current!.instanceColor!.needsUpdate = true;
  }, [seed]);
  return (
    <group position={position} scale={size}>
      <mesh geometry={trunk}>
        <meshStandardMaterial color="#5c4029" roughness={1} />
      </mesh>
      <instancedMesh ref={leaves} args={[leaf, undefined, LEAVES]} frustumCulled={false}>
        <meshLambertMaterial side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}

function Palm({ position, size, lean, animate }: { position: Point; size: number; lean: number; animate: boolean }) {
  const crown = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const trunk = tube([[0, 0, 0], [lean * 0.25, 1.1, 0], [lean * 0.7, 2.1, 0], [lean, 3, 0]], [0.13, 0.095, 0.08, 0.065], {
      segments: 60,
      fold: (_, t) => 1 + 0.09 * Math.abs(Math.sin(t * 75)),
    });
    const fronds = Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2 + random(i) * 0.4;
      const reach = 1 + random(i + 5) * 0.35;
      const rise = 0.15 + random(i + 9) * 0.5;
      const x = Math.cos(a);
      const z = Math.sin(a);
      return ribbon(
        [
          [0, 0, 0],
          [x * reach * 0.38, rise * 0.85, z * reach * 0.38],
          [x * reach * 0.75, rise * 0.7, z * reach * 0.75],
          [x * reach, rise - 0.55, z * reach],
        ],
        // Alternating width gives the frond its separate leaflets.
        (t) => (0.34 * Math.sin(Math.PI * Math.min(0.97, t * 0.9 + 0.06))) * (Math.floor(t * 44) % 2 ? 1 : 0.25),
        { segments: 44, side: [-z, 0, x] },
      );
    });
    return { trunk, fronds: mergeGeometries(fronds)! };
  }, [lean]);
  useFrame(({ clock }) => {
    if (crown.current && animate) crown.current.rotation.z = Math.sin(clock.elapsedTime * 0.8 + position[0]) * 0.035;
  });
  return (
    <group position={position} scale={size}>
      <mesh geometry={parts.trunk}>
        <meshStandardMaterial color="#75593c" roughness={1} />
      </mesh>
      <group ref={crown} position={[lean, 3, 0]}>
        <mesh geometry={parts.fronds}>
          <meshStandardMaterial color="#39702a" side={THREE.DoubleSide} roughness={0.8} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.6) * 0.1, -0.09, Math.sin(i * 1.6) * 0.1]}>
            <sphereGeometry args={[0.085, 14, 12]} />
            <meshStandardMaterial color="#7d7a2c" roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function ridge(width: number, height: number, seed: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -1);
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const y = height * (0.62 + 0.24 * Math.sin(t * 9 + seed) + 0.12 * Math.sin(t * 23 + seed * 3) + 0.025 * random(i + seed * 100));
    shape.lineTo(-width / 2 + t * width, y);
  }
  shape.lineTo(width / 2, -1);
  return new THREE.ShapeGeometry(shape);
}

function Horizon() {
  const hills = useMemo(
    () => [
      { z: -17, color: "#4d6b34", geometry: ridge(60, 1.5, 2) },
      { z: -23, color: "#52735a", geometry: ridge(74, 2.9, 5) },
      { z: -31, color: "#5d7f8c", geometry: ridge(96, 4.9, 9) },
    ],
    [],
  );
  return (
    <>
      {hills.map((h) => (
        <mesh key={h.z} geometry={h.geometry} position={[0, -0.1, h.z]}>
          <meshBasicMaterial color={h.color} />
        </mesh>
      ))}
    </>
  );
}

/** A thatched farm shed in the distance. */
function Hut() {
  const roof = useMemo(
    () =>
      loft(
        [
          [0.72, 0.82, 0.7],
          [1.05, 0.52, 0.45],
          [1.38, 0.2, 0.18],
          [1.5, 0.01, 0.01],
        ],
        { around: 120, fold: (a, y) => 1 + 0.035 * Math.sin(a * 47) + 0.03 * Math.sin(y * 40) },
      ),
    [],
  );
  return (
    <group position={[4.9, 0, -9.4]} rotation={[0, -0.4, 0]}>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.58, 0.62, 0.8, 24]} />
        <meshStandardMaterial color="#c98f62" roughness={1} />
      </mesh>
      <mesh geometry={roof}>
        <meshStandardMaterial color="#a8843f" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.27, 0.605]}>
        <planeGeometry args={[0.27, 0.54]} />
        <meshStandardMaterial color="#452c1a" roughness={1} />
      </mesh>
    </group>
  );
}

function Birds({ animate }: { animate: boolean }) {
  const flock = useRef<THREE.Group>(null);
  const wing = useMemo(() => ribbon([[0, 0, 0], [0.06, 0.012, -0.008], [0.13, 0, -0.035]], (t) => 0.034 * (1 - t) + 0.003, { segments: 6, side: [0, 0, 1] }), []);
  useFrame(({ clock }) => {
    const time = animate ? clock.elapsedTime : 3;
    flock.current?.children.forEach((bird, i) => {
      const t = (time * 0.022 + i * 0.047) % 1;
      bird.position.set(-9 + t * 18, 3.35 + Math.sin(i * 7) * 0.28 + Math.sin(time + i) * 0.07, -10 - (i % 3));
      const flap = Math.sin(time * 7 + i * 2) * 0.55;
      bird.children[0]!.rotation.z = flap;
      bird.children[1]!.rotation.z = -flap;
    });
  });
  return (
    <group ref={flock}>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i}>
          {[1, -1].map((s) => (
            <group key={s}>
              <mesh geometry={wing} scale={[s, 1, 1]}>
                <meshBasicMaterial color="#27333d" side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Seeds and dust catching the light. */
function Motes({ animate }: { animate: boolean }) {
  const points = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const list = new Float32Array(150 * 3);
    for (let i = 0; i < 150; i++) list.set([-3 + random(i + 1) * 7, 0.2 + random(i + 200) * 2.4, -3.5 + random(i + 400) * 5], i * 3);
    return list;
  }, []);
  useFrame(({ clock }) => {
    if (!points.current || !animate) return;
    points.current.position.set(Math.sin(clock.elapsedTime * 0.17) * 0.3, Math.sin(clock.elapsedTime * 0.31) * 0.09, 0);
  });
  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffe9a8" size={0.014} transparent opacity={0.75} depthWrite={false} />
    </points>
  );
}

export function Field({ animate, dense }: { animate: boolean; dense: boolean }) {
  return (
    <group>
      <Ground />
      <Pebbles />
      <Wheat animate={animate} dense={dense} />
      <Horizon />
      <Tree position={[-4.4, 0, -7.6]} size={1.15} seed={11} />
      <Tree position={[7.4, 0, -11.5]} size={1.3} seed={47} />
      <Palm position={[-2.6, 0, -10.5]} size={1.05} lean={0.35} animate={animate} />
      <Palm position={[-3.5, 0, -11]} size={0.88} lean={-0.3} animate={animate} />
      <Palm position={[3.5, 0, -11.5]} size={1.15} lean={-0.4} animate={animate} />
      <Palm position={[8.8, 0, -9]} size={0.95} lean={0.4} animate={animate} />
      <Hut />
      <Birds animate={animate} />
      <Motes animate={animate} />
    </group>
  );
}

type Kind = "rain" | "coins" | "confetti";
const CONFETTI = ["#f28c28", "#ffd257", "#4f9a36", "#2f6fb0", "#c8402f"];

/** Rain for the weather step, rising coins for prices, confetti for the happy ending. */
export function Particles({ kind, animate }: { kind: Kind; animate: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = kind === "rain" ? 420 : kind === "confetti" ? 80 : 18;

  const arrange = (time: number) => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      const a = random(i + 3);
      const b = random(i + 71);
      const c = random(i + 193);
      if (kind === "coins") {
        const t = (time * 0.2 + a) % 1;
        dummy.position.set(0.5 + (b - 0.5) * 1.1, 0.45 + t * 1.9, 0.3 + (c - 0.5) * 0.6);
        dummy.rotation.set(Math.PI / 2, 0, time * 2 + a * 6);
        dummy.scale.setScalar(Math.sin(t * Math.PI));
      } else {
        const speed = kind === "rain" ? 1.6 : 0.26;
        const t = (a + time * speed * (0.8 + c * 0.4)) % 1;
        dummy.position.set(-3.4 + b * 7.6, 3.8 - t * 3.8, -3.5 + c * 5.4);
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
      {kind === "rain" && <boxGeometry args={[0.0035, 0.12, 0.0035]} />}
      {kind === "coins" && <cylinderGeometry args={[0.06, 0.06, 0.013, 28]} />}
      {kind === "confetti" && <planeGeometry args={[0.042, 0.065]} />}
      {kind === "rain" && <meshBasicMaterial color="#e1efff" transparent opacity={0.6} depthWrite={false} />}
      {kind === "coins" && <meshStandardMaterial color="#ffc43d" metalness={0.75} roughness={0.25} emissive="#7a5200" />}
      {kind === "confetti" && <meshBasicMaterial side={THREE.DoubleSide} />}
    </instancedMesh>
  );
}
