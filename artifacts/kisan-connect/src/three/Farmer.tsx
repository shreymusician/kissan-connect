import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

const SKIN = "#bd7c53";
const KURTA = "#2f6fb0";
const CLOTH = "#f6f1e4";
const HAIR = "#2a1b14";
const TURBAN = "#f28c28";

const Mat = ({ color }: { color: string }) => <meshStandardMaterial color={color} roughness={0.8} />;

const UP = new THREE.Vector3(0, 1, 0);

/** Stretches a unit cylinder between two points. */
function place(mesh: THREE.Object3D | null, from: THREE.Vector3, to: THREE.Vector3) {
  if (!mesh) return;
  const direction = to.clone().sub(from);
  mesh.position.copy(from).addScaledVector(direction, 0.5);
  mesh.scale.y = direction.length();
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
}

type Point = [number, number, number];
const v = (p: Point) => new THREE.Vector3(...p);

function Segment({ meshRef, radius, color }: { meshRef: RefObject<THREE.Mesh | null>; radius: [number, number]; color: string }) {
  return (
    <mesh ref={meshRef} castShadow>
      <cylinderGeometry args={[radius[1], radius[0], 1, 14]} />
      <Mat color={color} />
    </mesh>
  );
}

function StaticLimb({ from, to, radius, color }: { from: Point; to: Point; radius: [number, number]; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  return (
    <mesh
      ref={(mesh) => {
        ref.current = mesh;
        place(mesh, v(from), v(to));
      }}
      castShadow
    >
      <cylinderGeometry args={[radius[1], radius[0], 1, 14]} />
      <Mat color={color} />
    </mesh>
  );
}

const Joint = ({ at, r, color }: { at: Point; r: number; color: string }) => (
  <mesh position={at} castShadow>
    <sphereGeometry args={[r, 16, 16]} />
    <Mat color={color} />
  </mesh>
);

const RIGHT_SHOULDER = v([-0.27, 1.5, 0]);
const TAP = { elbow: v([-0.39, 1.18, 0.12]), hand: v([-0.04, 1.31, 0.4]) };
const CHEER = { elbow: v([-0.6, 1.5, 0.08]), hand: v([-0.62, 1.88, 0.2]) };

/** The free arm: taps the phone, or rises into a thumbs-up when celebrating. */
function WavingArm({ celebrate, animate }: { celebrate: boolean; animate: boolean }) {
  const upper = useRef<THREE.Mesh>(null);
  const fore = useRef<THREE.Mesh>(null);
  const elbow = useRef<THREE.Mesh>(null);
  const hand = useRef<THREE.Group>(null);
  const thumb = useRef<THREE.Mesh>(null);
  const mix = useRef(celebrate ? 1 : 0);
  const points = useMemo(() => ({ elbow: new THREE.Vector3(), hand: new THREE.Vector3() }), []);

  useFrame(({ clock }, delta) => {
    mix.current = animate ? THREE.MathUtils.damp(mix.current, celebrate ? 1 : 0, 4, delta) : celebrate ? 1 : 0;
    const time = animate ? clock.elapsedTime : 0;
    points.elbow.lerpVectors(TAP.elbow, CHEER.elbow, mix.current);
    points.hand.lerpVectors(TAP.hand, CHEER.hand, mix.current);
    points.hand.y += Math.sin(time * (celebrate ? 7 : 5)) * (celebrate ? 0.035 : 0.012);
    place(upper.current, RIGHT_SHOULDER, points.elbow);
    place(fore.current, points.elbow, points.hand);
    elbow.current?.position.copy(points.elbow);
    hand.current?.position.copy(points.hand);
    thumb.current?.scale.setScalar(mix.current);
  });

  return (
    <>
      <Segment meshRef={upper} radius={[0.095, 0.075]} color={KURTA} />
      <Segment meshRef={fore} radius={[0.062, 0.048]} color={SKIN} />
      <mesh ref={elbow} castShadow>
        <sphereGeometry args={[0.076, 16, 16]} />
        <Mat color={KURTA} />
      </mesh>
      <group ref={hand}>
        <Joint at={[0, 0, 0]} r={0.068} color={SKIN} />
        <mesh ref={thumb} position={[0.01, 0.085, 0]}>
          <capsuleGeometry args={[0.022, 0.07, 4, 10]} />
          <Mat color={SKIN} />
        </mesh>
      </group>
    </>
  );
}

function Face({ celebrate }: { celebrate: boolean }) {
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[0.215, 32, 32]} />
        <Mat color={SKIN} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Joint at={[s * 0.212, -0.01, 0]} r={0.045} color={SKIN} />
          {/* eyes: open dots, or happy arches when celebrating */}
          {celebrate ? (
            <mesh position={[s * 0.075, 0.025, 0.204]}>
              <torusGeometry args={[0.033, 0.009, 8, 20, Math.PI]} />
              <Mat color={HAIR} />
            </mesh>
          ) : (
            <group position={[s * 0.075, 0.03, 0.198]}>
              <Joint at={[0, 0, 0]} r={0.025} color={HAIR} />
              <mesh position={[0.008, 0.01, 0.022]}>
                <sphereGeometry args={[0.007, 8, 8]} />
                <meshBasicMaterial color="white" />
              </mesh>
            </group>
          )}
          <mesh position={[s * 0.078, 0.095, 0.197]} rotation={[0, 0, Math.PI / 2 - s * 0.18]}>
            <capsuleGeometry args={[0.011, 0.06, 4, 8]} />
            <Mat color={HAIR} />
          </mesh>
          <mesh position={[s * 0.052, -0.063, 0.209]} rotation={[0, 0, Math.PI / 2 + s * 0.42]}>
            <capsuleGeometry args={[0.019, 0.07, 4, 10]} />
            <Mat color={HAIR} />
          </mesh>
          <mesh position={[s * 0.13, -0.05, 0.165]} rotation={[0, s * 0.65, 0]}>
            <circleGeometry args={[0.034, 20]} />
            <meshBasicMaterial color="#e0705f" transparent opacity={0.45} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.012, 0.222]} scale={[0.8, 1, 0.8]}>
        <sphereGeometry args={[0.04, 16, 16]} />
        <Mat color="#ac6c46" />
      </mesh>
      {/* broad smile */}
      <group position={[0, -0.095, 0.196]} rotation={[0.28, 0, Math.PI]}>
        <mesh>
          <circleGeometry args={[celebrate ? 0.066 : 0.054, 24, 0, Math.PI]} />
          <meshBasicMaterial color="#fffaf0" side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <torusGeometry args={[celebrate ? 0.066 : 0.054, 0.008, 8, 28, Math.PI]} />
          <Mat color="#7d3328" />
        </mesh>
      </group>
      {/* turban */}
      <group position={[0, 0.14, -0.015]}>
        <mesh scale={[1, 0.66, 1]} position={[0, 0.045, 0]} castShadow>
          <sphereGeometry args={[0.235, 28, 20]} />
          <Mat color={TURBAN} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, i * 0.045, 0]} rotation={[Math.PI / 2 + (i - 1) * 0.13, (i - 1) * 0.12, 0]} castShadow>
            <torusGeometry args={[0.215 - i * 0.022, 0.034, 10, 32]} />
            <Mat color={i === 1 ? "#ffa23f" : TURBAN} />
          </mesh>
        ))}
        <mesh position={[0.2, -0.13, -0.1]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.075, 0.26, 0.025]} />
          <Mat color={TURBAN} />
        </mesh>
      </group>
    </group>
  );
}

export function Farmer({ celebrate, animate }: { celebrate: boolean; animate: boolean }) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    if (!body.current || !head.current) return;
    const time = animate ? clock.elapsedTime : 0;
    const hop = celebrate && animate ? Math.abs(Math.sin(time * 3.4)) * 0.06 : 0;
    body.current.position.y = hop + Math.sin(time * 1.8) * 0.008;
    // Looks down at the phone, then lifts the face to smile at the viewer.
    const glance = Math.sin(time * 0.7) > 0.45;
    const tilt = celebrate ? -0.04 : glance ? 0.04 : 0.23;
    head.current.rotation.x = animate ? THREE.MathUtils.damp(head.current.rotation.x, tilt, 4, delta) : tilt;
    head.current.rotation.z = Math.sin(time * 1.1) * 0.035;
  });

  return (
    <group rotation={[0, 0.12, 0]}>
      {/* legs in a dhoti, and sandals */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <StaticLimb from={[s * 0.15, 0.4, 0]} to={[s * 0.11, 0.98, 0]} radius={[0.095, 0.15]} color={CLOTH} />
          <StaticLimb from={[s * 0.17, 0.08, 0]} to={[s * 0.15, 0.42, 0]} radius={[0.052, 0.07]} color={SKIN} />
          <Joint at={[s * 0.15, 0.41, 0]} r={0.095} color={CLOTH} />
          <RoundedBox args={[0.15, 0.07, 0.27]} radius={0.03} position={[s * 0.175, 0.05, 0.05]} castShadow>
            <Mat color="#5b3a22" />
          </RoundedBox>
        </group>
      ))}
      <group ref={body}>
        <mesh position={[0, 0.98, 0]} castShadow>
          <cylinderGeometry args={[0.23, 0.26, 0.2, 24]} />
          <Mat color={CLOTH} />
        </mesh>
        <mesh position={[0, 1.27, 0]} scale={[1, 1, 0.76]} castShadow>
          <cylinderGeometry args={[0.265, 0.245, 0.52, 28]} />
          <Mat color={KURTA} />
        </mesh>
        <mesh position={[0, 1.52, 0]} scale={[1, 0.42, 0.76]} castShadow>
          <sphereGeometry args={[0.268, 28, 20]} />
          <Mat color={KURTA} />
        </mesh>
        {[1.44, 1.34, 1.24].map((y) => (
          <Joint key={y} at={[0, y, 0.202]} r={0.015} color="#f8d982" />
        ))}
        {/* towel over the shoulder */}
        <mesh position={[-0.18, 1.4, 0.2]} rotation={[-0.08, 0, -0.06]}>
          <boxGeometry args={[0.11, 0.4, 0.025]} />
          <Mat color="#c8402f" />
        </mesh>
        <mesh position={[-0.18, 1.625, 0.04]} rotation={[0, 0, -0.06]}>
          <boxGeometry args={[0.11, 0.035, 0.32]} />
          <Mat color="#c8402f" />
        </mesh>
        <mesh position={[0, 1.66, 0]}>
          <cylinderGeometry args={[0.075, 0.085, 0.14, 18]} />
          <Mat color={SKIN} />
        </mesh>
        <group position={[0, 1.7, 0]} ref={head}>
          <group position={[0, 0.18, 0.01]}>
            <Face celebrate={celebrate} />
          </group>
        </group>

        {/* arm holding the phone */}
        <Joint at={[0.27, 1.5, 0]} r={0.1} color={KURTA} />
        <Joint at={[-0.27, 1.5, 0]} r={0.1} color={KURTA} />
        <StaticLimb from={[0.27, 1.5, 0]} to={[0.4, 1.17, 0.11]} radius={[0.095, 0.075]} color={KURTA} />
        <Joint at={[0.4, 1.17, 0.11]} r={0.076} color={KURTA} />
        <StaticLimb from={[0.4, 1.17, 0.11]} to={[0.19, 1.28, 0.39]} radius={[0.062, 0.048]} color={SKIN} />
        <Joint at={[0.18, 1.28, 0.4]} r={0.068} color={SKIN} />
        <group position={[0.11, 1.36, 0.44]} rotation={[-0.42, -0.1, -0.06]}>
          <RoundedBox args={[0.17, 0.29, 0.028]} radius={0.012} castShadow>
            <meshStandardMaterial color="#17212b" roughness={0.35} metalness={0.4} />
          </RoundedBox>
          <mesh position={[0, 0, -0.016]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.15, 0.265]} />
            <meshBasicMaterial color="#cdf3ff" />
          </mesh>
          <Joint at={[0.04, 0.095, 0.017]} r={0.016} color="#5b6b7a" />
        </group>
        <pointLight position={[0.08, 1.52, 0.4]} color="#bfeaff" intensity={0.35} distance={1.2} />
        <WavingArm celebrate={celebrate} animate={animate} />
      </group>
    </group>
  );
}
