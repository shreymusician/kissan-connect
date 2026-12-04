import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/** The day passes as the story scrolls: dawn, morning, rain, noon, dusk. */
const MOODS = [
  { top: "#4f8fcb", horizon: "#ffd7a6", light: "#ffd3a1", power: 2.5, ambient: 1.0, cloud: "#fff0e0", cover: 0.42, sun: 1 },
  { top: "#3584d2", horizon: "#d3ecf9", light: "#fff0d6", power: 2.6, ambient: 1.1, cloud: "#ffffff", cover: 0.36, sun: 1 },
  { top: "#47566b", horizon: "#9ba9b6", light: "#c5d4e8", power: 0.9, ambient: 1.05, cloud: "#6d7989", cover: 0.92, sun: 0 },
  { top: "#2f7ccb", horizon: "#cbe7fa", light: "#fff6e6", power: 2.7, ambient: 1.1, cloud: "#ffffff", cover: 0.4, sun: 1 },
  { top: "#3d4f8c", horizon: "#ffa45c", light: "#ffa255", power: 2.8, ambient: 0.8, cloud: "#ffc9a0", cover: 0.5, sun: 1.5 },
];

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 top;
  uniform vec3 horizon;
  uniform vec3 cloud;
  uniform vec3 glow;
  uniform float cover;
  uniform float sun;
  uniform float time;
  varying vec3 vDirection;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0, size = 0.5;
    for (int i = 0; i < 4; i++) { sum += size * noise(p); p = p * 2.03 + 11.7; size *= 0.5; }
    return sum;
  }

  void main() {
    vec3 d = normalize(vDirection);
    float height = max(d.y, 0.0);
    vec3 color = mix(horizon, top, pow(smoothstep(0.0, 0.42, height), 0.75));
    float near = max(dot(d, normalize(vec3(-0.42, 0.2, -0.89))), 0.0);
    color += glow * sun * (pow(near, 9.0) * 0.22 + pow(near, 80.0) * 0.5);
    color = mix(color, vec3(1.6, 1.35, 0.95), smoothstep(0.99935, 0.9996, near) * min(sun, 1.0));
    vec2 p = d.xz / (height + 0.13) * 1.15 + vec2(time * 0.012, 0.0);
    float body = fbm(p * vec2(1.0, 1.7));
    float shape = smoothstep(1.0 - cover - 0.08, 1.0 - cover + 0.25, body + 0.05);
    vec3 lit = mix(cloud * 0.72, cloud * 1.08, smoothstep(0.35, 0.75, fbm(p * 2.4 + 4.0)));
    color = mix(color, lit, shape * smoothstep(0.015, 0.14, height) * 0.92);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Sky, haze and lights, which ease from one time of day to the next. */
export function Atmosphere({ step, animate, shadowSize }: { step: number; animate: boolean; shadowSize: number }) {
  const scene = useThree((s) => s.scene);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.HemisphereLight>(null);
  const uniforms = useMemo(() => {
    const m = MOODS[0]!;
    return {
      top: { value: new THREE.Color(m.top) },
      horizon: { value: new THREE.Color(m.horizon) },
      cloud: { value: new THREE.Color(m.cloud) },
      glow: { value: new THREE.Color(m.light) },
      cover: { value: m.cover },
      sun: { value: m.sun },
      time: { value: 0 },
    };
  }, []);
  const fog = useMemo(() => new THREE.Fog(MOODS[0]!.horizon, 10, 46), []);
  const target = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, delta) => {
    const m = MOODS[step]!;
    const k = animate ? 1 - Math.exp(-2.2 * delta) : 1;
    uniforms.top.value.lerp(target.set(m.top), k);
    uniforms.horizon.value.lerp(target.set(m.horizon), k);
    uniforms.cloud.value.lerp(target.set(m.cloud), k);
    uniforms.glow.value.lerp(target.set(m.light), k);
    uniforms.cover.value += (m.cover - uniforms.cover.value) * k;
    uniforms.sun.value += (m.sun - uniforms.sun.value) * k;
    uniforms.time.value = animate ? clock.elapsedTime : 0;
    fog.color.copy(uniforms.horizon.value);
    scene.fog = fog;
    if (key.current && rim.current && fill.current) {
      key.current.color.copy(uniforms.glow.value);
      key.current.intensity += (m.power - key.current.intensity) * k;
      rim.current.color.copy(uniforms.glow.value);
      rim.current.intensity += (m.sun * 2.2 - rim.current.intensity) * k;
      fill.current.intensity += (m.ambient - fill.current.intensity) * k;
    }
  });

  return (
    <>
      {/* Drawn after the field, so hidden sky costs nothing. */}
      <mesh frustumCulled={false} renderOrder={1}>
        <sphereGeometry args={[60, 48, 32]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <hemisphereLight ref={fill} args={["#d9ecff", "#8a6a3c", 1]} />
      <directionalLight
        ref={key}
        position={[2.4, 3.6, 3.4]}
        intensity={2.5}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-2.6}
        shadow-camera-right={2.6}
        shadow-camera-top={2.8}
        shadow-camera-bottom={-2.2}
        shadow-bias={-0.00025}
        shadow-normalBias={0.012}
        shadow-radius={4}
      />
      <directionalLight ref={rim} position={[-3, 2.6, -3.4]} intensity={2.2} />
      {/* A soft bounce from the front keeps the face readable under the turban. */}
      <directionalLight position={[-0.6, 1.1, 4]} color="#ffe6d0" intensity={0.65} />
    </>
  );
}
