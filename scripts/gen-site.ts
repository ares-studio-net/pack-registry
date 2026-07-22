/**
 * Generate a self-contained GitHub Pages docs site from docs/*.md.
 *
 *   tsx scripts/gen-site.ts          # write the HTML site into docs/
 *   tsx scripts/gen-site.ts --check  # exit 1 if the site is out of date (CI)
 *
 * The Markdown files stay the source of truth; this emits static HTML next to
 * them plus a `.nojekyll` marker so GitHub Pages serves the files as-is.
 *
 * Publish: repo Settings -> Pages -> "Deploy from a branch" -> main / /docs.
 * The site root then maps to /docs (docs/index.html is the landing page).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { marked } from "marked";
import { REPO_ROOT } from "./lib.ts";

const REPO = "ares-studio-net/pack-registry";
const BLOB = `https://github.com/${REPO}/blob/main`;
const DOCS_DIR = join(REPO_ROOT, "docs");

interface Page {
  src: string; // markdown filename
  slug: string; // output html filename (without .html)
  title: string; // nav/title text
}

const PAGES: Page[] = [
  { src: "01-system-overview.md", slug: "01-system-overview", title: "System Overview" },
  { src: "02-manifest-spec.md", slug: "02-manifest-spec", title: "Manifest Spec" },
  { src: "03-registry-spec.md", slug: "03-registry-spec", title: "Registry Spec" },
  { src: "04-merger-behavior.md", slug: "04-merger-behavior", title: "Merger Behavior" },
  { src: "05-adding-a-product.md", slug: "05-adding-a-product", title: "Adding a Product" },
  { src: "06-plugin-integration-contract.md", slug: "06-plugin-integration-contract", title: "Plugin Contract" },
];

const bySrc = new Map(PAGES.map((p) => [p.src, p]));

marked.setOptions({ gfm: true });

/** Rewrite doc-to-doc .md links to .html and repo-file links to absolute URLs. */
function rewriteLinks(md: string): string {
  return md.replace(/\]\(([^)]+)\)/g, (whole, target: string) => {
    const clean = target.replace(/^\.\.?\//, "").replace(/^docs\//, "");
    const doc = /^(\d\d-[a-z-]+)\.md(#.*)?$/.exec(clean);
    if (doc) {
      const page = bySrc.get(`${doc[1]}.md`);
      if (page) return `](${page.slug}.html${doc[2] ?? ""})`;
    }
    if (/^schema\/.+\.json$/.test(clean)) return `](${BLOB}/${clean})`;
    if (/^ci\/.+$/.test(clean)) return `](${BLOB}/${clean})`;
    if (/^README\.md$/.test(clean)) return `](https://github.com/${REPO}#readme)`;
    return whole;
  });
}

function sidebar(activeSlug: string): string {
  const links = PAGES.map((p) => {
    const active = p.slug === activeSlug ? ' class="active"' : "";
    return `      <li><a href="${p.slug}.html"${active}>${escapeHtml(p.title)}</a></li>`;
  }).join("\n");
  const homeActive = activeSlug === "index" ? ' class="active"' : "";
  return `<nav class="sidebar">
  <a class="brand" href="index.html"><span class="brand__mark">◆</span> Ares Pack Registry</a>
  <p class="sidebar__label">Developer Docs</p>
  <ul>
      <li><a href="index.html"${homeActive}>Home</a></li>
${links}
  </ul>
  <div class="sidebar__foot">
    <a href="https://github.com/${REPO}" target="_blank" rel="noopener">Registry repo ↗</a>
    <a href="https://github.com/ares-studio-net/pack-merger" target="_blank" rel="noopener">Merger repo ↗</a>
  </div>
</nav>`;
}

function pager(activeSlug: string): string {
  const order = ["index", ...PAGES.map((p) => p.slug)];
  const i = order.indexOf(activeSlug);
  const link = (slug: string): { href: string; title: string } => {
    if (slug === "index") return { href: "index.html", title: "Home" };
    const p = PAGES.find((x) => x.slug === slug)!;
    return { href: `${p.slug}.html`, title: p.title };
  };
  const prev = i > 0 ? link(order[i - 1]) : null;
  const next = i < order.length - 1 ? link(order[i + 1]) : null;
  return `<div class="pager">
  ${prev ? `<a class="pager__prev" href="${prev.href}">← ${escapeHtml(prev.title)}</a>` : "<span></span>"}
  ${next ? `<a class="pager__next" href="${next.href}">${escapeHtml(next.title)} →</a>` : "<span></span>"}
</div>`;
}

function layout(title: string, activeSlug: string, contentHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} · Ares Pack Registry Docs</title>
  <link rel="stylesheet" href="assets/site.css" />
</head>
<body>
  <input type="checkbox" id="nav-toggle" class="nav-toggle" />
  <label for="nav-toggle" class="nav-toggle__btn" aria-label="Toggle navigation">☰</label>
  ${sidebar(activeSlug)}
  <main class="content">
    <article class="doc">
${contentHtml}
    </article>
    ${pager(activeSlug)}
    <footer class="site-foot">
      Generated from <a href="${BLOB}/docs">docs/</a> · edit the Markdown, then run <code>npm run gen-site</code>.
    </footer>
  </main>
</body>
</html>
`;
}

function renderDoc(page: Page): string {
  let md = readFileSync(join(DOCS_DIR, page.src), "utf8");
  // Drop the "# NN — Title" prefix; the clean title stands on its own in the site.
  md = md.replace(/^#\s+\d\d\s+—\s+(.*)$/m, "# $1");
  const html = marked.parse(rewriteLinks(md)) as string;
  return layout(page.title, page.slug, indent(html, 6));
}

function renderIndex(): string {
  const list = PAGES.map(
    (p, i) => `<li><a href="${p.slug}.html"><span class="num">${String(i + 1).padStart(2, "0")}</span> ${escapeHtml(p.title)}</a></li>`,
  ).join("\n");
  const body = `
      <h1>Ares Pack Registry — Developer Docs</h1>
      <p class="lead">Internal documentation for the
        <a href="https://github.com/${REPO}">pack-registry</a> and the
        <a href="https://github.com/ares-studio-net/pack-merger">pack-merger</a>.</p>

      <blockquote>
        <p><strong>The core invariant:</strong> <code>id</code> and <code>shortcode</code> never change.
        <code>codepoint</code> may change. Consumers key on the stable <code>id</code>, so a colliding
        codepoint can be relocated without breaking the shortcodes players type.</p>
      </blockquote>

      <h2>Contents</h2>
      <ul class="toc">
${indent(list, 8)}
      </ul>

      <h2>Where to start</h2>
      <p>New to the system? Read <a href="01-system-overview.html">System Overview</a> first — it maps how a
        pack, its manifest, the registry, the merger and the relocation snippet fit together.</p>`;
  return layout("Home", "index", body);
}

function siteCss(): string {
  return `:root {
  --accent: #ff5a3c;
  --bg: #ffffff;
  --bg-alt: #f6f8fa;
  --text: #1c2128;
  --text-dim: #57606a;
  --border: #d0d7de;
  --code-bg: #f6f8fa;
  --sidebar-bg: #0e1116;
  --sidebar-text: #e6edf3;
  --sidebar-dim: #9aa7b4;
  --max: 820px;
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0e1116; --bg-alt: #161b22; --text: #e6edf3; --text-dim: #9aa7b4;
    --border: #2a323d; --code-bg: #161b22;
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: var(--font); color: var(--text); background: var(--bg);
  line-height: 1.65; display: flex; min-height: 100vh;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

.sidebar {
  width: 264px; flex-shrink: 0; background: var(--sidebar-bg); color: var(--sidebar-text);
  padding: 22px 18px; position: sticky; top: 0; height: 100vh; overflow-y: auto;
  display: flex; flex-direction: column;
}
.brand { color: #fff; font-weight: 700; font-size: 17px; display: flex; align-items: center; gap: 8px; }
.brand__mark { color: var(--accent); }
.sidebar__label {
  color: var(--sidebar-dim); font-size: 11px; text-transform: uppercase;
  letter-spacing: 0.08em; margin: 16px 0 8px;
}
.sidebar ul { list-style: none; margin: 0; padding: 0; }
.sidebar li a {
  display: block; color: var(--sidebar-dim); padding: 7px 10px; border-radius: 7px;
  font-size: 14px; text-decoration: none;
}
.sidebar li a:hover { background: rgba(255,255,255,0.06); color: var(--sidebar-text); }
.sidebar li a.active { background: var(--accent); color: #fff; }
.sidebar__foot {
  margin-top: auto; padding-top: 16px; display: flex; flex-direction: column; gap: 6px;
  font-size: 13px;
}
.sidebar__foot a { color: var(--sidebar-dim); }

.content { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.doc {
  max-width: var(--max); width: 100%; margin: 0 auto; padding: 44px 28px 8px;
}
.doc h1 { font-size: 30px; letter-spacing: -0.02em; margin: 0 0 8px; }
.doc h2 { font-size: 22px; margin: 34px 0 10px; padding-bottom: 6px; border-bottom: 1px solid var(--border); }
.doc h3 { font-size: 17px; margin: 24px 0 8px; }
.doc p, .doc li { font-size: 15.5px; }
.lead { color: var(--text-dim); font-size: 17px; }
.doc code {
  font-family: var(--mono); font-size: 0.88em; background: var(--code-bg);
  padding: 2px 6px; border-radius: 5px; border: 1px solid var(--border);
}
.doc pre {
  background: var(--code-bg); border: 1px solid var(--border); border-radius: 10px;
  padding: 14px 16px; overflow-x: auto;
}
.doc pre code { background: none; border: none; padding: 0; font-size: 13px; line-height: 1.5; }
.doc blockquote {
  margin: 16px 0; padding: 12px 18px; border-left: 3px solid var(--accent);
  background: var(--bg-alt); border-radius: 0 8px 8px 0; color: var(--text-dim);
}
.doc blockquote p { margin: 6px 0; }
.doc table {
  border-collapse: collapse; width: 100%; margin: 16px 0; font-size: 14px;
  display: block; overflow-x: auto;
}
.doc th, .doc td { border: 1px solid var(--border); padding: 8px 12px; text-align: left; }
.doc th { background: var(--bg-alt); }
.doc img { max-width: 100%; }
.doc hr { border: none; border-top: 1px solid var(--border); margin: 28px 0; }

.toc { list-style: none; padding: 0; }
.toc li { margin: 6px 0; }
.toc a { font-size: 16px; }
.toc .num { color: var(--text-dim); font-family: var(--mono); font-size: 13px; margin-right: 8px; }

.pager {
  max-width: var(--max); width: 100%; margin: 24px auto 0; padding: 20px 28px 0;
  display: flex; justify-content: space-between; gap: 12px; border-top: 1px solid var(--border);
  font-weight: 600;
}
.site-foot {
  max-width: var(--max); width: 100%; margin: 0 auto; padding: 28px; color: var(--text-dim);
  font-size: 13px;
}

.nav-toggle, .nav-toggle__btn { display: none; }

@media (max-width: 800px) {
  body { flex-direction: column; }
  .sidebar { position: static; width: 100%; height: auto; }
  .nav-toggle__btn {
    display: block; position: sticky; top: 0; z-index: 5; background: var(--sidebar-bg);
    color: #fff; padding: 12px 16px; font-size: 18px; cursor: pointer;
  }
  .sidebar { display: none; }
  .nav-toggle:checked ~ .sidebar { display: flex; }
  .doc { padding: 24px 18px 8px; }
}
`;
}

function main(): void {
  const check = process.argv.includes("--check");
  const outputs = new Map<string, string>();
  outputs.set("index.html", renderIndex());
  for (const p of PAGES) outputs.set(`${p.slug}.html`, renderDoc(p));
  outputs.set("assets/site.css", siteCss());
  outputs.set(".nojekyll", "");

  if (check) {
    let dirty = false;
    for (const [name, content] of outputs) {
      let current: string | null = null;
      try {
        current = readFileSync(join(DOCS_DIR, name), "utf8");
      } catch {
        /* missing */
      }
      if (current !== content) {
        dirty = true;
        console.error(`site out of date: docs/${name}`);
      }
    }
    if (dirty) {
      console.error("\nRun `npm run gen-site` and commit docs/.");
      process.exit(1);
    }
    console.log(`Docs site up to date (${outputs.size} files).`);
    return;
  }

  mkdirSync(join(DOCS_DIR, "assets"), { recursive: true });
  for (const [name, content] of outputs) {
    writeFileSync(join(DOCS_DIR, name), content);
    console.log(`wrote docs/${name}`);
  }
}

function indent(s: string, spaces: number): string {
  const pad = " ".repeat(spaces);
  return s
    .split("\n")
    .map((l) => (l ? pad + l : l))
    .join("\n");
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

main();
