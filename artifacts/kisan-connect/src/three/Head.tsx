import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { loft, ribbon, tube, type Point } from "./shapes";

export const SKIN = "#b87d58";
const HAIR = "#1d120d";
const SIZE = new THREE.Vector3(0.112, 0.138, 0.121);

const bump = (n: THREE.Vector3, x: number, y: number, z: number, spread: number) =>
  Math.exp(-((n.x - x) ** 2 + (n.y - y) ** 2 + (n.z - z) ** 2) / (spread * spread));

const { smoothstep, lerp, clamp, damp } = THREE.MathUtils;

/** Shapes a ball into a face: jaw, chin, cheekbones, eye sockets, brow and nose. */
function sculpt(direction: THREE.Vector3, smile = 0) {
  const n = direction.clone().normalize();
  let push = 0;
  push += 0.04 * bump(n, 0, -0.78, 0.62, 0.26);
  for (const s of [-1, 1]) {
    push += 0.045 * bump(n, s * 0.6, -0.6, 0.5, 0.3); // jaw corner
    push += 0.035 * bump(n, s * 0.55, -0.12, 0.76, 0.26); // cheekbone
    push -= 0.075 * bump(n, s * 0.33, 0.1, 0.93, 0.16); // eye socket
    push += 0.038 * bump(n, s * 0.3, 0.3, 0.9, 0.19); // brow ridge
    push += 0.062 * bump(n, s * 0.1, -0.23, 0.96, 0.072); // nostril
    push += smile * 0.04 * bump(n, s * 0.42, -0.25, 0.86, 0.2); // cheek lifted by a smile
    push -= smile * 0.012 * bump(n, s * 0.3, -0.34, 0.9, 0.07); // smile line
  }
  if (n.z > 0) {
    // The nose rises gently from the bridge and ends softly under the tip.
    const along = n.y > -0.21 ? 1 - smoothstep(n.y, -0.21, 0.24) : smoothstep(n.y, -0.35, -0.21);
    push += 0.155 * along * Math.exp(-((n.x / (0.075 + 0.03 * smoothstep(-n.y, 0, 0.22))) ** 2));
  }
  const p = n.clone().multiplyScalar(1 + push);
  const jaw = smoothstep(-n.y, 0.15, 1);
  p.x *= 1 - 0.16 * jaw;
  if (n.z < 0) p.z *= 1 - 0.18 * jaw;
  // A rounded chin instead of a pointed one: the lowest part is eased upwards.
  if (p.y < -0.74) p.y = -0.74 - 0.22 * (1 - Math.exp((p.y + 0.74) / 0.22));
  return p.multiply(SIZE);
}

const scratch = new THREE.Vector3();

/** A point on the face, lifted slightly off the skin. */
function on(x: number, y: number, lift = 0, smile = 0): Point {
  scratch.set(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y))).normalize();
  const p = sculpt(scratch, smile);
  return p.addScaledVector(scratch, lift).toArray();
}

const TONE = {
  skin: new THREE.Color(SKIN),
  blush: new THREE.Color("#a9573f"),
  shave: new THREE.Color("#5b3a2b"),
  shadow: new THREE.Color("#7a4833"),
  nostril: new THREE.Color("#4f2a1c"),
};

/** Skin tone at a direction from the middle of the head. Smooth everywhere, so nothing looks blotchy. */
function skinTone(n: THREE.Vector3, color = new THREE.Color()) {
  const warm = bump(n, 0.48, -0.17, 0.82, 0.24) + bump(n, -0.48, -0.17, 0.82, 0.24) + 0.8 * bump(n, 0, -0.22, 0.98, 0.12);
  color.copy(TONE.skin).lerp(TONE.blush, Math.min(0.35, warm * 0.34));
  // Close-shaven jaw, fading out around the lips and cheeks.
  const shave = smoothstep(-n.y, 0.27, 0.62) * smoothstep(n.z, -0.15, 0.5) * (1 - 0.8 * bump(n, 0, -0.49, 0.87, 0.2));
  color.lerp(TONE.shave, shave * 0.42);
  color.lerp(TONE.shadow, 0.2 * (bump(n, 0.33, 0.1, 0.93, 0.14) + bump(n, -0.33, 0.1, 0.93, 0.14)));
  for (const s of [-1, 1]) color.lerp(TONE.nostril, 0.7 * bump(n, s * 0.068, -0.292, 0.95, 0.026));
  return color.offsetHSL(0, 0, 0.007 * Math.sin(n.x * 19 + n.y * 13) * Math.sin(n.y * 23 - n.z * 17));
}

/** The skin of the head, with more detail at the front and its seam hidden at the back. */
function faceGeometry() {
  const around = 170;
  const rows = 140;
  const directions: THREE.Vector3[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const polar = Math.PI * (1 - i / rows);
    for (let j = 0; j <= around; j++) {
      const even = (j / around) * Math.PI * 2 - Math.PI;
      const turn = even - 0.5 * Math.sin(even);
      directions.push(new THREE.Vector3(Math.sin(polar) * Math.sin(turn), Math.cos(polar), Math.sin(polar) * Math.cos(turn)));
      if (i < rows && j < around) {
        const a = i * (around + 1) + j;
        const b = a + around + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const build = (smile: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(directions.flatMap((n) => sculpt(n, smile).toArray()), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const normal = geometry.getAttribute("normal") as THREE.BufferAttribute;
    const sum = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) {
      const a = i * (around + 1);
      const b = a + around;
      sum.set(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
      normal.setXYZ(a, sum.x, sum.y, sum.z);
      normal.setXYZ(b, sum.x, sum.y, sum.z);
    }
    return geometry;
  };
  const face = build(0);
  const smiling = build(1);
  face.setAttribute("color", new THREE.Float32BufferAttribute(directions.flatMap((n) => skinTone(n).toArray()), 3));
  face.morphAttributes.position = [smiling.getAttribute("position") as THREE.BufferAttribute];
  face.morphAttributes.normal = [smiling.getAttribute("normal") as THREE.BufferAttribute];
  return face;
}

/*
 * Eyelids and lips are bands stretched between two curves that lie on the face.
 * Moving the curves moves the feature, and both sides of the face share one
 * formula, so left and right always match.
 */
type Curve = (k: number) => number;
interface Band {
  centre: number;
  half: number;
  top: Curve;
  bottom: Curve;
  lift: (k: number, v: number) => number;
  smile?: number;
}

const COLS = 20;
const ROWS = 6;
const shade = new THREE.Color();
const EYE = { x: 0.33, y: 0.1, half: 0.14 };
const EYE_PICTURE = 0.04; // width of the eye texture in metres

function band() {
  const geometry = new THREE.BufferGeometry();
  const count = (COLS + 1) * (ROWS + 1);
  for (const [name, size] of [["position", 3], ["uv", 2], ["color", 3]] as const) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size).fill(1), size));
  const index: number[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const a = r * (COLS + 1) + c;
      const b = a + COLS + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  geometry.setIndex(index);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.2);
  return geometry;
}

function stretch(geometry: THREE.BufferGeometry, shape: Band, paint?: (n: THREE.Vector3, k: number, v: number) => THREE.Color) {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  const color = geometry.getAttribute("color") as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  for (let r = 0; r <= ROWS; r++)
    for (let c = 0; c <= COLS; c++) {
      const i = r * (COLS + 1) + c;
      const k = (c / COLS) * 2 - 1;
      const v = r / ROWS;
      const x = shape.centre + k * shape.half;
      const low = shape.bottom(k);
      const y = lerp(low, Math.max(low, shape.top(k)), v);
      position.setXYZ(i, ...on(x, y, shape.lift(k, v), shape.smile));
      // A flat picture laid over the eye: the same scale in both directions.
      uv.setXY(i, 0.5 + ((x - shape.centre) * SIZE.x) / EYE_PICTURE, 0.5 + ((y - EYE.y) * SIZE.y) / EYE_PICTURE);
      if (paint) {
        const tone = paint(n.set(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y))).normalize(), k, v);
        color.setXYZ(i, tone.r, tone.g, tone.b);
      }
    }
  position.needsUpdate = uv.needsUpdate = color.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** A smooth tapering line along the face: lashes. */
function line(geometry: THREE.BufferGeometry, centre: number, half: number, y: Curve, thickness: number, lift: number) {
  stretch(geometry, {
    centre,
    half,
    top: (k) => y(k) + thickness * (1 - k * k * 0.85),
    bottom: (k) => y(k) - thickness * (1 - k * k * 0.85),
    lift: (_, v) => lift + 0.001 * Math.sin(Math.PI * v),
  });
}

/** White of the eye with its iris; sliding this picture moves the gaze. */
function eyeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ddd2c6";
  ctx.fillRect(0, 0, 256, 256);
  const disc = (radius: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(128, 128, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const iris = ctx.createRadialGradient(128, 128, 8, 128, 128, 39);
  iris.addColorStop(0, "#633619");
  iris.addColorStop(0.75, "#42230f");
  iris.addColorStop(1, "#1d0f08");
  disc(39, iris);
  disc(16, "#0b0604");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

interface Mood {
  open: number; // 1 eyes open, 0 shut
  smile: number; // 0 relaxed, 1 beaming
  grin: number; // how far the mouth opens
}

function makeEye(side: number) {
  const white = band();
  const upper = band();
  const lower = band();
  const lash = band();
  const centre = side * EYE.x;
  // The outer corner sits a touch higher than the inner one.
  const corner: Curve = (k) => EYE.y + side * k * 0.007;
  const dome: Curve = (k) => Math.max(0, 1 - k * k);
  const set = ({ open, smile }: Mood) => {
    const lowOpen: Curve = (k) => corner(k) - (0.047 - 0.028 * smile) * dome(k);
    const highOpen: Curve = (k) => corner(k) + (0.067 - 0.008 * smile) * dome(k) ** 0.8;
    const shut: Curve = (k) => corner(k) + (-0.018 + 0.046 * smile) * dome(k);
    const rim: Curve = (k) => lerp(shut(k), highOpen(k), open);
    const floor: Curve = (k) => lerp(shut(k), lowOpen(k), open);
    const bulge = (k: number) => Math.sqrt(Math.max(0, 1 - k * k * 0.9));
    const fade = (k: number) => Math.sqrt(dome(k)); // lids melt into the skin at the corners
    stretch(white, { centre, half: EYE.half, top: rim, bottom: floor, lift: (k, v) => 0.0006 + 0.0022 * bulge(k) * Math.sin(Math.PI * (0.15 + 0.7 * v)), smile }, (_, k, v) =>
      // Shade under the upper lid and into the corners.
      shade.setScalar(1 - 0.5 * smoothstep(v, 0.45, 1) - 0.3 * k ** 4),
    );
    stretch(upper, { centre, half: EYE.half * 1.14, top: (k) => corner(k) + 0.128 * dome(k * 0.8), bottom: (k) => rim(clamp(k * 1.14, -1, 1)), lift: (k, v) => 0.0002 + 0.0039 * fade(k) * (1 - v) ** 1.1, smile }, (n, _, v) =>
      skinTone(n, shade).multiplyScalar(1 - 0.12 * (1 - smoothstep(v, 0, 0.3)) - 0.08 * Math.exp(-(((v - 0.64) / 0.1) ** 2))),
    );
    stretch(lower, { centre, half: EYE.half * 1.14, top: (k) => floor(clamp(k * 1.14, -1, 1)), bottom: (k) => corner(k) - 0.1 * dome(k * 0.8), lift: (k, v) => 0.0002 + 0.0029 * fade(k) * v ** 1.5, smile }, (n, _, v) =>
      skinTone(n, shade).multiplyScalar(1 - 0.08 * smoothstep(v, 0.7, 1)),
    );
    line(lash, centre, EYE.half * 1.02, rim, 0.0075, 0.0037);
  };
  return { white, upper, lower, lash, set };
}

function makeMouth() {
  const inside = band();
  const teeth = band();
  const upper = band();
  const lower = band();
  const dome: Curve = (k) => Math.max(0, 1 - k * k);
  const set = ({ smile, grin }: Mood) => {
    const half = 0.235 + 0.07 * smile;
    const middle: Curve = (k) => -0.47 + k * k * (0.004 + 0.062 * smile);
    const gap: Curve = (k) => (0.002 + 0.085 * grin) * dome(k) ** 0.8;
    const roof: Curve = (k) => middle(k) + gap(k) * 0.12;
    const base: Curve = (k) => middle(k) - gap(k) * 0.88;
    stretch(inside, { centre: 0, half, top: roof, bottom: base, lift: () => 0.0009, smile });
    stretch(teeth, { centre: 0, half: half * 0.9, top: (k) => roof(k * 0.9), bottom: (k) => roof(k * 0.9) - Math.min(0.033, gap(k * 0.9) * 0.5), lift: (_, v) => 0.0015 + 0.0006 * Math.sin(Math.PI * v), smile });
    stretch(upper, { centre: 0, half, top: (k) => roof(k) + 0.027 * dome(k) ** 0.7 * (1 - 0.3 * Math.exp(-((k / 0.16) ** 2))), bottom: roof, lift: (_, v) => 0.0007 + 0.0022 * Math.sin(Math.PI * v), smile });
    stretch(lower, { centre: 0, half, top: base, bottom: (k) => base(k) - (0.048 - 0.008 * grin) * dome(k) ** 0.75, lift: (_, v) => 0.0006 + 0.0033 * Math.sin(Math.PI * v), smile });
    teeth.userData.show = grin > 0.2;
  };
  return { inside, teeth, upper, lower, set };
}

/** A rounded, tapering strand, mirrored exactly from one side of the face to the other. */
function mirrored(side: number, path: [number, number, number][], radii: number[]) {
  const geometry = tube(path.map(([x, y, lift]) => on(x, y, lift)), radii, { segments: 40, around: 16 });
  if (side < 0) {
    geometry.scale(-1, 1, 1);
    const index = geometry.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const second = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, second);
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

/** Combed hair, drawn as fine streaks. */
function strands() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = HAIR;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    ctx.strokeStyle = i % 3 ? "rgba(96,70,56,0.55)" : "rgba(0,0,0,0.6)";
    const x = (i * 47) % 128;
    const y = (i * 83) % 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 22, y + 5);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function Turban({ cloth }: { cloth: THREE.Texture }) {
  const parts = useMemo(() => {
    const crown = loft(
      [
        [0.052, 0.119, 0.129, -0.008],
        [0.1, 0.13, 0.138, -0.012],
        [0.15, 0.117, 0.124, -0.016],
        [0.185, 0.08, 0.086, -0.016],
        [0.198, 0.004, 0.004, -0.016],
      ],
      { fold: (a, y) => 1 + 0.018 * Math.sin(a * 5 + y * 190) },
    );
    // Each roll of cloth is a slightly tilted loop, which gives the wrapped look.
    const rolls = [
      [0.07, 0.119, 0.131, 0.012, 0.004],
      [0.093, 0.122, 0.133, -0.018, -0.008],
      [0.113, 0.117, 0.126, 0.024, 0.012],
      [0.137, 0.107, 0.113, -0.027, -0.004],
      [0.162, 0.082, 0.089, 0.018, -0.018],
    ].map(([y, rx, rz, roll, pitch]) => {
      const loop: Point[] = Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2 + Math.PI;
        return [Math.sin(a) * rx!, y! + Math.sin(a) * roll! + Math.cos(a) * (pitch! + 0.012), Math.cos(a) * rz! - 0.012];
      });
      return tube(loop, [0.019], { segments: 90, around: 14, fold: (a, t) => 1 + 0.11 * Math.sin(a * 3 + t * 55) });
    });
    const tail = ribbon(
      [
        [0.07, 0.09, -0.115],
        [0.095, -0.02, -0.14],
        [0.11, -0.14, -0.13],
        [0.1, -0.25, -0.12],
      ],
      (t) => 0.075 + t * 0.03,
      { wave: 0.008 },
    );
    return { crown, rolls, tail };
  }, []);
  const colors = ["#d9640f", "#f08121", "#e06c12", "#f5902c", "#e8751a"];
  return (
    <group>
      <mesh geometry={parts.crown} castShadow>
        <meshStandardMaterial color="#d9660f" map={cloth} bumpMap={cloth} bumpScale={0.8} roughness={0.92} />
      </mesh>
      {parts.rolls.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow>
          <meshStandardMaterial color={colors[i]} map={cloth} bumpMap={cloth} bumpScale={0.8} roughness={0.92} />
        </mesh>
      ))}
      <mesh geometry={parts.tail} castShadow>
        <meshStandardMaterial color="#e8751a" map={cloth} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** He reads the phone for a while, then looks up with a smile. */
export const looksUp = (time: number) => Math.sin(time * 0.65) > 0.15;

/** 0 while the eyes are open, rising to 1 in the middle of a blink. Blinks come unevenly, as real ones do. */
function blinkAt(time: number) {
  const cycle = time % 9.7;
  for (const start of [1.9, 5.2, 5.55, 8.4]) {
    const t = (cycle - start) / 0.22;
    // Lids drop quickly and open a little more slowly.
    if (t > 0 && t < 1) return t < 0.35 ? smoothstep(t, 0, 0.35) : 1 - smoothstep(t, 0.45, 1);
  }
  return 0;
}

export function Head({ happy, animate, cloth }: { happy: boolean; animate: boolean; cloth: THREE.Texture }) {
  const parts = useMemo(() => {
    const hair = loft(
      [
        [-0.05, 0.08, 0.08, -0.046],
        [-0.01, 0.108, 0.102, -0.036],
        [0.05, 0.116, 0.115, -0.022],
        [0.085, 0.108, 0.112, -0.016],
      ],
      { fold: (a, y) => (Math.cos(a) > 0.25 ? 0.72 : 1 + 0.012 * Math.sin(a * 23 + y * 160)) },
    );
    const sides = [-1, 1].map((side) => ({
      side,
      eye: makeEye(side),
      brow: mirrored(side, [[0.12, 0.272, 0.0008], [0.27, 0.303, 0.0013], [0.42, 0.302, 0.001], [0.54, 0.268, 0.0005]], [0.0028, 0.0039, 0.0031, 0.0007]),
      moustache: mirrored(side, [[0.004, -0.37, 0.004], [0.12, -0.376, 0.0062], [0.25, -0.41, 0.0045], [0.37, -0.428, 0.0035], [0.45, -0.395, 0.003]], [0.006, 0.0072, 0.0054, 0.0028, 0.0007]),
    }));
    return { face: faceGeometry(), sides, mouth: makeMouth(), hair, eyes: eyeTexture(), strands: strands() };
  }, []);
  useEffect(() => () => parts.eyes.dispose(), [parts]);

  const face = useRef<THREE.Mesh>(null);
  const teeth = useRef<THREE.Mesh>(null);
  const brows = useRef<(THREE.Mesh | null)[]>([]);
  const whiskers = useRef<(THREE.Mesh | null)[]>([]);
  const glints = useRef<(THREE.Mesh | null)[]>([]);
  const mood = useRef({ smile: happy ? 1 : 0.55, grin: happy ? 0.85 : 0.04, lids: 1, x: 0, y: 0, eyes: "", mouth: "" });

  useFrame(({ clock }, delta) => {
    const time = animate ? clock.elapsedTime : 0;
    const up = happy || !animate || looksUp(time);
    const now = mood.current;
    const ease = (from: number, to: number, speed: number) => (animate ? damp(from, to, speed, Math.min(delta, 0.05)) : to);
    now.smile = ease(now.smile, happy ? 1 : up ? 0.6 : 0.2, 3.2);
    now.grin = ease(now.grin, happy ? 0.82 + 0.08 * Math.sin(time * 5.5) : up ? 0.04 : 0, 4);
    // Lids rest lower while reading, and narrow with a big smile.
    now.lids = ease(now.lids, happy ? 0.66 : up ? 1 : 0.68, 6);
    // Small darts of the eyes: down and across the screen when reading, at the viewer otherwise.
    const dart = Math.floor(time * 1.3);
    const jitter = animate ? Math.sin(dart * 91.7) * 0.0004 : 0;
    now.x = ease(now.x, (up ? 0 : 0.0016 * Math.sin(time * 2.6)) + jitter, 22);
    now.y = ease(now.y, up ? 0 : -0.0024, 16);
    parts.eyes.offset.set(-now.x / EYE_PICTURE, -now.y / EYE_PICTURE);

    const open = now.lids * (1 - (animate ? blinkAt(time) : 0));
    // Reshape only what has visibly moved, which spares slower phones.
    const state: Mood = { open, smile: now.smile, grin: now.grin };
    const step = (v: number) => Math.round(v * 80);
    const eyes = `${step(open)},${step(now.smile)}`;
    const lips = `${step(now.smile)},${step(now.grin)}`;
    if (eyes !== now.eyes) {
      now.eyes = eyes;
      for (const { eye } of parts.sides) eye.set(state);
    }
    if (lips !== now.mouth) {
      now.mouth = lips;
      parts.mouth.set(state);
    }
    if (face.current?.morphTargetInfluences) face.current.morphTargetInfluences[0] = now.smile;
    if (teeth.current) teeth.current.visible = parts.mouth.teeth.userData.show;
    for (const brow of brows.current) if (brow) brow.position.y = (up ? 0.0012 : -0.0004) + now.smile * 0.001;
    for (const half of whiskers.current) if (half) half.position.y = now.smile * 0.0016;
    for (const glint of glints.current) if (glint) glint.visible = open > 0.55;
  });

  const hairy = <meshStandardMaterial map={parts.strands} bumpMap={parts.strands} bumpScale={0.5} roughness={0.82} />;
  const flesh = <meshStandardMaterial vertexColors roughness={0.62} />;
  return (
    <group>
      <mesh
        ref={(mesh) => {
          face.current = mesh;
          if (mesh && !mesh.morphTargetInfluences) mesh.updateMorphTargets();
        }}
        geometry={parts.face}
        castShadow
        receiveShadow
      >
        {flesh}
      </mesh>
      {parts.sides.map(({ side, eye, brow, moustache }, i) => (
        <group key={side}>
          <mesh geometry={eye.white}>
            <meshStandardMaterial map={parts.eyes} vertexColors roughness={0.22} emissive="#ffffff" emissiveMap={parts.eyes} emissiveIntensity={0.07} />
          </mesh>
          <mesh geometry={eye.upper}>{flesh}</mesh>
          <mesh geometry={eye.lower}>{flesh}</mesh>
          <mesh geometry={eye.lash}>
            <meshStandardMaterial color="#2a170f" roughness={0.85} />
          </mesh>
          <mesh ref={(mesh) => void (glints.current[i] = mesh)} position={on(side * EYE.x + 0.024, EYE.y + 0.017, 0.0033)}>
            <sphereGeometry args={[0.001, 10, 8]} />
            <meshBasicMaterial color="#f4efe8" />
          </mesh>
          <mesh ref={(mesh) => void (brows.current[i] = mesh)} geometry={brow} castShadow>
            {hairy}
          </mesh>
          <mesh ref={(mesh) => void (whiskers.current[i] = mesh)} geometry={moustache} castShadow>
            {hairy}
          </mesh>
          <group position={[side * 0.107, -0.006, -0.012]} rotation={[0, side * 0.42, -side * 0.08]}>
            <mesh scale={[0.46, 1.15, 0.82]} castShadow>
              <sphereGeometry args={[0.027, 24, 18]} />
              <meshStandardMaterial color={SKIN} roughness={0.65} />
            </mesh>
            <mesh position={[side * 0.0095, 0, 0.002]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.0155, 0.0038, 10, 24, Math.PI * 1.6]} />
              <meshStandardMaterial color="#a96a4a" roughness={0.7} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh geometry={parts.mouth.inside}>
        <meshStandardMaterial color="#3c150f" roughness={0.9} />
      </mesh>
      <mesh ref={teeth} geometry={parts.mouth.teeth}>
        <meshStandardMaterial color="#e6dccb" roughness={0.35} />
      </mesh>
      <mesh geometry={parts.mouth.upper}>
        <meshStandardMaterial color="#8a4a39" roughness={0.55} />
      </mesh>
      <mesh geometry={parts.mouth.lower}>
        <meshStandardMaterial color="#9a5544" roughness={0.45} />
      </mesh>
      <mesh geometry={parts.hair} castShadow>
        {hairy}
      </mesh>
      <Turban cloth={cloth} />
    </group>
  );
}
