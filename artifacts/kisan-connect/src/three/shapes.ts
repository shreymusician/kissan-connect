import * as THREE from "three";

/** A fixed pseudo-random sequence, so the scene looks the same on every visit. */
export const random = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

export type Point = [number, number, number];

const sample = (values: number[], t: number) => {
  if (values.length === 1) return values[0]!;
  const at = t * (values.length - 1);
  const i = Math.min(values.length - 2, Math.floor(at));
  return THREE.MathUtils.lerp(values[i]!, values[i + 1]!, at - i);
};

/** Joins rings of equal size into a smooth surface with a hidden seam. */
function stitch(rings: THREE.Vector3[][]) {
  const around = rings[0]!.length;
  const row = around + 1;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  rings.forEach((ring, i) => {
    for (let j = 0; j <= around; j++) {
      position.push(...ring[j % around]!.toArray());
      uv.push(j / around, i / (rings.length - 1));
    }
  });
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < around; j++) {
      const a = i * row + j;
      const b = a + row;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  for (let i = 0; i < rings.length; i++) {
    const a = i * row;
    const b = a + around;
    n.set(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    normal.setXYZ(a, n.x, n.y, n.z);
    normal.setXYZ(b, n.x, n.y, n.z);
  }
  return geometry;
}

export interface TubeOptions {
  segments?: number;
  around?: number;
  /** Multiplies the radius, for pleats and creases. */
  fold?: (angle: number, t: number) => number;
}

/** A bending tube with a changing radius and rounded ends: limbs, fingers, hair, cloth rolls. */
export function tube(points: Point[], radii: number[], { segments = 32, around = 20, fold }: TubeOptions = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segments, false);
  const ring = (i: number, centre: THREE.Vector3, radius: number) =>
    Array.from({ length: around }, (_, j) => {
      const angle = (j / around) * Math.PI * 2;
      const r = radius * (fold ? fold(angle, i / segments) : 1);
      return centre
        .clone()
        .addScaledVector(frames.normals[i]!, Math.cos(angle) * r)
        .addScaledVector(frames.binormals[i]!, Math.sin(angle) * r);
    });
  const cap = (i: number, direction: number) => {
    const t = i / segments;
    const radius = sample(radii, t);
    return [0.35, 0.7, 1].map((k) => {
      const a = (k * Math.PI) / 2;
      const centre = curve.getPointAt(t).addScaledVector(frames.tangents[i]!, direction * radius * Math.sin(a));
      return ring(i, centre, Math.max(1e-5, radius * Math.cos(a)));
    });
  };
  const body = Array.from({ length: segments + 1 }, (_, i) => ring(i, curve.getPointAt(i / segments), sample(radii, i / segments)));
  return stitch([...cap(0, -1).reverse(), ...body, ...cap(segments, 1)]);
}

/** An upright body made from oval slices: [height, half width, half depth, forward offset]. */
export function loft(slices: [number, number, number, number?][], { around = 64, steps = 6, fold }: { around?: number; steps?: number; fold?: (angle: number, y: number) => number } = {}) {
  const curve = new THREE.CatmullRomCurve3(slices.map(([y, x]) => new THREE.Vector3(x, y, 0)));
  const depth = new THREE.CatmullRomCurve3(slices.map(([y, , z, o = 0]) => new THREE.Vector3(z, y, o)));
  const count = (slices.length - 1) * steps;
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const w = curve.getPoint(i / count);
    const d = depth.getPoint(i / count);
    return Array.from({ length: around }, (_, j) => {
      const angle = (j / around) * Math.PI * 2;
      const k = fold ? fold(angle, w.y) : 1;
      return new THREE.Vector3(Math.sin(angle) * w.x * k, w.y, Math.cos(angle) * d.x * k + d.z);
    });
  });
  return stitch(rings);
}

/** A flat strip following a path: scarves, palm fronds, grass blades. */
export function ribbon(points: Point[], width: (t: number) => number, { segments = 40, side = [1, 0, 0] as Point, wave = 0, columns = 4 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const across = new THREE.Vector3(...side).normalize();
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const centre = curve.getPointAt(t);
    const normal = curve.getTangentAt(t).cross(across).normalize();
    for (let j = 0; j <= columns; j++) {
      const k = j / columns - 0.5;
      const p = centre
        .clone()
        .addScaledVector(across, k * width(t))
        .addScaledVector(normal, wave * Math.sin(j * 1.9 + t * 7));
      position.push(p.x, p.y, p.z);
      uv.push(j / columns, t);
      if (i < segments && j < columns) {
        const row = columns + 1;
        const a = i * row + j;
        index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function paint(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void, repeat: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Grains of light and shade, used for soil. */
export const speckle = (repeat: [number, number]) =>
  paint(
    256,
    (ctx, size) => {
      ctx.fillStyle = "#d8d8d8";
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 5200; i++) {
        const shade = 130 + Math.floor(random(i + 5) * 125);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        const r = 0.6 + random(i + 11) ** 3 * 3.4;
        ctx.beginPath();
        ctx.arc(random(i) * size, random(i + 9000) * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    repeat,
  );

/** Hand-loom threads, multiplied with the cloth colour. */
export const weave = (repeat: [number, number]) =>
  paint(
    128,
    (ctx, size) => {
      ctx.fillStyle = "#f4f4f4";
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < size; i += 2) {
        ctx.fillStyle = `rgba(0,0,0,${0.02 + random(i) * 0.07})`;
        ctx.fillRect(i, 0, 1, size);
        ctx.fillStyle = `rgba(0,0,0,${0.02 + random(i + 400) * 0.07})`;
        ctx.fillRect(0, i, size, 1);
      }
    },
    repeat,
  );

/** The checked cotton of a farmer's shoulder towel. */
export const checks = (repeat: [number, number]) =>
  paint(
    128,
    (ctx, size) => {
      ctx.fillStyle = "#b3362b";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "rgba(255,240,220,0.5)";
      for (let i = 8; i < size; i += 32) {
        ctx.fillRect(i, 0, 5, size);
        ctx.fillRect(0, i, size, 5);
      }
      ctx.fillStyle = "rgba(40,10,10,0.35)";
      for (let i = 22; i < size; i += 32) {
        ctx.fillRect(i, 0, 9, size);
        ctx.fillRect(0, i, size, 9);
      }
    },
    repeat,
  );
