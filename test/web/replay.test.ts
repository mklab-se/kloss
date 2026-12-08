import { describe, expect, test } from "bun:test";
import { Scene } from "three";
import type { PlacedKloss } from "../../src/core/types.ts";
import { DropQueue } from "../../src/web/drops.ts";
import { REPLAY_FALL_MS, replaySpreadMs, replayStart } from "../../src/web/replay-timing.ts";
import type { KlossScene } from "../../src/web/scene.ts";

describe("replay timing", () => {
  test("a small model drops one kloss at a time, a big one within about 12 seconds", () => {
    expect(replaySpreadMs(3)).toBe(1200);
    expect(replaySpreadMs(40)).toBe(4400);
    expect(replaySpreadMs(2227)).toBe(12_000);
  });

  test("starts go in order, from 0 to the whole spread", () => {
    expect(replayStart(0, 1)).toBe(0);
    expect(replayStart(0, 50)).toBe(0);
    expect(replayStart(49, 50)).toBe(replaySpreadMs(50));
    for (let i = 1; i < 50; i++) expect(replayStart(i, 50)).toBeGreaterThan(replayStart(i - 1, 50));
  });
});

function fakeView() {
  const shown: number[] = [];
  let model: readonly PlacedKloss[] = [];
  const view = {
    scene: new Scene(),
    setModel(klossar: readonly PlacedKloss[], hidden?: ReadonlySet<number>) {
      model = klossar;
      shown.length = 0;
      for (const k of klossar) if (!hidden?.has(k.index)) shown.push(k.index);
    },
    reveal(k: PlacedKloss) {
      shown.push(k.index);
    },
    add(k: PlacedKloss) {
      shown.push(k.index);
    },
    requestRender() {},
  };
  return { view: view as unknown as KlossScene, shown, model: () => model };
}

const tower: PlacedKloss[] = [0, 1, 2].map((level) => ({
  index: level,
  level,
  x: 0,
  y: 0,
  size: "2x2",
  color: "red",
}));

describe("Drop again", () => {
  test("hides the whole model, then each kloss appears as it lands, in order", () => {
    const { view, shown, model } = fakeView();
    const drops = new DropQueue(view);
    drops.replay(tower, 0);
    expect(model()).toHaveLength(3);
    expect(shown).toEqual([]);
    expect(drops.replaying).toBe(true);
    expect(drops.replayHidden).toBe(3);
    let t = 0;
    while (drops.update(t) && t < 60_000) t += 16;
    expect(shown).toEqual([0, 1, 2]);
    expect(drops.replaying).toBe(false);
    expect(drops.replayHidden).toBe(0);
    expect(t).toBeLessThan(replaySpreadMs(3) + REPLAY_FALL_MS * 2 + 500);
  });

  test("a big burst of drops (a model sent in parts) is done within seconds", () => {
    const { view, shown } = fakeView();
    const drops = new DropQueue(view);
    const many = Array.from(
      { length: 500 },
      (_, i) => ({ ...tower[0], index: i, level: i }) as PlacedKloss,
    );
    for (const k of many) drops.push(k);
    let t = 0;
    while (drops.update(t) && t < 600_000) t += 16;
    expect(shown).toEqual(many.map((k) => k.index));
    expect(t).toBeLessThan(replaySpreadMs(500) + REPLAY_FALL_MS * 2 + 500);
  });

  test("drops during a replay keep the replay going and land after it, in order", () => {
    const { view, shown } = fakeView();
    const drops = new DropQueue(view);
    drops.replay(tower, 0);
    let t = 0;
    for (; t < 300; t += 16) drops.update(t);
    const more = [3, 4].map((i) => ({ ...tower[0], index: i, level: i }) as PlacedKloss);
    for (const k of more) drops.push(k);
    expect(drops.replaying).toBe(true);
    while (drops.update(t) && t < 60_000) t += 16;
    expect(shown).toEqual([0, 1, 2, 3, 4]);
  });

  test("a single drop still falls on its own", () => {
    const { view, shown } = fakeView();
    const drops = new DropQueue(view);
    drops.push(tower[0] as PlacedKloss);
    let t = 0;
    while (drops.update(t) && t < 60_000) t += 16;
    expect(shown).toEqual([0]);
    expect(t).toBeLessThan(1_500);
  });
});
