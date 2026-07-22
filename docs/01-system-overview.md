# 01 — System Overview

> **Who reads this / when:** every Ares dev, once, before touching packs, the
> registry, the merger, or the future plugin. This is the map.

## The problem

Minecraft: Java Edition renders chat emojis as **bitmap-font glyphs**. Each glyph
is a texture bound to a Unicode codepoint via a font provider JSON. Emoji packs
(Ares and third-party alike) put their glyphs in the **Private Use Area**
(`U+E000–U+F8FF`) because that block has no standard characters.

Nothing coordinates those choices. Two packs routinely claim the same codepoint.
When a server admin merges an Ares pack with a third-party pack, whichever pack
"wins" the file overwrite clobbers the other's glyph. Ares emojis silently break.

## The idea

Give every Ares glyph a **stable id** and a **movable codepoint**, and publish
that mapping so a merge tool can:

1. **Prove** a colliding codepoint belongs to an Ares product (not just claim it).
2. **Relocate** the Ares glyph to a free codepoint instead of clobbering it.
3. **Tell the admin** the new codepoints so the plugin keeps resolving shortcodes.

## The pieces

```
 ┌─────────────────┐     ares.meta.json      ┌──────────────────────┐
 │  Resource pack   │ ─── (claims identity) ─▶│  ares-chat pack build │
 │  (zip)           │                         └──────────────────────┘
 │  • pack.mcmeta   │
 │  • ares.meta.json│──registry URL──┐
 │  • font/*.json   │                ▼
 │  • textures      │        ┌───────────────────────────┐
 └────────┬─────────┘        │  pack-registry (this repo) │
          │                  │  <owner>/<product>/         │
          │                  │    registry.json  ← proof   │
          │                  │    TREE.md        ← humans   │
          │                  └───────────────────────────┘
          │                            ▲
          ▼                            │ fetch + validate
 ┌───────────────────────────────────────────────────┐
 │  Pack Merger website (browser, no server)          │
 │  1. read packs   2. read manifests + registries    │
 │  3. merge files  4. resolve font codepoint clashes │
 │  5. relocate Ares glyphs   6. emit merged.zip       │
 └───────────────┬───────────────────────┬────────────┘
                 │                        │
      merged-pack.zip           emoji-overrides.yml snippet
                 │                        │
                 ▼                        ▼
        players' clients          ares-chat plugin (future)
                                  re-resolves id → new codepoint
```

## The core invariant

> **`id` and `shortcode` are permanent. `codepoint` is mutable.**

- `id` (`fire`) is the primary key. Everything keys on it.
- `shortcode` (`:fire:`) is what players type. It must stay stable or chat breaks.
- `codepoint` (`E801`) is an implementation detail. The whole system exists so it
  can change freely when a collision forces a relocation.

Because consumers key on `id`, moving `:fire:` from `E801` to `E800` is invisible
to players: the plugin looks up `fire`, gets the new codepoint, and renders it.

## Trust in one sentence

A manifest **claims** identity; the registry **proves** ownership; and only
registries served from `raw.githubusercontent.com/ares-studio-net/pack-registry/`
are trusted — so a malicious pack cannot forge ownership with its own registry.

## Where to go next

| You want to…                                   | Read                                    |
|------------------------------------------------|-----------------------------------------|
| Understand `ares.meta.json`                    | `02-manifest-spec.md`                   |
| Understand `registry.json`                     | `03-registry-spec.md`                   |
| Understand how the merger resolves conflicts   | `04-merger-behavior.md`                 |
| Ship a brand-new Ares product                  | `05-adding-a-product.md`                |
| Build the plugin that consumes all this        | `06-plugin-integration-contract.md`     |
