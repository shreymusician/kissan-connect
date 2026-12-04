import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Head, looksUp, SKIN } from "./Head";
import { checks, loft, ribbon, tube, weave, type Point } from "./shapes";

const KURTA = "#2c679e";
const DHOTI = "#f1e9d8";
const LEATHER = "#4a2d1a";

const SHOULDER = (s: number): Point => [s * 0.185, 1.455, -0.005];
const HOLD = { elbow: [0.295, 1.17, 0.045] as Point, wrist: [0.175, 1.215, 0.265] as Point };
const TAP = { elbow: [-0.3, 1.18, 0.085] as Point, wrist: [-0.105, 1.25, 0.275] as Point };
const CHEER = { elbow: [-0.405, 1.335, 0.075] as Point, wrist: [-0.395, 1.6, 0.17] as Point };

const mid = (a: Point, b: Point, k = 0.5): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const creases = (angle: number, t: number) => 1 + 0.05 * Math.sin(angle * 3 + t * 34) * Math.exp(-(((t - 0.82) / 0.2) ** 2)) + 0.022 * Math.sin(angle * 5 - t * 11);

function armShapes(s: number, pose: { elbow: Point; wrist: Point }) {
  const shoulder = SHOULDER(s);
  return {
    sleeve: tube([shoulder, mid(shoulder, pose.elbow), pose.elbow, mid(pose.elbow, pose.wrist, 0.16)], [0.067, 0.056, 0.05, 0.047], { fold: creases, segments: 36 }),
    cuff: tube([mid(pose.elbow, pose.wrist, 0.1), mid(pose.elbow, pose.wrist, 0.22)], [0.049, 0.048], { segments: 8, fold: (a, t) => 1 + 0.06 * Math.sin(t * 19 + a * 2) }),
    forearm: tube([mid(pose.elbow, pose.wrist, 0.02), mid(pose.elbow, pose.wrist, 0.35), mid(pose.elbow, pose.wrist, 0.75), pose.wrist], [0.038, 0.042, 0.029, 0.025]),
  };
}

/** One mesh that can bend from the first pose into the second. */
function bendable(from: THREE.BufferGeometry, to: THREE.BufferGeometry, material: THREE.Material) {
  from.morphAttributes.position = [to.getAttribute("position") as THREE.BufferAttribute];
  from.morphAttributes.normal = [to.getAttribute("normal") as THREE.BufferAttribute];
  const mesh = new THREE.Mesh(from, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

const Skin = () => <meshStandardMaterial color={SKIN} roughness={0.66} />;

/** A hand drawn around the wrist, fingers reaching along +y. */
function Hand({ shape }: { shape: "hold" | "point" | "thumb" }) {
  const parts = useMemo(() => {
    const palm = tube(
      [
        [0, 0, 0],
        [0, 0.03, 0.002],
        [0, 0.058, 0],
      ],
      [0.024, 0.031, 0.027],
      { around: 24, fold: (a) => 1 - 0.42 * Math.abs(Math.sin(a)) },
    );
    const finger = (x: number, i: number): Point[] => {
      if (shape === "thumb") {
        const y = 0.016 + i * 0.0165;
        return [
          [-0.012, y + 0.008, 0.012],
          [0.02, y + 0.008, 0.022],
          [0.033, y + 0.006, -0.002],
          [0.008, y + 0.004, -0.016],
        ];
      }
      const straight = shape === "point" && i === 0;
      const reach = straight ? 0.062 : shape === "point" ? 0.026 : 0.046;
      const curl = straight ? 0.006 : shape === "point" ? 0.034 : 0.03;
      return [
        [x, 0.052, 0],
        [x * 1.08, 0.052 + reach * 0.62, 0.006 + curl * 0.2],
        [x * 1.12, 0.052 + reach, 0.006 + curl],
      ];
    };
    const fingers = [-0.023, -0.0077, 0.0077, 0.023].map((x, i) => tube(finger(x, i), [0.0086, 0.0078, 0.0064], { segments: 16, around: 10 }));
    const thumb = tube(
      shape === "thumb"
        ? [
            [-0.016, 0.03, 0.006],
            [-0.044, 0.052, 0.006],
            [-0.07, 0.056, 0.004],
          ]
        : [
            [-0.02, 0.018, 0.004],
            [-0.043, 0.046, 0.018],
            [-0.036, 0.074, 0.028],
          ],
      [0.0125, 0.0105, 0.0082],
      { segments: 16, around: 12 },
    );
    return [palm, thumb, ...fingers];
  }, [shape]);
  return (
    <>
      {parts.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow>
          <Skin />
        </mesh>
      ))}
    </>
  );
}

/** The free arm: taps the phone, or rises into a thumbs-up when celebrating. */
function FreeArm({ celebrate, animate, cloth }: { celebrate: boolean; animate: boolean; cloth: THREE.Texture }) {
  const meshes = useMemo(() => {
    const a = armShapes(-1, TAP);
    const b = armShapes(-1, CHEER);
    const kurta = new THREE.MeshStandardMaterial({ color: KURTA, map: cloth, bumpMap: cloth, bumpScale: 0.7, roughness: 0.92 });
    const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.66 });
    return [bendable(a.sleeve, b.sleeve, kurta), bendable(a.cuff, b.cuff, kurta), bendable(a.forearm, b.forearm, skin)];
  }, [cloth]);
  const wrist = useRef<THREE.Group>(null);
  const pointing = useRef<THREE.Group>(null);
  const thumbs = useRef<THREE.Group>(null);
  const mix = useRef(celebrate ? 1 : 0);
  const turn = useMemo(
    () => ({
      tap: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0.2, -1.05)),
      cheer: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0.25, -0.12)),
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const goal = celebrate ? 1 : 0;
    mix.current = animate ? THREE.MathUtils.damp(mix.current, goal, 4, delta) : goal;
    const m = mix.current;
    for (const mesh of meshes) mesh.morphTargetInfluences![0] = m;
    if (!wrist.current || !pointing.current || !thumbs.current) return;
    const time = animate ? clock.elapsedTime : 0;
    wrist.current.position.set(...mid(TAP.wrist, CHEER.wrist, m));
    wrist.current.position.y += Math.sin(time * 5) * 0.006 * (1 - m);
    wrist.current.quaternion.slerpQuaternions(turn.tap, turn.cheer, m);
    pointing.current.visible = m < 0.5;
    thumbs.current.visible = m >= 0.5;
  });

  return (
    <>
      {meshes.map((mesh, i) => (
        <primitive key={i} object={mesh} />
      ))}
      <group ref={wrist}>
        <group ref={pointing}>
          <Hand shape="point" />
        </group>
        <group ref={thumbs} rotation={[0, 0, -1.5]}>
          <Hand shape="thumb" />
        </group>
      </group>
    </>
  );
}

function Leg({ s, cloth }: { s: number; cloth: THREE.Texture }) {
  const parts = useMemo(
    () => ({
      dhoti: tube(
        [
          [s * 0.075, 0.97, 0],
          [s * 0.105, 0.72, 0.012],
          [s * 0.118, 0.52, 0.025],
          [s * 0.128, 0.31, 0.005],
          [s * 0.132, 0.19, 0],
        ],
        [0.07, 0.096, 0.086, 0.064, 0.044],
        { segments: 60, around: 72, fold: (a, t) => 1 + 0.075 * Math.sin(a * 7 + Math.sin(t * 8) * 1.8) * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.035 * Math.sin(t * 31 + a * 3) * t * t },
      ),
      hem: tube(
        [
          [s * 0.132, 0.196, 0],
          [s * 0.132, 0.186, 0],
        ],
        [0.047],
        { segments: 4 },
      ),
      shin: tube(
        [
          [s * 0.13, 0.3, 0],
          [s * 0.14, 0.16, -0.004],
          [s * 0.143, 0.075, 0],
        ],
        [0.048, 0.031, 0.033],
      ),
      foot: tube(
        [
          [s * 0.142, 0.062, -0.025],
          [s * 0.148, 0.052, 0.035],
          [s * 0.154, 0.043, 0.098],
        ],
        [0.037, 0.039, 0.033],
        { around: 24 },
      ),
      strap: tube(
        [
          [s * 0.106, 0.042, 0.05],
          [s * 0.126, 0.092, 0.058],
          [s * 0.17, 0.09, 0.06],
          [s * 0.194, 0.042, 0.055],
        ],
        [0.01],
        { segments: 24, around: 10 },
      ),
    }),
    [s],
  );
  return (
    <group>
      <mesh geometry={parts.dhoti} castShadow>
        <meshStandardMaterial color={DHOTI} bumpMap={cloth} bumpScale={0.35} roughness={0.95} />
      </mesh>
      <mesh geometry={parts.hem} castShadow>
        <meshStandardMaterial color="#b98a3e" roughness={0.8} />
      </mesh>
      {[parts.shin, parts.foot].map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow>
          <Skin />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[s * (0.126 + i * 0.0155), 0.035 - i * 0.0008, 0.132 - i * 0.006]} scale={[1, 0.85, 1.35]} castShadow>
          <sphereGeometry args={[(i === 0 ? 0.0115 : 0.0088) - i * 0.0004, 12, 10]} />
          <Skin />
        </mesh>
      ))}
      <RoundedBox args={[0.108, 0.026, 0.235]} radius={0.012} position={[s * 0.152, 0.014, 0.043]} rotation={[0, s * 0.07, 0]} castShadow>
        <meshStandardMaterial color={LEATHER} roughness={0.7} />
      </RoundedBox>
      <mesh geometry={parts.strap} castShadow>
        <meshStandardMaterial color={LEATHER} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Torso({ cloth, towel }: { cloth: THREE.Texture; towel: THREE.Texture }) {
  const parts = useMemo(() => {
    const kurta = loft(
      [
        [0.745, 0.222, 0.152, 0],
        [0.84, 0.205, 0.14, 0],
        [0.99, 0.158, 0.108, 0],
        [1.14, 0.164, 0.113, 0.004],
        [1.31, 0.197, 0.13, 0.006],
        [1.42, 0.212, 0.118, -0.002],
        [1.49, 0.188, 0.1, -0.008],
        [1.535, 0.1, 0.076, -0.008],
        [1.56, 0.055, 0.056, -0.004],
      ],
      {
        around: 96,
        steps: 10,
        fold: (a, y) =>
          1 +
          0.045 * Math.sin(a * 11 + Math.sin(y * 9) * 1.4) * THREE.MathUtils.smoothstep(1 - y, -0.02, 0.25) +
          0.016 * Math.sin(y * 88 + Math.sin(a * 2) * 4) * Math.exp(-(((y - 1.08) / 0.11) ** 2)) +
          0.008 * Math.sin(a * 6 + y * 23),
      },
    );
    const waist = loft([
      [0.74, 0.12, 0.08],
      [0.85, 0.15, 0.098],
      [0.99, 0.14, 0.094],
    ]);
    const placket = ribbon(
      [
        [0, 1.545, 0.058],
        [0, 1.45, 0.119],
        [0, 1.31, 0.14],
        [0, 1.18, 0.123],
      ],
      () => 0.034,
    );
    const collar = tube(
      Array.from({ length: 13 }, (_, i): Point => {
        const a = 0.28 + (i / 12) * (Math.PI * 2 - 0.56);
        return [Math.sin(a) * 0.058, 1.558 - Math.cos(a) * 0.012, Math.cos(a) * 0.058 - 0.004];
      }),
      [0.009],
      { segments: 48, around: 10 },
    );
    const neck = tube(
      [
        [0, 1.5, -0.012],
        [0, 1.575, -0.004],
        [0, 1.66, 0.004],
      ],
      [0.056, 0.047, 0.05],
      { around: 32 },
    );
    const scarf = ribbon(
      [
        [-0.105, 0.93, 0.152],
        [-0.125, 1.12, 0.145],
        [-0.135, 1.33, 0.158],
        [-0.145, 1.47, 0.115],
        [-0.15, 1.535, -0.005],
        [-0.14, 1.45, -0.125],
        [-0.12, 1.2, -0.15],
      ],
      (t) => 0.085 + 0.02 * Math.sin(t * Math.PI * 3),
      { segments: 70, wave: 0.006 },
    );
    // The gathered front fold of the dhoti, edged with a woven border.
    const drape = (width: number, lift: number) =>
      ribbon(
        [
          [0, 0.82, 0.1 + lift],
          [0.008, 0.62, 0.108 + lift],
          [0.015, 0.44, 0.09 + lift],
          [0.02, 0.3, 0.062 + lift],
        ],
        (t) => width * (1 - t * 0.45),
        { segments: 30, wave: 0.007 },
      );
    return { kurta, waist, placket, collar, neck, scarf, drape: drape(0.115, 0), border: drape(0.022, 0.011) };
  }, []);
  const fabric = <meshStandardMaterial color={KURTA} map={cloth} bumpMap={cloth} bumpScale={0.7} roughness={0.92} side={THREE.DoubleSide} />;
  return (
    <>
      <mesh geometry={parts.waist} castShadow>
        <meshStandardMaterial color={DHOTI} roughness={0.95} />
      </mesh>
      <mesh geometry={parts.drape} castShadow>
        <meshStandardMaterial color={DHOTI} bumpMap={cloth} bumpScale={0.35} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={parts.border}>
        <meshStandardMaterial color="#b98a3e" roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={parts.kurta} castShadow receiveShadow>
        {fabric}
      </mesh>
      <mesh geometry={parts.placket}>
        <meshStandardMaterial color="#255a8c" map={cloth} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={parts.collar} castShadow>
        <meshStandardMaterial color="#255a8c" map={cloth} roughness={0.9} />
      </mesh>
      {[1.47, 1.39, 1.31, 1.23].map((y, i) => (
        <mesh key={y} position={[0, y, [0.109, 0.136, 0.142, 0.132][i]!]} scale={[1, 1, 0.5]}>
          <sphereGeometry args={[0.0075, 14, 12]} />
          <meshStandardMaterial color="#e8d5a4" roughness={0.35} />
        </mesh>
      ))}
      <mesh geometry={parts.neck} castShadow receiveShadow>
        <Skin />
      </mesh>
      <mesh geometry={parts.scarf} castShadow receiveShadow>
        <meshStandardMaterial map={towel} bumpMap={towel} bumpScale={0.6} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

export function Farmer({ celebrate, animate }: { celebrate: boolean; animate: boolean }) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const textures = useMemo(() => ({ cloth: weave([3, 3]), turban: weave([6, 2]), towel: checks([1, 6]) }), []);
  const arm = useMemo(() => armShapes(1, HOLD), []);

  useFrame(({ clock }, delta) => {
    if (!body.current || !head.current) return;
    const time = animate ? clock.elapsedTime : 0;
    const hop = celebrate && animate ? Math.abs(Math.sin(time * 3.2)) * 0.022 : 0;
    body.current.position.y = hop + Math.sin(time * 1.7) * 0.004;
    // Reads the phone, then lifts the face to smile at the viewer.
    const looking = celebrate || !animate || looksUp(time);
    const tilt = looking ? 0.02 : 0.24;
    head.current.rotation.x = animate ? THREE.MathUtils.damp(head.current.rotation.x, tilt, 3.5, delta) : tilt;
    head.current.rotation.y = animate ? THREE.MathUtils.damp(head.current.rotation.y, looking ? -0.04 : 0.13, 3.5, delta) : -0.04;
    head.current.rotation.z = Math.sin(time * 0.9) * 0.025;
  });

  return (
    <group rotation={[0, 0.1, 0]} scale={1.06}>
      <Leg s={-1} cloth={textures.cloth} />
      <Leg s={1} cloth={textures.cloth} />
      <group ref={body}>
        <Torso cloth={textures.cloth} towel={textures.towel} />
        <group position={[0, 1.58, 0]} ref={head}>
          <group position={[0, 0.177, 0.012]} scale={1.15}>
            <Head happy={celebrate} animate={animate} cloth={textures.turban} />
          </group>
        </group>

        {/* arm holding the phone */}
        {[arm.sleeve, arm.cuff].map((geometry, i) => (
          <mesh key={i} geometry={geometry} castShadow receiveShadow>
            <meshStandardMaterial color={KURTA} map={textures.cloth} bumpMap={textures.cloth} bumpScale={0.7} roughness={0.92} />
          </mesh>
        ))}
        <mesh geometry={arm.forearm} castShadow>
          <Skin />
        </mesh>
        <group position={HOLD.wrist} rotation={[-0.15, -0.35, 1.2]}>
          <Hand shape="hold" />
        </group>
        <group position={[0.09, 1.27, 0.31]} rotation={[-0.5, -0.12, -0.1]}>
          <RoundedBox args={[0.108, 0.208, 0.016]} radius={0.007} castShadow>
            <meshStandardMaterial color="#10161d" roughness={0.28} metalness={0.65} />
          </RoundedBox>
          <mesh position={[0, 0, -0.0092]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.096, 0.19]} />
            <meshBasicMaterial color="#d6f4ff" />
          </mesh>
          <mesh position={[0.028, 0.072, 0.0095]}>
            <circleGeometry args={[0.012, 20]} />
            <meshStandardMaterial color="#39495a" roughness={0.15} metalness={0.8} />
          </mesh>
        </group>
        <pointLight position={[0.06, 1.42, 0.27]} color="#bfeaff" intensity={0.1} distance={0.8} />
        <FreeArm celebrate={celebrate} animate={animate} cloth={textures.cloth} />
      </group>
    </group>
  );
}
