# 03 — Registry Spec (`registry.json`)

> **Who reads this / when:** anyone editing a product registry or building a tool
> that consumes it. Schema:
> [`schema/registry.schema.json`](../schema/registry.schema.json).

## What it is

The **authoritative machine contract** for one product's glyphs. One file per
product at `<owner>/<product>/registry.json`. It is the proof half of the trust
model: the manifest claims identity, this file proves which codepoints the
product owns.

## Format

```json
{
  "schema": 1,
  "product": "ares-chat",
  "revision": 1,
  "reservedRanges": [{ "from": "E800", "to": "E9FF" }],
  "glyphs": [
    {
      "id": "fire",
      "shortcode": ":fire:",
      "codepoint": "E801",
      "texture": "assets/ares/textures/font/fire.png",
      "since": "1.0.0"
    }
  ]
}
```

## Fields

| Field            | Type   | Rules |
|------------------|--------|-------|
| `schema`         | int    | Registry format version. Only `1` is defined. |
| `product`        | string | `[a-z0-9-]+`. **Must equal the parent folder name.** |
| `revision`       | int    | ≥ 1. **Bump on ANY codepoint change.** |
| `reservedRanges` | array  | ≥ 1 range `{from,to}`, uppercase 4-hex, both inside `E000–F8FF`. |
| `glyphs`         | array  | The glyphs (see below). |

### Glyph

| Field       | Type   | Rules |
|-------------|--------|-------|
| `id`        | string | `[a-z0-9_]+`. **Immutable once published.** Primary key. |
| `shortcode` | string | `:[a-z0-9_]+:`. **Immutable once published.** |
| `codepoint` | string | Uppercase 4-hex, no `U+`. **Mutable.** Must be in the PUA. |
| `texture`   | string | Path inside the pack, `assets/….png`. |
| `since`     | string | Optional semver of the release that introduced the glyph. |

## Invariants — read this twice

> **`id` and `shortcode` NEVER change once published. `codepoint` MAY change.**

Consumers key on `id`. A codepoint move is the *point* of the system, not a
breaking change. Renaming an `id` or `shortcode`, however, breaks every consumer
and every player who typed it — so it is forbidden. To retire a glyph, remove it
(and bump `revision`); to rename, add a new glyph with a new `id`.

## `reservedRanges` policy

- Each product reserves one or more sub-ranges of the PUA (`E000–F8FF`).
- Glyphs *should* live inside a reserved range, but they are **allowed** to sit
  outside it — a relocation performed by the merger may legitimately push a glyph
  out of the reserved range, and that state can be committed back. The validator
  emits a **warning**, not an error, for out-of-range codepoints.
- Ranges must not overlap between products. The master list of claimed ranges is
  maintained in `05-adding-a-product.md`.

## How CI validates (`scripts/validate.ts`)

Hard failures (fail the PR):

- Schema violation against `registry.schema.json`.
- Duplicate `id` within a product.
- Duplicate `codepoint` within a product.
- Any `codepoint` outside the PUA `E000–F8FF`.
- `product` field not matching the folder name.
- A `codepoint` changed (or a glyph removed) vs. the base branch **without**
  incrementing `revision`.
- A `shortcode` changed for an existing `id`.

Warnings (never fail):

- `codepoint` outside the product's `reservedRanges`.

## How `TREE.md` is generated (`scripts/gen-tree.ts`)

`TREE.md` is a fixed-width, human-readable view — one line per glyph, sorted by
codepoint. It is **machine-owned**: never hand-edit it. Regenerate with
`npm run gen-tree` and commit the result. CI runs `npm run gen-tree:check` and
fails the PR if the committed `TREE.md` differs from freshly generated output.

## PR checklist for contributions

1. Edit `registry.json`. Never touch an existing `id`/`shortcode`.
2. Bump `revision` if any `codepoint` changed or a glyph was removed.
3. Keep codepoints in the PUA; keep them in a `reservedRange` unless a relocation
   forced otherwise.
4. `npm run gen-tree && npm run validate` locally; commit the updated `TREE.md`.
5. Open the PR — CI re-runs both checks.
