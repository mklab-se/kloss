/**
 * kloss as an MCP server (Model Context Protocol), for agents working on .kl files: the file is
 * the model, and the tools take its whole text (visualize, render, check, optimize). Sessions
 * stay inside: visualize keeps one per person and file name. The REST API offers far more
 * (single drops, undo, sessions, chickens); the MCP offers what fits the work, on purpose.
 * Streamable HTTP, stateless, plain JSON answers (no MCP sessions, no streams), which every MCP
 * client supports. It also serves the kloss skill (Skills over MCP, see skill.ts) and its files
 * as resources. The endpoint exists only while the host has turned MCP on (see http.ts). `kloss mcp` speaks the same messages on stdio.
 */
import { checkModel } from "../core/check.ts";
import { FormatError, formatModel, parseModel } from "../core/format.ts";
import { placeAll } from "../core/landing.ts";
import { optimize } from "../core/optimize.ts";
import { MAX_KLOSSAR, type PlacedKloss } from "../core/types.ts";
import { FORMAT, INSTRUCTIONS, PART_LINES } from "./guide.ts";
import { LimitError, UndoError } from "./model.ts";
import { renderModel, VIEWS, type View } from "./render.ts";
import type { Session, SessionStore } from "./sessions.ts";
import { getSkill, listResources, listSkills, readResource, SKILLS_EXTENSION } from "./skill.ts";

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const modelArg = {
  type: "string",
  description: `The model as .kl text, exactly as the file has it (a file of more than ${PART_LINES} lines: one part of it, see append).`,
};
const nameArg = {
  type: "string",
  description:
    'Which model this is, usually its file name (like "bridge.kl"). The same name updates the same view.',
};
const sentArg = {
  type: "string",
  description: `The model as .kl text, exactly as the file has it. Leave it out to use the model last visualized under name (for files of more than ${PART_LINES} lines).`,
};
const sentNameArg = {
  type: "string",
  description:
    'Which model this is, usually its file name (like "bridge.kl"). Without model: the model visualized under this name.',
};

const TOOLS = [
  {
    name: "kloss_format",
    title: "How kloss models are written",
    description:
      "The .kl line format and the landing rule. Read it before writing or changing a .kl file.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "visualize",
    title: "Visualize a model in 3D",
    description:
      "Shows a model live in 3D in the browser and returns the link to share. Give the file name " +
      "as name: visualizing the same name again updates the same view (same link; an open tab " +
      "follows), and klossar added at the end of the file fall into place. A file of more than " +
      `${PART_LINES} lines goes in parts of at most ${PART_LINES} lines, every line exactly as ` +
      "the file has it: the first as usual, the next ones with append: true, from_line and the same name.",
    inputSchema: {
      type: "object",
      properties: {
        model: modelArg,
        name: nameArg,
        append: {
          type: "boolean",
          description:
            "This is the next part of a big model: add its lines after the parts sent before under the same name.",
        },
        from_line: {
          type: "integer",
          description:
            "With append: the line number in the file of this part's first line (the first part starts at line 1). kloss refuses a part that leaves a gap or repeats lines.",
        },
      },
      required: ["model", "name"],
      additionalProperties: false,
    },
  },
  {
    name: "render",
    title: "Render a picture of a model",
    description:
      "Renders a model as a PNG picture, so you can see what it looks like: from an angle (iso, " +
      "the default), or straight from the top, the front (+y) or the side (+x). Good for checking " +
      "the overall shape after a change. Give the model's text, or only the name of a model you " +
      "have visualized.",
    inputSchema: {
      type: "object",
      properties: {
        model: sentArg,
        name: sentNameArg,
        view: {
          type: "string",
          enum: [...VIEWS],
          description: "iso (default), top, front or side.",
        },
        size: { type: "integer", description: "Longest side in pixels, 64 to 2048 (default 512)." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "check",
    title: "Check a model",
    description:
      "Checks a model like a linter: whether every line is valid (and which line is not), how " +
      "many klossar it has, its footprint and height, the colors and sizes it uses, and how many " +
      "klossar an optimize would save. Give the model's text, or only the name of a model you " +
      "have visualized.",
    inputSchema: {
      type: "object",
      properties: { model: sentArg, name: sentNameArg },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "optimize",
    title: "Optimize a model",
    description:
      "Returns the model with fewer, bigger klossar where it looks and stands exactly the same " +
      "(klossar of the same color side by side on a level merge: two 2x2 into a 2x4, and so on). " +
      "Write the returned model text back to the file. Comments are not kept. With the name of a " +
      "model that is visualized, its view shows the merge happen; give only the name to optimize " +
      "that model as it is.",
    inputSchema: {
      type: "object",
      properties: { model: sentArg, name: sentNameArg },
      additionalProperties: false,
    },
  },
];

export interface McpContext {
  sessions: SessionStore;
  /** Who is calling (when login is on). */
  email?: string;
  baseUrl: string;
  version: string;
  /** Called after every visualize with the whole model (kloss serve --save-models keeps it). */
  onVisualized?: (who: string, name: string, session: Session) => void;
}

interface CallResult {
  content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[];
  isError?: boolean;
}

const json = (value: unknown): CallResult => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
});
const failure = (text: string): CallResult => ({
  isError: true,
  content: [{ type: "text", text }],
});

function errorText(e: unknown): string {
  if (e instanceof FormatError || e instanceof LimitError || e instanceof UndoError)
    return e.message;
  throw e;
}

/** How many lines of a file `text` is (a final newline does not start another line). */
function lineCount(text: string): number {
  return text.replace(/\r?\n$/, "").split(/\r?\n/).length;
}

function callTool(name: string, args: Record<string, unknown>, ctx: McpContext): CallResult {
  const url = (code: string) => `${ctx.baseUrl}/s/${code}`;
  const who = ctx.email || "-";
  const viewName = () => (typeof args.name === "string" ? args.name.trim() : "");
  /** The model text sent, if any (a file name is not a model: kloss cannot read files). */
  const sent = (): string | undefined => {
    if (args.model === undefined) return undefined;
    if (typeof args.model !== "string") throw new McpToolError("Give the model as .kl text.");
    if (/^[^\s|,]+\.kl$/i.test(args.model.trim()))
      throw new McpToolError(
        `"${args.model.trim()}" is a file name. kloss cannot read your files: send the file's text as model (a big file in parts, with visualize and append).`,
      );
    return args.model;
  };
  const model = () => {
    const text = sent();
    if (text === undefined) throw new McpToolError("Give the model as .kl text.");
    return text;
  };
  /** The model visualized under name, for a call that leaves model out. */
  const visualized = () => {
    const label = viewName();
    const s = label ? ctx.sessions.named(who, label) : undefined;
    if (!s)
      throw new McpToolError(
        label
          ? `No model is visualized as "${label}" (it may have expired). Send the model's text, or visualize it first (in parts if it is big).`
          : "Give the model as .kl text, or the name of a model you have visualized.",
      );
    return s;
  };
  try {
    switch (name) {
      case "kloss_format":
        return { content: [{ type: "text", text: FORMAT }] };
      case "visualize": {
        const text = model();
        const label = viewName() || "model";
        const existing = ctx.sessions.named(who, label);
        if (args.append === true) {
          if (!existing)
            return failure(
              `No model called "${label}" to add to (it may have expired). Send the first part without append.`,
            );
          const from = typeof args.from_line === "number" ? args.from_line : undefined;
          const expected = (existing.linesReceived ?? 0) + 1;
          if (from === undefined)
            return failure(
              `Give from_line with append: the file's line number of this part's first line (the next part starts at line ${expected}).`,
            );
          if (from !== expected)
            return failure(
              `This part starts at line ${from}, but the parts so far end at line ${expected - 1}: send the part that starts at line ${expected}. Nothing was added.`,
            );
          const added = existing.model.append(text, ctx.email);
          existing.linesReceived = expected - 1 + lineCount(text);
          ctx.onVisualized?.(who, label, existing);
          return json({
            url: url(existing.code),
            name: label,
            klossar: existing.model.klossar.length,
            view: `part added: ${added} klossar (they fall into place in an open tab)`,
            lines_received: existing.linesReceived,
            next_from_line: existing.linesReceived + 1,
            note: "If the file has more lines, send the next part now, from next_from_line.",
          });
        }
        if (existing) {
          const { change, added } = existing.model.show(text, ctx.email);
          existing.linesReceived = lineCount(text);
          ctx.onVisualized?.(who, label, existing);
          return json({
            url: url(existing.code),
            name: label,
            klossar: existing.model.klossar.length,
            view:
              change === "added"
                ? `updated: ${added} klossar added (they fall into place in an open tab)`
                : change === "unchanged"
                  ? "unchanged since it was last visualized"
                  : "updated: the whole model was replaced",
          });
        }
        const s = ctx.sessions.create(text, ctx.email);
        s.linesReceived = lineCount(text);
        ctx.sessions.setNamed(who, label, s);
        ctx.onVisualized?.(who, label, s);
        return json({
          url: url(s.code),
          name: label,
          klossar: s.model.klossar.length,
          view: "new: open the link to see it",
          lines_received: s.linesReceived,
          next_from_line: s.linesReceived + 1,
        });
      }
      case "render": {
        const view = (typeof args.view === "string" ? args.view : "iso") as View;
        if (!VIEWS.includes(view))
          return failure(`Unknown view "${view}"; use ${VIEWS.join(", ")}.`);
        const size = typeof args.size === "number" ? args.size : 512;
        const text = sent();
        let klossar: readonly PlacedKloss[];
        if (text === undefined) klossar = visualized().model.klossar;
        else {
          const inputs = parseModel(text);
          if (inputs.length > MAX_KLOSSAR)
            return failure(`A model holds at most ${MAX_KLOSSAR} klossar.`);
          klossar = placeAll(inputs);
        }
        const png = renderModel(klossar, { view, size });
        return {
          content: [
            { type: "image", data: Buffer.from(png).toString("base64"), mimeType: "image/png" },
            { type: "text", text: `The ${view} view, ${klossar.length} klossar.` },
          ],
        };
      }
      case "check": {
        const text = sent();
        const report = checkModel(text ?? visualized().model.text());
        if (report.ok) return json(report);
        // the problem first, in words; then the report
        return {
          isError: true,
          content: [
            { type: "text", text: report.error },
            { type: "text", text: JSON.stringify(report, null, 2) },
          ],
        };
      }
      case "optimize": {
        const text = sent();
        const label = viewName();
        const s =
          text === undefined ? visualized() : label ? ctx.sessions.named(who, label) : undefined;
        if (s) {
          // the view shows the model as sent, then the merge happens in front of the viewer
          if (text !== undefined) s.model.show(text, ctx.email);
          const r = s.model.optimize();
          return json({
            before: r.before,
            after: r.after,
            saved: r.before - r.after,
            url: url(s.code),
            model: s.model.text(),
          });
        }
        const inputs = parseModel(text ?? "");
        if (inputs.length > MAX_KLOSSAR)
          return failure(`A model holds at most ${MAX_KLOSSAR} klossar.`);
        const r = optimize(inputs);
        return json({
          before: r.before,
          after: r.after,
          saved: r.before - r.after,
          model: formatModel(r.klossar),
        });
      }
      default:
        return failure(`Unknown tool ${name}`);
    }
  } catch (e) {
    if (e instanceof McpToolError) return failure(e.message);
    return failure(errorText(e));
  }
}

class McpToolError extends Error {}

export interface RpcMessage {
  jsonrpc: "2.0";
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

/** Answers one JSON-RPC message; null for notifications (no id). */
export function handleMcp(msg: RpcMessage, ctx: McpContext): Record<string, unknown> | null {
  if (!msg || msg.id === undefined || !msg.method) return null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id, result });
  const fail = (code: number, message: string) => ({
    jsonrpc: "2.0",
    id: msg.id ?? null,
    error: { code, message },
  });
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: {
          tools: { listChanged: false },
          resources: {},
          extensions: { [SKILLS_EXTENSION]: {} },
        },
        serverInfo: { name: "kloss", title: "kloss", version: ctx.version },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      if (!TOOLS.some((t) => t.name === name)) return fail(-32602, `Unknown tool ${name}`);
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      return ok(callTool(name, args, ctx));
    }
    case "skills/list":
      return ok(listSkills());
    case "skills/get": {
      const uri = String(msg.params?.uri ?? "");
      const skill = getSkill(uri);
      return skill ? ok(skill) : fail(-32602, `Unknown skill ${uri}`);
    }
    case "resources/list":
      return ok(listResources());
    case "resources/templates/list":
      return ok({ resultType: "complete", resourceTemplates: [] });
    case "resources/read": {
      const uri = String(msg.params?.uri ?? "");
      const read = readResource(uri);
      return read ? ok(read) : fail(-32002, `Resource not found: ${uri}`);
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

/**
 * The log line for a tool call (who called which tool, for which model, and whether it was
 * refused and why), or null when `msg` is not a tool call.
 */
export function toolCallLine(
  msg: RpcMessage,
  answer: Record<string, unknown> | null,
  who?: string,
): string | null {
  if (msg?.method !== "tools/call") return null;
  const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  // which model: its name (a file name) when there is one
  const code = typeof args.name === "string" && args.name.trim() ? ` ${args.name.trim()}` : "";
  const result = answer?.result as { isError?: boolean; content?: { text?: string }[] } | undefined;
  const refused = result?.isError
    ? ` (refused: ${(result.content?.[0]?.text ?? "").slice(0, 120)})`
    : "";
  return `mcp: ${who || "-"} ${String(msg.params?.name ?? "?")}${code}${refused}`;
}
