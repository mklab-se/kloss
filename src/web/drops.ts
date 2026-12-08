/**
 * The drop animation: klossar fall from the sky, land with a small squash, and leave a fading
 * ring. A few drops fall one after another, speeding up as the queue grows (see drop-timing.ts).
 * A burst (a big model sent in parts, or Drop again) is scheduled instead, many in the air at
 * once, so it is done within seconds however many klossar it holds (see replay-timing.ts).
 */
import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry } from "three";
import { SIZES } from "../core/format.ts";
import { KLOSS_HEIGHT, type PlacedKloss } from "../core/types.ts";
import { dropTiming } from "./drop-timing.ts";
import { klossMaterial } from "./instances.ts";
import { klossGeometry } from "./kloss-geometry.ts";
import { REPLAY_FALL_MS, replayStart } from "./replay-timing.ts";
import type { KlossScene } from "./scene.ts";

const FALL_HEIGHT = 30;
const RING_MS = 450;
/** From this many waiting drops on, they join the schedule instead of falling one by one. */
const BURST = 8;
/** Up to this many scheduled drops, each lands with a ring. */
const RING_LIMIT = 400;

interface Falling {
  kloss: PlacedKloss;
  mesh: Mesh;
  start: number;
  fallMs: number;
  settleMs: number;
  landed: boolean;
  /** Part of a replay: the kloss is already in the model, hidden until it lands. */
  replay?: boolean;
  ring: boolean;
}

interface Scheduled {
  kloss: PlacedKloss;
  /** When it starts falling (ms, performance.now()). */
  at: number;
  /** Part of a replay (already in the model, hidden) rather than a new drop. */
  replay: boolean;
}

interface Ring {
  mesh: Mesh<RingGeometry, MeshBasicMaterial>;
  start: number;
  size: number;
}

export class DropQueue {
  private readonly waiting: PlacedKloss[] = [];
  private readonly active: Falling[] = [];
  private readonly rings: Ring[] = [];
  private readonly ringGeometry = new RingGeometry(0.8, 1, 48);
  /** Klossar still to start falling, in order, with when. */
  private scheduled: Scheduled[] = [];
  private scheduledRings = true;

  constructor(private readonly view: KlossScene) {}

  push(k: PlacedKloss): void {
    this.waiting.push(k);
  }

  /**
   * Where kloss `index`'s underside is right now: high up while it waits or falls, and null when
   * it is not (or no longer) falling.
   */
  bottomOf(index: number): number | null {
    if (this.waiting.some((k) => k.index === index)) return Number.POSITIVE_INFINITY;
    if (this.scheduled.some((s) => s.kloss.index === index)) return Number.POSITIVE_INFINITY;
    const f = this.active.find((a) => a.kloss.index === index);
    if (!f || f.landed) return null;
    return f.mesh.position.y;
  }

  get pending(): number {
    return this.waiting.length + this.active.length + this.scheduled.length;
  }

  /** How many klossar of a replay have not landed yet (they are in the model, but hidden). */
  get replayHidden(): number {
    return (
      this.scheduled.filter((s) => s.replay).length +
      this.active.filter((f) => f.replay && !f.landed).length
    );
  }

  get replaying(): boolean {
    return this.scheduled.some((s) => s.replay) || this.active.some((f) => f.replay);
  }

  /**
   * Drops the whole model again, for fun. The scene shows `klossar` with every kloss hidden (so
   * bounds and the camera stay put), and each one appears as it lands.
   */
  replay(klossar: readonly PlacedKloss[], now: number): void {
    this.clear();
    const ordered = [...klossar].sort((a, b) => a.index - b.index);
    this.view.setModel(ordered, new Set(ordered.map((k) => k.index)));
    this.scheduled = ordered.map((kloss) => ({ kloss, at: now, replay: true }));
    this.reschedule(now);
  }

  /**
   * Spreads everything not yet falling evenly from now, as one burst: a part that arrives while
   * the last one still drops makes the whole rest faster, so the view never falls far behind.
   */
  private reschedule(now: number): void {
    const n = this.scheduled.length;
    this.scheduledRings = n <= RING_LIMIT;
    this.scheduled.forEach((s, i) => {
      s.at = now + replayStart(i, n);
    });
  }

  clear(): void {
    this.scheduled = [];
    this.waiting.length = 0;
    for (const f of this.active) this.view.scene.remove(f.mesh);
    this.active.length = 0;
    for (const r of this.rings) this.dispose(r);
    this.rings.length = 0;
  }

  private dispose(r: Ring): void {
    this.view.scene.remove(r.mesh);
    r.mesh.material.dispose();
  }

  private startNext(now: number): void {
    const k = this.waiting.shift();
    if (!k) return;
    const timing = dropTiming(this.waiting.length + 1);
    if (timing === "snap") {
      this.view.add(k);
      return;
    }
    const mesh = new Mesh(klossGeometry(k.size), klossMaterial(k.color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(k.x, k.level * KLOSS_HEIGHT + FALL_HEIGHT, k.y);
    this.view.scene.add(mesh);
    this.active.push({ kloss: k, mesh, start: now, ...timing, landed: false, ring: true });
  }

  private ring(k: PlacedKloss, now: number): void {
    const { w, d } = SIZES[k.size];
    const mesh = new Mesh(
      this.ringGeometry,
      new MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(k.x + w / 2, k.level * KLOSS_HEIGHT + 0.02, k.y + d / 2);
    this.view.scene.add(mesh);
    this.rings.push({ mesh, start: now, size: Math.max(w, d) * 0.6 });
  }

  /** Advances the animation. Returns true while anything is moving. */
  update(now: number): boolean {
    // A burst joins the schedule (and so does anything after it, to keep the order).
    if (this.waiting.length >= BURST || (this.waiting.length > 0 && this.scheduled.length > 0)) {
      for (const kloss of this.waiting) this.scheduled.push({ kloss, at: now, replay: false });
      this.waiting.length = 0;
      this.reschedule(now);
    }
    // Scheduled klossar start on time, many in the air at once.
    while (this.scheduled.length > 0 && (this.scheduled[0]?.at ?? Infinity) <= now) {
      const s = this.scheduled.shift();
      if (!s) break;
      const k = s.kloss;
      const mesh = new Mesh(klossGeometry(k.size), klossMaterial(k.color));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(k.x, k.level * KLOSS_HEIGHT + FALL_HEIGHT, k.y);
      this.view.scene.add(mesh);
      const settleMs = Math.round(REPLAY_FALL_MS / 3);
      this.active.push({
        kloss: k,
        mesh,
        start: s.at,
        fallMs: REPLAY_FALL_MS,
        settleMs,
        landed: false,
        replay: s.replay,
        ring: this.scheduledRings,
      });
    }
    // The next drop starts once the current one has landed (its settle overlaps).
    if (this.waiting.length > 0 && this.active.every((f) => f.landed)) {
      this.startNext(now);
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const f = this.active[i];
      if (!f) continue;
      const { w, d } = SIZES[f.kloss.size];
      const land = f.kloss.level * KLOSS_HEIGHT;
      const t = now - f.start;
      if (t < f.fallMs) {
        const p = t / f.fallMs;
        f.mesh.position.y = land + FALL_HEIGHT * (1 - p * p);
        continue;
      }
      if (!f.landed) {
        f.landed = true;
        if (f.ring) this.ring(f.kloss, now);
      }
      const q = Math.min(1, (t - f.fallMs) / Math.max(1, f.settleMs));
      const squash = Math.sin(Math.PI * q) * (1 - q);
      const sy = 1 - 0.14 * squash;
      const sxz = 1 + 0.05 * squash;
      f.mesh.scale.set(sxz, sy, sxz);
      f.mesh.position.set(f.kloss.x - ((sxz - 1) * w) / 2, land, f.kloss.y - ((sxz - 1) * d) / 2);
      if (q >= 1) {
        this.view.scene.remove(f.mesh);
        this.active.splice(i, 1);
        if (f.replay) this.view.reveal(f.kloss);
        else this.view.add(f.kloss);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (!r) continue;
      const p = (now - r.start) / RING_MS;
      if (p >= 1) {
        this.dispose(r);
        this.rings.splice(i, 1);
        continue;
      }
      const s = r.size * (1 + 0.8 * p);
      r.mesh.scale.set(s, s, 1);
      r.mesh.material.opacity = 0.6 * (1 - p);
    }

    const moving =
      this.active.length > 0 ||
      this.rings.length > 0 ||
      this.waiting.length > 0 ||
      this.scheduled.length > 0;
    if (moving) this.view.requestRender();
    return moving;
  }
}
