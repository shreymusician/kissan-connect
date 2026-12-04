import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../lib/i18n";

export type Spot = [lat: number, lon: number];

/** One pin: a short label beside it, and more once it is tapped. */
export interface Mark {
  at: Spot;
  /** Name and figure, a line for each */
  rows: [string, string][];
  foot: string;
  title: string;
  details: { heading: string; lines: string[] }[];
}

const INDIA: Spot = [22.5, 79];
/** With more pins than this, labels are shown only where there is room; every pin still opens. */
const CROWDED = 8;

/** Market names come from outside, so labels are built as elements and never as markup. */
function el(tag: string, className: string, ...children: (Node | string)[]) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

type Box = [left: number, top: number, right: number, bottom: number];
interface Pin { at: Spot; label: HTMLElement; line: HTMLElement }
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** The eight ways a label can sit around its pin, as multiples of its width and height. */
const SIDES: [number, number][] = [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]];
const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

/**
 * Places each label near its pin where it covers the least: close by when there is room, further out
 * where towns crowd together. A line ties it back to its pin.
 */
function arrange(map: L.Map, pins: Pin[]) {
  const { x: width, y: height } = map.getSize();
  const points = pins.map(({ at }) => map.latLngToContainerPoint(at));
  const dots: Box[] = points.map((p) => [p.x - 12, p.y - 12, p.x + 12, p.y + 12]);
  const labels: Box[] = [];
  const crowded = pins.length > CROWDED;
  pins.forEach(({ label, line }, n) => {
    const p = points[n]!;
    label.style.visibility = line.style.visibility = "";
    const [w, h] = [label.offsetWidth, label.offsetHeight];
    let best = { x: 0, y: 0, cost: Infinity };
    let clear = false;
    for (const gap of crowded ? [14, 30] : [14, 36, 64, 96]) {
      for (const [sx, sy] of SIDES) {
        const x = sx * (w / 2 + gap) - w / 2;
        const y = sy * (h / 2 + gap) - h / 2;
        const box: Box = [p.x + x, p.y + y, p.x + x + w, p.y + y + h];
        // A hidden pin is the worst outcome, then a label cut off by the edge.
        const covering =
          labels.reduce((sum, other) => sum + overlap(box, other) * 2, 0) +
          dots.reduce((sum, other) => sum + overlap(box, other) * 8, 0) +
          (w * h - overlap(box, [4, 4, width - 4, height - 4])) * 6;
        const cost = covering + gap * 6;
        if (cost < best.cost) {
          best = { x, y, cost };
          clear = covering < 1;
        }
      }
    }
    if (crowded && !clear) {
      label.style.visibility = line.style.visibility = "hidden";
      return;
    }
    label.style.transform = `translate(${best.x}px, ${best.y}px)`;
    const [nx, ny] = [clamp(0, best.x, best.x + w), clamp(0, best.y, best.y + h)];
    line.style.width = `${Math.hypot(nx, ny)}px`;
    line.style.transform = `rotate(${Math.atan2(ny, nx)}rad)`;
    labels.push([p.x + best.x, p.y + best.y, p.x + best.x + w, p.y + best.y + h]);
  });
}

/** Prices pinned where they were reported, on OpenStreetMap. "marks" must keep its identity between renders. */
export default function CropMap({ marks, you }: { marks: Mark[]; you: { at: Spot; label: string } | null }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pins = useRef<Pin[]>([]);
  const framed = useRef("");
  // The map's makers must be credited. It shows briefly, then folds away behind a small button.
  const [credit, setCredit] = useState(true);
  useEffect(() => {
    if (!credit) return;
    const timer = window.setTimeout(() => setCredit(false), 5000);
    return () => window.clearTimeout(timer);
  }, [credit]);

  useEffect(() => {
    // The wheel scrolls the page; the map has buttons and pinching for zoom.
    const made = L.map(box.current!, { scrollWheelZoom: false, attributionControl: false }).setView(INDIA, 4);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(made);
    layer.current = L.layerGroup().addTo(made);
    made.on("moveend zoomend resize", () => arrange(made, pins.current));
    const watch = new ResizeObserver(() => made.invalidateSize());
    watch.observe(box.current!);
    map.current = made;
    return () => {
      watch.disconnect();
      made.remove();
      map.current = null;
      framed.current = "";
    };
  }, []);

  useEffect(() => {
    const on = map.current!;
    const group = layer.current!;
    group.clearLayers();
    pins.current = [];

    const pin = (at: Spot, dot: string, label: HTMLElement, name: string) => {
      const line = el("span", "kc-line");
      const marker = L.marker(at, { icon: L.divIcon({ className: "kc-pin", iconSize: [0, 0], html: el("div", "", line, el("span", `kc-dot ${dot}`), label) }), title: name, alt: name }).addTo(group);
      pins.current.push({ at, label, line });
      return marker;
    };

    for (const mark of marks) {
      const label = el("span", "kc-label", ...mark.rows.map(([name, figure]) => el("span", "kc-crop", el("b", "", name), el("b", "kc-money", figure))), el("span", "kc-town", mark.foot));
      const details = el("div", "kc-details", el("b", "", mark.title), ...mark.details.map(({ heading, lines }) => el("p", "", el("b", "", heading), ...lines.flatMap((text) => [el("br", ""), text]))));
      pin(mark.at, "", label, `${mark.rows.map(([name]) => name).join(", ")}: ${mark.foot}`).bindPopup(details, { offset: [0, -6], maxHeight: 240 });
    }
    // Placed last, so the crops get the best spots for their labels.
    if (you) pin(you.at, "kc-dot-you", el("span", "kc-label kc-label-you", you.label), you.label);

    const spots = pins.current.map((p) => p.at);
    const key = spots.join(";");
    // Only new places move the map; a refresh of prices leaves the farmer's own panning alone.
    if (spots.length && key !== framed.current) {
      framed.current = key;
      on.fitBounds(L.latLngBounds(spots), { padding: [44, 44], maxZoom: 11, animate: false });
    }
    arrange(on, pins.current);
  }, [marks, you?.at.join(), you?.label]);

  // Dragging the map must not turn the page behind it; "isolate" keeps its layers under the bars.
  return (
    <div data-no-swipe className="relative isolate">
      <div ref={box} role="region" aria-label={t("dash.myCrops")} className="isolate h-[27rem] w-full overflow-hidden rounded-panel border-2 border-leaf-600 sm:h-[30rem]" />
      <div className="absolute bottom-1.5 right-1.5 z-10 flex items-center gap-1">
        {credit && (
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="rounded-tag bg-white/90 px-2 py-1 text-[11px] text-stone-700">
            © OpenStreetMap
          </a>
        )}
        <button type="button" onClick={() => setCredit(!credit)} aria-expanded={credit} aria-label={t("map.credit")} className="grid size-8 cursor-pointer place-items-center rounded-full bg-white/90 text-stone-600">
          <Info aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
