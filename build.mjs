// Turns content.json into the website in dist/. No packages needed.
//   node build.mjs          build once
//   node build.mjs --serve  build, then preview at http://localhost:4321
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const root = import.meta.dirname;
const dist = join(root, "dist");
const c = JSON.parse(readFileSync(join(root, "content.json"), "utf8"));

// Stop with a clear message rather than publish a broken page.
const need = (ok, message) => {
  if (!ok) throw new Error(`content.json: ${message}`);
};
const isUrl = (u) => /^https?:\/\/\S+$/.test(u ?? "");
for (const key of ["name", "tagline", "url", "bio", "email"]) {
  need(typeof c[key] === "string" && c[key], `"${key}" is missing`);
}
need(/^\d{4}-\d{2}-\d{2}$/.test(c.updated), `"updated" must look like 2026-12-25`);
need(Array.isArray(c.links), `"links" must be a list`);
need(Array.isArray(c.sections), `"sections" must be a list`);
for (const l of c.links) need(l.label && isUrl(l.url), `link "${l.label}" needs a label and a full url`);
for (const s of c.sections) {
  need(s.title && Array.isArray(s.items), `every section needs a "title" and "items"`);
  for (const i of s.items) {
    need(i.text, `an item in "${s.title}" has no "text"`);
    need(i.url === undefined || isUrl(i.url), `bad url in "${s.title}": ${i.url}`);
  }
}

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (label, url) => `<a href="${esc(url)}">${esc(label)}</a>`;
// Text may hold [label](https://...) links.
const rich = (s) => esc(s).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

const [y, m, d] = c.updated.split("-").map(Number);
const description = plain(c.bio);
const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: c.name,
  url: c.url,
  email: c.email,
  description,
  sameAs: c.links.filter((l) => l.label !== "CV").map((l) => l.url),
};

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`${c.name} — ${c.tagline}`)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(c.url)}">
<link rel="icon" href="favicon.png" type="image/png">
<link rel="alternate" href="llms.txt" type="text/plain" title="Plain text version">
<link rel="stylesheet" href="style.css">
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, "\\u003c")}</script>
</head>
<body>
<main>
<h1>${esc(c.name)}</h1>
<p class="bio">${rich(c.bio)}</p>
<ul class="links">
${c.links.map((l) => `<li>${link(l.label, l.url)}</li>`).join("\n")}
<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>
</ul>
${c.sections
  .map(
    (s) => `<section>
<h2>${esc(s.title)}</h2>
${s.items.map((i) => `<p class="item">${rich(i.text)}${i.url ? ` ${link(i.url, i.url)}` : ""}</p>`).join("\n")}
</section>`,
  )
  .join("\n")}
</main>
<footer>⊛ ${esc(c.name)}, last update: ${m}/${d}/${y}</footer>
</body>
</html>
`;

// Plain text copy for AI assistants (llmstxt.org).
const llms = `# ${c.name}

> ${description}

- Website: ${c.url}
- Email: ${c.email}
${c.links.map((l) => `- [${l.label}](${l.url})`).join("\n")}

${c.sections
  .map((s) => `## ${s.title}\n\n${s.items.map((i) => `- ${i.text}${i.url ? ` ${i.url}` : ""}`).join("\n")}`)
  .join("\n\n")}

Last update: ${c.updated}
`;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
cpSync(join(root, "public"), dist, { recursive: true });
writeFileSync(join(dist, "index.html"), html);
writeFileSync(join(dist, "llms.txt"), llms);
console.log("Built dist/");

if (process.argv.includes("--serve")) {
  const types = { ".html": "text/html", ".css": "text/css", ".png": "image/png", ".txt": "text/plain", ".pdf": "application/pdf" };
  createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    try {
      const file = join(dist, path === "/" ? "index.html" : decodeURIComponent(path));
      const body = readFileSync(file);
      res.writeHead(200, { "Content-Type": `${types[extname(file)] ?? "application/octet-stream"}; charset=utf-8` });
      res.end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  }).listen(4321, "127.0.0.1", () => console.log("Preview: http://localhost:4321"));
}
