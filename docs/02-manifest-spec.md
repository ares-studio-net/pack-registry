# 02 — Manifest Spec (`ares.meta.json`)

> **Who reads this / when:** a dev adding Ares identity to a resource pack build,
> or anyone implementing manifest parsing. Schema:
> [`schema/manifest.schema.json`](../schema/manifest.schema.json).

## What it is

A tiny JSON file at the **root of the resource pack zip**, next to `pack.mcmeta`.
It lets a pack **claim** which Ares product it is and where its registry lives.
Minecraft ignores unknown root files, so the game never sees it.

```
my-pack.zip
├── pack.mcmeta
├── pack.png
├── ares.meta.json      ← here, at the root
└── assets/…
```

## Format

```json
{
  "schema": 1,
  "owner": "ares-studio",
  "product": "ares-chat",
  "packVersion": "1.4.0",
  "registry": "https://raw.githubusercontent.com/ares-studio-net/pack-registry/main/ares-studio/ares-chat/registry.json"
}
```

## Fields

| Field         | Type    | Required | Rules |
|---------------|---------|----------|-------|
| `schema`      | int     | yes      | Manifest format version. The merger supports `1`. |
| `owner`       | string  | yes      | Lowercase `[a-z0-9-]+`. Owner folder in the registry repo. |
| `product`     | string  | yes      | Lowercase `[a-z0-9-]+`. Product folder in the registry repo. |
| `registry`    | string  | yes      | Direct **raw** URL to the product's `registry.json`. |
| `packVersion` | string  | no       | Informational only (semver recommended). Surfaced in the UI. |

## Trust rules

The `registry` URL determines trust. This is the security boundary of the whole
system.

- **Trusted** — URL starts with
  `https://raw.githubusercontent.com/ares-studio-net/pack-registry/`.
  A trusted, schema-valid registry that lists a colliding codepoint (or covers it
  in a `reservedRange`) is what authorizes an **auto-relocation**.
- **Untrusted** — any other URL. The registry is still fetched and used to
  *label* conflicts in the report, but it **never triggers relocation**. This
  stops a malicious pack from shipping its own fake registry to "prove" it owns a
  codepoint and hijack the merge.

Ownership of a colliding codepoint requires **both**:

1. a valid **trusted** manifest for product P, **and**
2. P's fetched registry lists that exact codepoint (or it lies inside a
   `reservedRange`).

If either is missing, the collision is resolved by plain priority order.

## Unknown schema versions

If `schema` is a version the merger doesn't support (anything other than `1`
today), the pack is treated as **unmanifested** — a plain third-party pack — and
a warning is added to the merge report. The merge still proceeds; the pack simply
gets no special Ares handling.

## Validation

- Malformed JSON → pack treated as unmanifested, warning surfaced.
- Missing a required field → treated as unmanifested, warning surfaced.
- `owner`/`product` not matching `[a-z0-9-]+` → treated as unmanifested.
- Present and valid but `registry` URL is untrusted → manifest loaded, marked
  `untrusted: true`, chip shown in UI, relocation disabled for this pack.

Validation never aborts a merge. A bad manifest only downgrades a pack to plain
third-party handling.

## Adding it to a pack build

1. Reserve a product slug and PUA range (see `05-adding-a-product.md`).
2. Generate `ares.meta.json` at build time and place it at the zip root.
3. Point `registry` at the raw URL of the product's committed `registry.json` on
   `main`.
4. Ship. The merger detects it automatically on upload.
