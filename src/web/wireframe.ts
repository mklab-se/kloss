/**
 * The workshop site's backdrop: the example castle as a glowing wireframe, slowly turning. Only
 * edges, never the real look of a model (participants see that for themselves later).
 */
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import castle from "../../examples/castle.kl" with { type: "text" };
import { parseModel } from "../core/format.ts";
import { placeAll } from "../core/landing.ts";
import { optimize } from "../core/optimize.ts";
import { KLOSS_HEIGHT } from "../core/types.ts";

const NEON: Record<string, string> = {
  red: "#ff3d6e",
  pink: "#ff3d8b",
  purple: "#b46bff",
  blue: "#4d7cff",
  azure: "#2de2e6",
  green: "#3dffa2",
  lime: "#b6ff3b",
  yellow: "#ffe53d",
  orange: "#ff9a3d",
};
const FALLBACK = ["#2de2e6", "#ff3d8b", "#b6ff3b", "#b46bff"];

/** Box edges for every kloss: 12 segments each, coloured per kloss. */
function edges(): BufferGeometry {
  const klossar = placeAll(optimize(parseModel(castle)).klossar);
  const pos: number[] = [];
  const col: number[] = [];
  const c = new Color();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const k of klossar) {
    const [w, d] = k.size.split("x").map(Number) as [number, number];
    minX = Math.min(minX, k.x);
    maxX = Math.max(maxX, k.x + w);
    minY = Math.min(minY, k.y);
    maxY = Math.max(maxY, k.y + d);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  klossar.forEach((k, i) => {
    const [w, d] = k.size.split("x").map(Number) as [number, number];
    const x0 = k.x - cx;
    const x1 = x0 + w;
    const z0 = k.y - cy;
    const z1 = z0 + d;
    const y0 = k.level * KLOSS_HEIGHT;
    const y1 = y0 + KLOSS_HEIGHT;
    const corners = [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
      [x0, y1, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
    ];
    const pairs = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
    c.set(NEON[k.color] ?? FALLBACK[i % FALLBACK.length] ?? "#2de2e6");
    // higher klossar glow a little brighter
    const glow = 0.35 + Math.min(0.65, k.level / 14);
    for (const p of pairs) {
      pos.push(...(corners[p] as number[]));
      col.push(c.r * glow, c.g * glow, c.b * glow);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

export function startWireframe(canvas: HTMLCanvasElement): void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return; // no WebGL: the page works without the backdrop
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 1, 500);
  const model = new Group();
  model.add(
    new LineSegments(
      edges(),
      new LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  model.rotation.x = 0.08;
  scene.add(model);

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the castle filling the view on narrow screens too
    const distance = w < h ? 120 : 82;
    camera.position.set(0, distance * 0.42, distance);
    // on wide screens the castle sits to the right, behind the text's end
    camera.lookAt(w > 900 ? -16 : 0, 4, 0);
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  resize();

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = performance.now();
  let built = 0;
  const total = (model.children[0] as LineSegments).geometry.attributes.position?.count ?? 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) model.rotation.y += dt * 0.12;
    // the wireframe draws itself in, level by level, when the page opens
    if (built < total) {
      built = still ? total : Math.min(total, built + Math.ceil(total * dt * 0.45));
      (model.children[0] as LineSegments).geometry.setDrawRange(0, built);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
