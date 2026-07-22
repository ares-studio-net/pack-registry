/**
 * Regenerates every product's TREE.md from its registry.json.
 *
 *   tsx scripts/gen-tree.ts          # write TREE.md files
 *   tsx scripts/gen-tree.ts --check  # exit 1 if any TREE.md is out of date (CI)
 *
 * TREE.md is machine-owned. Humans never edit it.
 */
import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { discoverRegistries, cpToInt, type DiscoveredRegistry } from "./lib.ts";

function pad(s: string, width: number): string {
  return s.length >= width ? s : s + " ".repeat(width - s.length);
}

export function renderTree(reg: DiscoveredRegistry): string {
  const { data } = reg;
  const glyphs = [...data.glyphs].sort((a, b) => cpToInt(a.codepoint) - cpToInt(b.codepoint));

  const ranges = data.reservedRanges
    .map((r) => `U+${r.from}–U+${r.to}`)
    .join(", ");

  const idW = Math.max(4, ...glyphs.map((g) => g.id.length));
  const scW = Math.max(6, ...glyphs.map((g) => g.shortcode.length));

  const lines: string[] = [];
  lines.push(`# ${data.product} — glyph registry (revision ${data.revision})`);
  lines.push("");
  lines.push(`Reserved ranges: ${ranges}`);
  lines.push("");
  lines.push("```");
  glyphs.forEach((g, i) => {
    const branch = i === glyphs.length - 1 && glyphs.length === 0 ? "└──" : "├──";
    lines.push(
      `${branch} ${pad(g.id, idW)}  ${pad(g.shortcode, scW)}  U+${g.codepoint}  ${g.texture}`,
    );
  });
  lines.push(`└── (${glyphs.length} glyph${glyphs.length === 1 ? "" : "s"} total)`);
  lines.push("```");
  lines.push("");
  return lines.join("\n");
}

function main(): void {
  const check = process.argv.includes("--check");
  const registries = discoverRegistries();
  let dirty = false;

  for (const reg of registries) {
    const treePath = join(reg.path, "..", "TREE.md");
    const next = renderTree(reg);
    let current = "";
    try {
      current = readFileSync(treePath, "utf8");
    } catch {
      /* file may not exist yet */
    }
    if (current === next) continue;

    if (check) {
      dirty = true;
      console.error(`TREE.md out of date: ${reg.owner}/${reg.product}/TREE.md`);
    } else {
      writeFileSync(treePath, next);
      console.log(`wrote ${reg.owner}/${reg.product}/TREE.md`);
    }
  }

  if (check && dirty) {
    console.error("\nRun `npm run gen-tree` and commit the result.");
    process.exit(1);
  }
  if (check) console.log(`All ${registries.length} TREE.md file(s) up to date.`);
}

main();
