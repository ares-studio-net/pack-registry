# Ares Pack Registry

Public, machine-readable registries of the font glyphs used by **Ares Studio**
products (starting with **ares-chat**). The [Ares Pack Merger](https://github.com/ares-studio-net/pack-merger)
reads these files to safely merge Ares resource packs with third-party packs —
automatically relocating Ares glyphs when a codepoint collides, instead of
silently clobbering them.

## Why this exists

Java Edition chat emojis are bitmap-font glyphs mapped to codepoints in the
Unicode **Private Use Area** (`U+E000–U+F8FF`). Different pack authors pick the
same codepoints, so packs collide. This registry lets a merger tool prove which
codepoints an Ares product owns and move them out of the way on conflict.

The core invariant:

> **`id` and `shortcode` never change. `codepoint` may change.**

Consumers (the merger, the future plugin) key on the stable `id`. When a
codepoint moves, the shortcode `:fire:` still resolves — only the underlying
number changes.

## Layout

```
<owner>/<product>/registry.json   # the machine contract (one per product)
<owner>/<product>/TREE.md          # auto-generated human-readable view
schema/registry.schema.json        # JSON Schema for registry.json
schema/manifest.schema.json        # JSON Schema for ares.meta.json (pack manifest)
scripts/validate.ts                # schema + semantic validation (CI)
scripts/gen-tree.ts                # regenerates every TREE.md
docs/                              # internal developer documentation
```

## Contributing a change (PR checklist)

1. Edit the relevant `registry.json`.
2. **Never** change an existing glyph's `id` or `shortcode`.
3. If you change any `codepoint`, **increment `revision`**.
4. Keep every codepoint inside the Private Use Area (`E000–F8FF`).
5. Run the tooling locally:
   ```bash
   npm install
   npm run gen-tree     # regenerate TREE.md
   npm run validate     # schema + semantic checks
   ```
6. Commit the regenerated `TREE.md` alongside your `registry.json` change.
7. Open a PR. CI re-runs validation and the TREE.md check.

> **Maintainer note — activating CI:** the workflow definition ships at
> [`ci/validate.yml`](ci/validate.yml) because the account that seeded this repo
> lacks the GitHub `workflow` OAuth scope needed to push under
> `.github/workflows/`. To turn CI on, a maintainer with normal repo access runs:
> ```bash
> mkdir -p .github/workflows
> git mv ci/validate.yml .github/workflows/validate.yml
> git commit -m "Activate registry CI"
> ```

CI fails the PR if the schema is violated, ids/codepoints are duplicated, a
codepoint leaves the PUA, a codepoint changed without a `revision` bump, or
`TREE.md` is stale.

## Adding a new product

See [`docs/05-adding-a-product.md`](docs/05-adding-a-product.md).

## Documentation

Internal developer docs live in [`docs/`](docs/). Start with
[`docs/01-system-overview.md`](docs/01-system-overview.md).

### Docs site (GitHub Pages)

The same docs are published as a browsable site under [`docs/`](docs/): the
Markdown files are the source of truth, and `npm run gen-site` renders them into
static HTML (`docs/index.html`, one page per doc, `docs/assets/site.css`) with a
`.nojekyll` marker so Pages serves the files as-is.

```bash
npm run gen-site        # regenerate the HTML site from the Markdown
npm run gen-site:check  # CI: fail if the committed site is stale
```

**Enable it once:** repo **Settings → Pages → Build and deployment → Deploy from
a branch → `main` / `/docs`**. The site then serves at
`https://ares-studio-net.github.io/pack-registry/`. No GitHub Actions or
`workflow` scope required. Edit the Markdown, run `npm run gen-site`, and commit
the regenerated HTML.

## License

The registry data and schemas are released under CC0 / public domain. See
individual product folders for any product-specific notes.
