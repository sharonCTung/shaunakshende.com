// Turns content.json into the website in dist/. No packages needed.
//   node build.mjs          build once
//   node build.mjs --serve  build, then preview at http://localhost:4321
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
need(c.shareText, `"shareText" is missing`);
need(Array.isArray(c.links), `"links" must be a list`);
need(Array.isArray(c.sections), `"sections" must be a list`);
need(Array.isArray(c.cv?.sections), `"cv" needs a "sections" list`);
need(existsSync(join(root, "public", c.cv.pdf ?? "missing")), `"cv.pdf" must name a file in public/`);
need(Array.isArray(c.videos), `"videos" must be a list`);
for (const v of c.videos) {
  need(v.title && v.text && v.width > 0 && v.height > 0, `video "${v.file}" needs a "title", "text", "width" and "height"`);
  need(/^[\w-]+$/.test(v.file ?? "") && ["mp4", "jpg"].every((e) => existsSync(join(root, "public/videos", `${v.file}.${e}`))),
    `video "${v.file}" needs an .mp4 and a .jpg in public/videos/`);
  need(v.url === undefined || isUrl(v.url), `bad url in video "${v.file}": ${v.url}`);
}
for (const l of c.links) {
  // A link is a full url, or the name of a file in public/ or cv.html.
  const ok = isUrl(l.url) || l.url === "cv.html" || (/^[\w.-]+$/.test(l.url ?? "") && existsSync(join(root, "public", l.url)));
  need(l.label && ok, `link "${l.label}" needs a label and a full url, or a file name in public/`);
}
for (const s of [...c.sections, ...c.cv.sections]) {
  need(s.title && Array.isArray(s.items), `every section needs a "title" and "items"`);
  for (const i of s.items) {
    // An item is either { text, url } or { title, org, dates, group, bullets }.
    need(i.text || (i.title && i.org && i.dates && Array.isArray(i.bullets)),
      `an item in "${s.title}" needs "text", or "title", "org", "dates" and "bullets"`);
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
  sameAs: c.links.filter((l) => isUrl(l.url)).map((l) => l.url),
};

const itemHtml = (i) =>
  i.text
    ? `<p class="item">${rich(i.text)}${i.url ? ` ${link(i.url, i.url)}` : ""}</p>`
    : `<div class="entry">
<h3>${esc(i.title)}</h3>
<p>${esc(i.org)}, ${esc(i.dates)}</p>
${i.group ? `<p>${esc(i.group)}</p>\n` : ""}<ul>
${i.bullets.map((t) => `<li>${rich(t)}</li>`).join("\n")}
</ul>
</div>`;
const sectionsHtml = (sections) =>
  sections
    .map((s) => `<section>\n<h2>${esc(s.title)}</h2>\n${s.items.map(itemHtml).join("\n")}\n</section>`)
    .join("\n");

// preload="none": a video downloads only when someone presses play.
const videosHtml = `<section>
<h2>Simulations</h2>
${c.videos.map((v) => `<div class="entry">
<h3>${esc(v.title)}</h3>
<p>${rich(v.text)}${v.url ? ` ${link("Paper", v.url)}` : ""}</p>
<video controls muted loop playsinline preload="none" width="${v.width}" height="${v.height}" poster="videos/${v.file}.jpg" src="videos/${v.file}.mp4" aria-label="${esc(v.title)}"></video>
</div>`).join("\n")}
</section>`;

// The tab icon: black in light mode, white in dark mode. It is written into the page
// so browsers never show an old copy. The PNG is for browsers without SVG icons.
const icon = `data:image/svg+xml,${encodeURIComponent(readFileSync(join(root, "public/icon-dachshund.svg"), "utf8"))}`;

const page = ({ title, description, path, header, main }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(c.shareText)}">
<meta name="twitter:card" content="summary">
<link rel="canonical" href="${esc(new URL(path, c.url).href)}">
<link rel="icon" href="icon-dachshund.png" type="image/png" sizes="32x32">
<link rel="icon" href="${icon}" type="image/svg+xml">
<link rel="alternate" href="llms.txt" type="text/plain" title="Plain text version">
<link rel="stylesheet" href="style.css">
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, "\\u003c")}</script>
</head>
<body${path === "cv.html" ? ' class="cv"' : ""}>
<header>
${header}
</header>
<main>
${main}
</main>
<footer>⊛ ${esc(c.name)}, last update: ${m}/${d}/${y}</footer>
<script>
// Shows the line under the header once the page is scrolled.
const line = () => document.querySelector("header").classList.toggle("scrolled", scrollY > 0);
addEventListener("scroll", line, { passive: true });
line();
</script>
</body>
</html>
`;

const home = page({
  title: `${c.name} · ${c.tagline}`,
  description,
  path: "",
  header: `<h1><a href="#">${esc(c.name)}</a></h1>
<a href="cv.html">CV</a>`,
  main: `<p class="bio">${rich(c.bio)}</p>
<ul class="links">
${c.links.map((l) => `<li>${link(l.label, l.url)}</li>`).join("\n")}
<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>
</ul>
${c.videos.length ? videosHtml : ""}
${sectionsHtml(c.sections)}`,
});

const cv = page({
  title: `CV · ${c.name}`,
  description: `CV of ${c.name}. ${description}`,
  path: "cv.html",
  header: `<h1><a href="index.html">${esc(c.name)}</a></h1>
<a href="${esc(c.cv.pdf)}" target="_blank" rel="noopener">View CV (PDF)</a>`,
  main: sectionsHtml(c.cv.sections),
});

// Plain text copy for AI assistants (llmstxt.org).
const itemText = (i) =>
  i.text
    ? `- ${i.text}${i.url ? ` ${i.url}` : ""}`
    : `- ${i.title}, ${i.org}, ${i.dates}${i.group ? ` (${i.group})` : ""}\n${i.bullets.map((t) => `  - ${t}`).join("\n")}`;
const llms = `# ${c.name}

> ${description}

- Website: ${c.url}
- Email: ${c.email}
- [CV](${new URL("cv.html", c.url).href})
${c.links.map((l) => `- [${l.label}](${l.url})`).join("\n")}

${[...c.sections, ...c.cv.sections]
  .map((s) => `## ${s.title}\n\n${s.items.map(itemText).join("\n")}`)
  .join("\n\n")}

## Simulations

${c.videos.map((v) => `- ${v.title}: ${v.text}${v.url ? ` ${v.url}` : ""}`).join("\n")}

Last update: ${c.updated}
`;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
cpSync(join(root, "public"), dist, { recursive: true });
writeFileSync(join(dist, "index.html"), home);
writeFileSync(join(dist, "cv.html"), cv);
writeFileSync(join(dist, "llms.txt"), llms);
console.log("Built dist/");

if (process.argv.includes("--serve")) {
  const types = { ".html": "text/html", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain", ".pdf": "application/pdf", ".jpg": "image/jpeg", ".mp4": "video/mp4" };
  createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    try {
      const file = join(dist, path === "/" ? "index.html" : decodeURIComponent(path));
      const body = readFileSync(file);
      const type = types[extname(file)] ?? "application/octet-stream";
      // Safari only plays video from servers that can send part of a file.
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
      if (range && +range[1] < body.length) {
        const start = +range[1];
        const end = Math.min(range[2] ? +range[2] : Infinity, body.length - 1);
        res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${body.length}` });
        return res.end(body.subarray(start, end + 1));
      }
      res.writeHead(200, { "Content-Type": type.startsWith("text/") ? `${type}; charset=utf-8` : type, "Accept-Ranges": "bytes" });
      res.end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  }).listen(4321, "127.0.0.1", () => console.log("Preview: http://localhost:4321"));
}
