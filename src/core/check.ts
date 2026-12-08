/**
 * A report on a whole model, like a linter's: does it parse, how big is it, what is it made of,
 * and how much smaller it could be. Pure, for the MCP tool `check` and anything else.
 */
import { FormatError, parseModel, SIZES } from "./format.ts";
import { placeAll } from "./landing.ts";
import { optimize } from "./optimize.ts";
import { MAX_KLOSSAR } from "./types.ts";

export type CheckReport =
  | {
      ok: true;
      klossar: number;
      /** The floor area it covers, in pluppar, and how many levels high it is. */
      footprint: { x: [number, number]; y: [number, number]; width: number; depth: number };
      levels: number;
      colors: Record<string, number>;
      sizes: Record<string, number>;
      /** How many klossar an optimize would leave. */
      optimized: number;
      warnings: string[];
    }
  | { ok: false; error: string; line?: number };

export function checkModel(text: string): CheckReport {
  let inputs: ReturnType<typeof parseModel>;
  try {
    inputs = parseModel(text);
  } catch (e) {
    if (e instanceof FormatError) {
      const r: CheckReport = { ok: false, error: e.message };
      if (e.line !== undefined) r.line = e.line;
      return r;
    }
    throw e;
  }
  if (inputs.length > MAX_KLOSSAR) {
    return { ok: false, error: `${inputs.length} klossar; a model holds at most ${MAX_KLOSSAR}` };
  }
  const placed = placeAll(inputs);
  const warnings: string[] = [];
  if (!placed.length) warnings.push("the model is empty");
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let levels = 0;
  const colors: Record<string, number> = {};
  const sizes: Record<string, number> = {};
  for (const k of placed) {
    const { w, d } = SIZES[k.size];
    minX = Math.min(minX, k.x);
    maxX = Math.max(maxX, k.x + w - 1);
    minY = Math.min(minY, k.y);
    maxY = Math.max(maxY, k.y + d - 1);
    levels = Math.max(levels, k.level + 1);
    colors[k.color] = (colors[k.color] ?? 0) + 1;
    sizes[k.size] = (sizes[k.size] ?? 0) + 1;
  }
  const optimized = placed.length ? optimize(inputs).after : 0;
  if (optimized < placed.length) {
    warnings.push(
      `${placed.length - optimized} klossar could be saved by optimizing (${placed.length} -> ${optimized})`,
    );
  }
  return {
    ok: true,
    klossar: placed.length,
    footprint: placed.length
      ? { x: [minX, maxX], y: [minY, maxY], width: maxX - minX + 1, depth: maxY - minY + 1 }
      : { x: [0, 0], y: [0, 0], width: 0, depth: 0 },
    levels,
    colors,
    sizes,
    optimized,
    warnings,
  };
}
