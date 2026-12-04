import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export interface ScreenText {
  example: string;
  hello: string;
  helloText: string;
  crops: [string, string, string];
  rain: string;
  hold: string;
  question: string;
  answer: string;
  saved: string;
  happy: string;
}

const W = 540;
const H = 900;
const FAMILIES = ["Atkinson Hyperlegible Next", "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans"];
const FONT = `${FAMILIES.map((f) => `"${f}"`).join(", ")}, sans-serif`;

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = 28) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Draws wrapped text and returns the y position below it. */
function write(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  { size = 36, color = "#1f2d1a", weight = 600, width = W - 100, align = "left" as CanvasTextAlign } = {},
) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      ctx.fillText(line, x, y);
      y += size * 1.45;
      line = word;
    } else line = next;
  }
  ctx.fillText(line, x, y);
  return y + size * 1.45;
}

/** Line icons on a 24 x 24 grid, in the same style as the rest of the site. */
const ICONS = {
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4",
  rain: "M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 14v6M8 14v6M12 16v6",
  bot: "M12 8V4H8M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2M2 14h2M20 14h2M15 13v2M9 13v2",
  mic: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3M19 10v2a7 7 0 0 1-14 0v-2M12 19v3",
  check: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 12l3 3 5-6",
  smile: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01",
};

/** Draws an icon centred on (x, y). */
function icon(ctx: CanvasRenderingContext2D, name: keyof typeof ICONS, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(ICONS[name]));
  ctx.restore();
}

const logo = new Image();
logo.src = "/logo.png";

function draw(ctx: CanvasRenderingContext2D, step: number, s: ScreenText) {
  ctx.clearRect(0, 0, W, H);
  box(ctx, 0, 0, W, H, "#fbf8f1", 0);
  box(ctx, 0, 0, W, 150, "#2f6321", 0);
  if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 28, 25, 100, 100);
  write(ctx, "KisanConnect", 146, 90, { size: 42, color: "#fff", weight: 700, width: 360 });
  box(ctx, 40, 175, 220, 54, "#fdecc4", 27);
  write(ctx, s.example, 150, 213, { size: 26, color: "#7a5200", align: "center", width: 200 });

  if (step === 0) {
    icon(ctx, "sun", W / 2, 350, 160, "#e69b12");
    const y = write(ctx, s.hello, W / 2, 530, { size: 54, weight: 700, align: "center" });
    write(ctx, s.helloText, W / 2, y + 20, { size: 36, color: "#566250", align: "center" });
  } else if (step === 1) {
    const rows: [string, string, string, string][] = [
      [s.crops[0], "₹1,800", "▲", "#2f8a2f"],
      [s.crops[1], "₹2,200", "▼", "#c8402f"],
      [s.crops[2], "₹4,200", "▲", "#2f8a2f"],
    ];
    rows.forEach(([name, price, arrow, color], i) => {
      const y = 270 + i * 190;
      box(ctx, 30, y, W - 60, 160, "#ffffff");
      write(ctx, name, 62, y + 62, { size: 34, width: 400 });
      write(ctx, price, 62, y + 128, { size: 52, weight: 700 });
      write(ctx, arrow, W - 110, y + 105, { size: 56, color });
    });
  } else if (step === 2) {
    icon(ctx, "rain", W / 2, 370, 180, "#2f6da8");
    write(ctx, s.rain, W / 2, 550, { size: 42, weight: 700, align: "center" });
    box(ctx, 40, 660, W - 80, 170, "#dcebfa");
    write(ctx, s.hold, W / 2, 735, { size: 36, color: "#1d4670", align: "center", width: W - 130 });
  } else if (step === 3) {
    box(ctx, 110, 270, 390, 180, "#3b7d27");
    write(ctx, s.question, 140, 340, { size: 34, color: "#fff", width: 330 });
    box(ctx, 40, 490, 430, 270, "#ffffff");
    icon(ctx, "bot", 98, 545, 60, "#2f6321");
    write(ctx, s.answer, 70, 630, { size: 34, width: 370 });
    box(ctx, W / 2 - 46, 782, 92, 92, "#2f6321", 46);
    icon(ctx, "mic", W / 2, 828, 52, "#ffffff");
  } else {
    box(ctx, 40, 250, W - 80, 220, "#dfefd4");
    icon(ctx, "check", W / 2, 320, 76, "#2f8a2f");
    write(ctx, s.saved, W / 2, 425, { size: 38, weight: 700, align: "center" });
    icon(ctx, "smile", W / 2, 590, 160, "#e69b12");
    write(ctx, s.happy, W / 2, 730, { size: 44, weight: 700, align: "center" });
  }
}

/** An enlarged view of the farmer's phone, floating beside them. */
export function PhoneScreen({ step, text, animate }: { step: number; text: ScreenText; animate: boolean }) {
  const group = useRef<THREE.Group>(null);
  const dots = useRef<THREE.Group>(null);
  const pop = useRef(1);
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  const curve = useMemo(
    () => new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.12, 1.43, 0.36), new THREE.Vector3(0.5, 1.9, 0.42), new THREE.Vector3(0.9, 1.6, 0.14)),
    [],
  );

  useEffect(() => {
    let current = true;
    const paint = () => {
      if (!current) return;
      draw(canvas.getContext("2d")!, step, text);
      texture.needsUpdate = true;
    };
    paint();
    logo.decode().then(paint, () => {});
    // Redraw once the Indic web fonts have arrived.
    const sample = Object.values(text).flat().join(" ");
    Promise.all(
      FAMILIES.flatMap((f) =>
        [600, 700].map((w) => document.fonts.load(`${w} 36px "${f}"`, sample)),
      ),
    ).then(paint, () => {});
    pop.current = animate ? 0 : 1;
    return () => {
      current = false;
    };
  }, [step, text, canvas, texture, animate]);

  useFrame(({ clock }, delta) => {
    const time = animate ? clock.elapsedTime : 0;
    pop.current = Math.min(1, pop.current + delta * 2.5);
    if (group.current) {
      group.current.position.y = 1.34 + Math.sin(time * 1.4) * 0.025;
      group.current.scale.setScalar(0.84 * (0.92 + 0.08 * (1 - Math.pow(1 - pop.current, 3))));
    }
    dots.current?.children.forEach((dot, i) => {
      const t = (time * 0.45 + i / 8) % 1;
      dot.position.copy(curve.getPoint(t));
      dot.scale.setScalar(0.25 + Math.sin(t * Math.PI) * 0.6);
    });
  });

  return (
    <>
      <group ref={dots}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.016, 10, 10]} />
            <meshBasicMaterial color="#fff3b0" />
          </mesh>
        ))}
      </group>
      <group ref={group} position={[1.22, 1.34, 0.05]} rotation={[0, -0.24, 0]}>
        <RoundedBox args={[0.84, 1.37, 0.055]} radius={0.027}>
          <meshStandardMaterial color="#17212b" roughness={0.35} metalness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, 0.031]}>
          <planeGeometry args={[0.768, 1.28]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}
