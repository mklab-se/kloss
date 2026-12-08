/**
 * The kloss skill, served with the Skills over MCP extension (io.modelcontextprotocol/skills,
 * SEP-2640): a SKILL.md with how to work with .kl files through kloss, and the format as a
 * reference file. Every file is also a plain MCP resource (skill://kloss/...), so clients that
 * know resources but not skills can still offer it. The text comes from guide.ts, the same as the
 * server instructions and kloss_format.
 */
import { FORMAT, INSTRUCTIONS, PART_LINES } from "./guide.ts";

export const SKILLS_EXTENSION = "io.modelcontextprotocol/skills";

const NAME = "kloss";
const ROOT = `skill://${NAME}`;
export const SKILL_URI = `${ROOT}/SKILL.md`;
const FORMAT_URI = `${ROOT}/references/format.md`;

const DESCRIPTION =
  "Work with kloss models: .kl text files of klossar (bricks) that drop and land on each " +
  "other. Use it to visualize, render, check or optimize a .kl file with the kloss tools, or to " +
  "build or change a model by editing the file.";

const SKILL_MD = `---
name: ${NAME}
description: ${JSON.stringify(DESCRIPTION)}
---

# Working with kloss models

${INSTRUCTIONS}

## Building well

The format is in [references/format.md](references/format.md); read it before writing lines.

- Plan from the floor up, one level at a time. A kloss lands on the highest thing under its
  footprint, so drop what carries before what rests on it.
- Make walls strong by staggering: let each level's klossar cover the joints of the level below
  (like a brick wall). One plupp of overlap holds.
- An overhang is fine as long as one plupp rests on something.
- Use the long klossar (1x6, 1x8, 2x6, 2x8 and their turned forms) for walls, floors and roofs:
  fewer lines, fewer mistakes. Optimize can merge more afterwards.
- A roof: step each level one plupp inward from both sides until it closes.
- After a change, check the file, then visualize it with the same name so the open view follows.
- Files of more than ${PART_LINES} lines go to kloss in parts (see above), never in one call.
`;

const FORMAT_MD = `# The .kl format

${FORMAT}
`;

interface SkillFile {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  text: string;
}

const FILES: SkillFile[] = [
  {
    uri: SKILL_URI,
    name: NAME,
    description: DESCRIPTION,
    mimeType: "text/markdown",
    text: SKILL_MD,
  },
  {
    uri: FORMAT_URI,
    name: "kloss .kl format",
    description: "The .kl line format for kloss models, with an example.",
    mimeType: "text/markdown",
    text: FORMAT_MD,
  },
];

/** The text never changes while the server runs, so clients may keep it for a while. */
const CACHE = { ttlMs: 300_000, cacheScope: "public" } as const;

function digest(text: string): { digest: string; size: number } {
  const bytes = new TextEncoder().encode(text);
  const hex = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
  return { digest: `sha256:${hex}`, size: bytes.length };
}

function entry() {
  return {
    uri: SKILL_URI,
    frontmatter: { name: NAME, description: DESCRIPTION },
    resources: FILES.map((f) => ({ uri: f.uri, ...digest(f.text) })),
  };
}

/** The skills/list result. */
export function listSkills() {
  return { resultType: "complete", skills: [entry()], ...CACHE };
}

/** The skills/get result, or null for a URI that is not a skill kloss serves. */
export function getSkill(uri: string) {
  return uri === SKILL_URI ? { resultType: "complete", skill: entry(), ...CACHE } : null;
}

/** The resources/list result: the skill's files. */
export function listResources() {
  return {
    resultType: "complete",
    resources: FILES.map(({ uri, name, description, mimeType }) => ({
      uri,
      name,
      description,
      mimeType,
    })),
    ...CACHE,
  };
}

/** The resources/read result, or null for an unknown URI. */
export function readResource(uri: string) {
  const file = FILES.find((f) => f.uri === uri);
  if (!file) return null;
  return {
    resultType: "complete",
    contents: [{ uri: file.uri, mimeType: file.mimeType, text: file.text }],
    ...CACHE,
  };
}
