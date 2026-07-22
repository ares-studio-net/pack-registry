# 05 — Adding a New Product

> **Who reads this / when:** an Ares dev shipping a brand-new product that has its
> own font glyphs. Follow top to bottom once per product.

## 0. Claimed PUA ranges

Keep this table current — it is the source of truth for range reservations.
Ranges must not overlap.

| Owner         | Product     | Reserved range   | Slots |
|---------------|-------------|------------------|-------|
| ares-studio   | ares-chat   | `U+E800–U+E9FF`  | 512   |
| _(next)_      | _(reserve here before you start)_ | | |

Pick the **next free** contiguous block. Suggested block size is 512
(`0x200`) unless you know you need more. Stay inside `E000–F8FF`.

## 1. Pick slugs

- `owner` — your studio/team slug, lowercase `[a-z0-9-]+` (usually `ares-studio`).
- `product` — the product slug, lowercase `[a-z0-9-]+`.

These become the folder path `<owner>/<product>/`.

## 2. Create the registry file

Create `<owner>/<product>/registry.json`:

```json
{
  "schema": 1,
  "product": "your-product",
  "revision": 1,
  "reservedRanges": [{ "from": "EA00", "to": "EBFF" }],
  "glyphs": [
    {
      "id": "example",
      "shortcode": ":example:",
      "codepoint": "EA00",
      "texture": "assets/yourns/textures/font/example.png",
      "since": "1.0.0"
    }
  ]
}
```

Rules to respect from day one (see `03-registry-spec.md`):

- `product` must equal the folder name.
- `id` and `shortcode` are permanent — choose carefully.
- Every `codepoint` inside your reserved range and inside the PUA.
- Uppercase 4-hex codepoints, no `U+`.

## 3. Generate the tree and validate

```bash
npm install        # first time only
npm run gen-tree   # creates <owner>/<product>/TREE.md
npm run validate   # schema + semantic checks; must be clean
```

Commit `registry.json` **and** the generated `TREE.md`.

## 4. Add the manifest to your pack build

Put `ares.meta.json` at the root of your resource pack zip (see
`02-manifest-spec.md`):

```json
{
  "schema": 1,
  "owner": "ares-studio",
  "product": "your-product",
  "packVersion": "1.0.0",
  "registry": "https://raw.githubusercontent.com/ares-studio-net/pack-registry/main/ares-studio/your-product/registry.json"
}
```

The `registry` URL must point at your file on `main`, under the trusted host, or
the merger will treat your pack as untrusted.

## 5. Open a PR

CI (`validate.yml`) runs `npm run validate` and `npm run gen-tree:check`. Both
must pass:

- schema valid, no duplicate ids/codepoints, codepoints in the PUA;
- `revision` bumped if you changed any codepoint (n/a for a brand-new file);
- `TREE.md` matches freshly generated output.

Once merged to `main`, the raw URL goes live and the merger can prove your
product's ownership.

## 6. Update the ranges table

Add your reserved range to the table in section 0 of this doc in the same PR, so
the next product doesn't collide with you.
