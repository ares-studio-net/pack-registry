/**
 * Validates every registry.json against schema + semantic rules.
 *
 *   tsx scripts/validate.ts
 *
 * Exit code is non-zero if any hard rule fails. Warnings never fail the run.
 *
 * Hard failures:
 *   - schema violation
 *   - duplicate id within a product
 *   - duplicate codepoint within a product
 *   - codepoint outside the PUA (E000-F8FF)
 *   - revision not incremented when a glyph codepoint changed vs. the base branch
 * Warnings:
 *   - codepoint outside the product's reservedRanges (relocations may leave the range)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import Ajv from "ajv";
import {
  discoverRegistries,
  inPua,
  inRanges,
  REPO_ROOT,
  type ProductRegistry,
  type DiscoveredRegistry,
} from "./lib.ts";

const BASE_REF = process.env.BASE_REF || "origin/main";

const errors: string[] = [];
const warnings: string[] = [];

function loadSchema(name: string): object {
  return JSON.parse(readFileSync(join(REPO_ROOT, "schema", name), "utf8"));
}

/** Read a registry.json as it existed on the base branch, or null if new/unavailable. */
function baseRegistry(relPath: string): ProductRegistry | null {
  try {
    const raw = execFileSync("git", ["show", `${BASE_REF}:${relPath}`], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(raw) as ProductRegistry;
  } catch {
    return null;
  }
}

function validateSemantics(reg: DiscoveredRegistry): void {
  const { data, relPath } = reg;
  const tag = `[${relPath}]`;

  if (data.product !== reg.product) {
    errors.push(`${tag} product "${data.product}" does not match folder "${reg.product}"`);
  }

  // duplicate ids
  const seenIds = new Map<string, number>();
  for (const g of data.glyphs) seenIds.set(g.id, (seenIds.get(g.id) ?? 0) + 1);
  for (const [id, n] of seenIds) if (n > 1) errors.push(`${tag} duplicate id "${id}" (${n}x)`);

  // duplicate codepoints
  const seenCp = new Map<string, number>();
  for (const g of data.glyphs) seenCp.set(g.codepoint, (seenCp.get(g.codepoint) ?? 0) + 1);
  for (const [cp, n] of seenCp) if (n > 1) errors.push(`${tag} duplicate codepoint "${cp}" (${n}x)`);

  // PUA + reservedRanges
  for (const g of data.glyphs) {
    if (!inPua(g.codepoint)) {
      errors.push(`${tag} glyph "${g.id}" codepoint ${g.codepoint} outside PUA E000-F8FF`);
    } else if (!inRanges(g.codepoint, data.reservedRanges)) {
      warnings.push(
        `${tag} glyph "${g.id}" codepoint ${g.codepoint} outside reservedRanges (allowed, e.g. after relocation)`,
      );
    }
  }
  for (const r of data.reservedRanges) {
    if (!inPua(r.from) || !inPua(r.to)) {
      errors.push(`${tag} reservedRange ${r.from}-${r.to} outside PUA E000-F8FF`);
    }
    if (parseInt(r.from, 16) > parseInt(r.to, 16)) {
      errors.push(`${tag} reservedRange ${r.from}-${r.to} has from > to`);
    }
  }

  // revision bump check vs base branch
  const base = baseRegistry(relPath);
  if (base) {
    const baseCp = new Map(base.glyphs.map((g) => [g.id, g.codepoint]));
    let codepointChanged = false;
    const changedDetail: string[] = [];
    for (const g of data.glyphs) {
      const prev = baseCp.get(g.id);
      if (prev !== undefined && prev !== g.codepoint) {
        codepointChanged = true;
        changedDetail.push(`${g.id} ${prev}->${g.codepoint}`);
      }
    }
    // also treat a removed glyph as a codepoint change (frees a slot)
    for (const g of base.glyphs) {
      if (!data.glyphs.some((x) => x.id === g.id)) {
        codepointChanged = true;
        changedDetail.push(`${g.id} removed`);
      }
    }
    if (codepointChanged && data.revision <= base.revision) {
      errors.push(
        `${tag} codepoint(s) changed (${changedDetail.join(", ")}) but revision not incremented ` +
          `(base ${base.revision}, current ${data.revision}); bump revision`,
      );
    }
    // invariant: shortcodes must never change for an existing id
    const baseSc = new Map(base.glyphs.map((g) => [g.id, g.shortcode]));
    for (const g of data.glyphs) {
      const prev = baseSc.get(g.id);
      if (prev !== undefined && prev !== g.shortcode) {
        errors.push(`${tag} shortcode for id "${g.id}" changed ${prev} -> ${g.shortcode}; shortcodes are immutable`);
      }
    }
  }
}

function main(): void {
  const ajv = new Ajv({ allErrors: true });
  const validateRegistry = ajv.compile(loadSchema("registry.schema.json"));

  const registries = discoverRegistries();
  if (registries.length === 0) {
    console.error("No registry.json files found.");
    process.exit(1);
  }

  for (const reg of registries) {
    if (!validateRegistry(reg.data)) {
      for (const e of validateRegistry.errors ?? []) {
        errors.push(`[${reg.relPath}] schema${e.instancePath} ${e.message}`);
      }
    }
    validateSemantics(reg);
  }

  for (const w of warnings) console.warn(`WARN  ${w}`);
  for (const e of errors) console.error(`ERROR ${e}`);

  console.log(
    `\nValidated ${registries.length} registry file(s): ${errors.length} error(s), ${warnings.length} warning(s).`,
  );
  if (errors.length > 0) process.exit(1);
}

main();
