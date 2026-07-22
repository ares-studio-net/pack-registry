import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export interface ReservedRange {
  from: string;
  to: string;
}

export interface RegistryGlyph {
  id: string;
  shortcode: string;
  codepoint: string;
  texture: string;
  since?: string;
}

export interface ProductRegistry {
  schema: number;
  product: string;
  revision: number;
  reservedRanges: ReservedRange[];
  glyphs: RegistryGlyph[];
}

export interface DiscoveredRegistry {
  /** Absolute path to registry.json */
  path: string;
  /** Repo-relative path, e.g. "ares-studio/ares-chat/registry.json" */
  relPath: string;
  /** Owner folder name */
  owner: string;
  /** Product folder name */
  product: string;
  data: ProductRegistry;
}

const IGNORED_DIRS = new Set(["node_modules", ".git", "schema", "scripts", "docs", ".github"]);

/**
 * Discover every `<owner>/<product>/registry.json` in the repo.
 * Owner and product folders are exactly two levels deep from the repo root.
 */
export function discoverRegistries(): DiscoveredRegistry[] {
  const out: DiscoveredRegistry[] = [];
  for (const owner of readdirSync(REPO_ROOT)) {
    if (IGNORED_DIRS.has(owner) || owner.startsWith(".")) continue;
    const ownerPath = join(REPO_ROOT, owner);
    if (!statSync(ownerPath).isDirectory()) continue;
    for (const product of readdirSync(ownerPath)) {
      const productPath = join(ownerPath, product);
      if (!statSync(productPath).isDirectory()) continue;
      const regPath = join(productPath, "registry.json");
      let raw: string;
      try {
        raw = readFileSync(regPath, "utf8");
      } catch {
        continue; // no registry.json here
      }
      out.push({
        path: regPath,
        relPath: `${owner}/${product}/registry.json`,
        owner,
        product,
        data: JSON.parse(raw) as ProductRegistry,
      });
    }
  }
  return out.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

export const PUA_MIN = 0xe000;
export const PUA_MAX = 0xf8ff;

export function cpToInt(cp: string): number {
  return parseInt(cp, 16);
}

export function inPua(cp: string): boolean {
  const n = cpToInt(cp);
  return n >= PUA_MIN && n <= PUA_MAX;
}

export function inRanges(cp: string, ranges: ReservedRange[]): boolean {
  const n = cpToInt(cp);
  return ranges.some((r) => n >= cpToInt(r.from) && n <= cpToInt(r.to));
}
