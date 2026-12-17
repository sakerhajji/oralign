// Builds docs/manual/pdf/out/Oralign-manuel-developpeur.pdf from the
// manual (Markdown, screenshots, mermaid diagrams). Started by build.sh
// inside the backend image, which already has Chromium, puppeteer-core
// and sharp. Mounts: /repo = the repository (read only), /deps = the
// libraries build.sh installs once (marked, mermaid, fonts), /out = output.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const DEPS = '/deps/node_modules';
const { Marked } = await import(`${DEPS}/marked/lib/marked.esm.js`);

const require = createRequire('/app/');
const puppeteer = require('puppeteer-core');

const MANUAL = '/repo/docs/manual';
const OUT = '/out/Oralign-manuel-developpeur.pdf';
const day = process.env.DOC_DATE ? new Date(`${process.env.DOC_DATE}T12:00:00Z`) : new Date();
const META = {
  date: day.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  commit: process.env.DOC_COMMIT || '?',
};

// README first, then every numbered chapter (root and modules/) by number.
const numbered = (dir) => fs.readdirSync(path.join(MANUAL, dir))
  .filter((f) => /^\d+-.*\.md$/.test(f))
  .map((f) => (dir ? `${dir}/${f}` : f));
const ORDER = ['README.md', ...[...numbered(''), ...numbered('modules')]
  .sort((x, y) => parseInt(path.basename(x), 10) - parseInt(path.basename(y), 10))];

const chapId = (rel) => 'ch-' + path.basename(rel, '.md');
const slug = (h) => h.trim().toLowerCase().replace(/<[^>]+>/g, '')
  .replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Smaller copies of the screenshots: phone shots print 52 mm wide, desktop ones full width.
const sharp = require('sharp');
fs.mkdirSync('/out/img', { recursive: true });
for (const name of fs.readdirSync(path.join(MANUAL, 'images'))) {
  const width = name.includes('-phone') ? 460 : 1100;
  await sharp(path.join(MANUAL, 'images', name)).resize({ width, withoutEnlargement: true }).jpeg({ quality: 64, mozjpeg: true }).toFile(path.join('/out/img', name));
}

const toc = [];
let body = '';

for (const rel of ORDER) {
  const file = path.join(MANUAL, rel);
  const dir = path.dirname(rel);
  const cid = chapId(rel);
  const seen = {};
  let firstH1 = null;
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading({ tokens, depth, text: plain }) {
        const text = this.parser.parseInline(tokens);
        let s = slug(plain.replace(/`/g, ''));
        if (seen[s] != null) { seen[s] += 1; s = `${s}-${seen[s]}`; } else seen[s] = 0;
        if (depth === 1 && firstH1 === null) firstH1 = plain.replace(/`/g, '').trim();
        if (depth === 2) toc.push({ level: 2, id: `${cid}--${s}`, text: plain.replace(/`/g, '').trim(), cid });
        return `<h${depth} id="${cid}--${s}">${text}</h${depth}>\n`;
      },
      code({ text, lang }) {
        if (lang === 'mermaid') return `<div class="diagram"><pre class="mermaid">${esc(text)}</pre></div>\n`;
        return `<pre class="code"><code>${esc(text)}</code></pre>\n`;
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        if (/^(https?:|mailto:)/.test(href)) return `<a href="${esc(href)}">${text}</a>`;
        const [p, anchor] = href.split('#');
        if (!p) return `<a href="#${cid}--${anchor}">${text}</a>`;
        if (p.endsWith('.md')) {
          const target = path.normalize(path.join(dir, p)).split(path.sep).join('/');
          if (ORDER.includes(target)) {
            const t = chapId(target);
            return `<a href="#${anchor ? `${t}--${anchor}` : t}">${text}</a>`;
          }
        }
        return `<span class="filelink">${text}</span>`;
      },
    },
  });
  let md = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  // Images are raw HTML <img src="../images/x.jpg">: use the smaller copies.
  md = md.replace(/<img src="(?:\.\.\/)?images\/([^"]+)"/g, '<img src="file:///out/img/$1"');
  const html = marked.parse(md);
  toc.push({ level: 1, id: cid, text: firstH1 || rel, cid });
  body += `<section class="chapter" id="${cid}">${html}</section>\n`;
}

// Group the TOC: chapter titles with their level-2 sections.
const tocHtml = [];
for (const e of toc.filter((x) => x.level === 1)) {
  const subs = toc.filter((x) => x.level === 2 && x.cid === e.cid);
  tocHtml.push(`<li><a href="#${e.id}">${esc(e.text.replace(/^Manuel développeur Oralign$/, 'Introduction : comment utiliser ce manuel'))}</a>`
    + (subs.length && e.cid !== 'ch-README' ? `<ul>${subs.map((s) => `<li><a href="#${s.id}">${esc(s.text)}</a></li>`).join('')}</ul>` : '')
    + '</li>');
}

const logo = fs.readFileSync('/repo/oralign-frontend/public/mainlogo.svg', 'utf8');
const css = `
@font-face { font-family: 'DM Sans'; src: url('file://${DEPS}/@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2') format('woff2'); font-weight: 400; font-style: normal; }
@font-face { font-family: 'DM Sans'; src: url('file://${DEPS}/@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff2') format('woff2'); font-weight: 600; font-style: normal; }
@font-face { font-family: 'DM Sans'; src: url('file://${DEPS}/@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2') format('woff2'); font-weight: 700; font-style: normal; }
@font-face { font-family: 'DM Sans'; src: url('file://${DEPS}/@fontsource/dm-sans/files/dm-sans-latin-400-italic.woff2') format('woff2'); font-weight: 400; font-style: italic; }
@font-face { font-family: 'Jost'; src: url('file://${DEPS}/@fontsource/jost/files/jost-latin-500-normal.woff2') format('woff2'); font-weight: 500; font-style: normal; }
@font-face { font-family: 'Jost'; src: url('file://${DEPS}/@fontsource/jost/files/jost-latin-600-normal.woff2') format('woff2'); font-weight: 600; font-style: normal; }
@page { size: A4; margin: 18mm 16mm 20mm 16mm; }
:root { --ink: #1c1b19; --muted: #5f5b55; --line: #e4e0d8; --soft: #f6f4ef; --accent: #c8960c; --accent-soft: #fdf6e3; }
* { box-sizing: border-box; }
html { font-size: 10pt; }
body { font-family: 'DM Sans', 'DejaVu Sans', 'Noto Sans Arabic', sans-serif; color: var(--ink); line-height: 1.5; margin: 0; }
h1, h2, h3, h4 { font-family: 'Jost', 'DM Sans', 'DejaVu Sans', sans-serif; line-height: 1.2; break-after: avoid; }
h1 { font-size: 22pt; font-weight: 600; margin: 0 0 10pt; padding-bottom: 6pt; border-bottom: 2pt solid var(--accent); }
h2 { font-size: 14.5pt; font-weight: 600; margin: 18pt 0 6pt; }
h3 { font-size: 11.5pt; font-weight: 600; margin: 13pt 0 4pt; }
h4 { font-size: 10.5pt; font-weight: 600; margin: 10pt 0 3pt; }
p, li { orphans: 3; widows: 3; }
a { color: #8a6500; text-decoration: none; }
.filelink { color: var(--ink); }
code { font-family: 'DejaVu Sans Mono', monospace; font-size: 8.4pt; background: var(--soft); border: 0.5pt solid var(--line); border-radius: 2pt; padding: 0 2pt; overflow-wrap: anywhere; }
pre.code { font-family: 'DejaVu Sans Mono', monospace; font-size: 8pt; line-height: 1.4; background: var(--soft); border: 0.5pt solid var(--line); border-radius: 3pt; padding: 7pt 9pt; white-space: pre-wrap; overflow-wrap: anywhere; break-inside: auto; }
pre.code code { background: none; border: 0; padding: 0; font-size: inherit; }
blockquote { margin: 8pt 0; padding: 7pt 11pt; background: var(--accent-soft); border-left: 3pt solid var(--accent); border-radius: 0 3pt 3pt 0; break-inside: avoid; }
blockquote p { margin: 0; }
table { width: 100%; border-collapse: collapse; margin: 7pt 0; font-size: 8.6pt; break-inside: auto; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { border: 0.5pt solid var(--line); padding: 3.5pt 5pt; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { background: var(--soft); font-weight: 600; }
img { max-width: 100%; height: auto; border: 0.5pt solid var(--line); border-radius: 4pt; display: block; margin: 8pt auto 3pt; break-inside: avoid; }
img[width="300"] { width: 52mm; }
img[width="820"] { width: 100%; }
p:has(> img) { break-inside: avoid; }
em { color: var(--muted); }
p > em:only-child { display: block; text-align: center; font-size: 8.6pt; margin-top: -2pt; }
.diagram { break-inside: avoid; margin: 8pt 0; text-align: center; }
.diagram svg { max-width: 100% !important; height: auto; }
hr { border: 0; border-top: 0.5pt solid var(--line); margin: 12pt 0; }
.chapter { break-before: page; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: space-between; padding: 30mm 6mm 10mm; }
.cover .logo svg { width: 52mm; height: auto; }
.cover h1 { border: 0; font-size: 34pt; margin: 18mm 0 4mm; padding: 0; }
.cover .sub { font-size: 13pt; color: var(--muted); max-width: 140mm; }
.cover .meta { font-size: 9.5pt; color: var(--muted); border-top: 1pt solid var(--line); padding-top: 4mm; }
.cover .bar { width: 28mm; height: 2.5pt; background: var(--accent); }
.toc { break-before: page; }
.toc h1 { font-size: 20pt; }
.toc ol { list-style: none; padding: 0; margin: 0; }
.toc > ol > li { margin: 6pt 0 2pt; font-weight: 600; font-family: 'Jost', 'DM Sans', sans-serif; font-size: 11pt; break-inside: avoid; }
.toc ul { list-style: none; padding: 0 0 0 12pt; margin: 1pt 0 0; font-weight: 400; font-family: 'DM Sans', sans-serif; font-size: 8.6pt; columns: 2; column-gap: 10mm; }
.toc ul li { margin: 0.6pt 0; break-inside: avoid; }
.toc a { color: var(--ink); }
`;

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Oralign — Manuel développeur</title><style>${css}</style></head><body>
<section class="cover">
  <div><div class="logo">${logo}</div>
  <h1>Manuel développeur</h1>
  <div class="bar"></div>
  <p class="sub">Comprendre Oralign, installer le projet, et changer le code pas à pas, seul ou avec une IA. Chaque module a son chapitre, avec la base de données, les règles, des recettes et des captures d'écran.</p></div>
  <div class="meta">Version du ${esc(META.date)} · code décrit : branche <code>main</code>, commit <code>${esc(META.commit)}</code><br>La version à jour est toujours le dossier <code>docs/manual/</code> du dépôt. Captures prises sur des données de test.</div>
</section>
<nav class="toc"><h1>Sommaire</h1><ol>${tocHtml.join('')}</ol></nav>
${body}
<script src="file://${DEPS}/mermaid/dist/mermaid.min.js"></script>
</body></html>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const htmlPath = path.join(path.dirname(OUT), 'manual.html');
fs.writeFileSync(htmlPath, html);

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files', '--font-render-hinting=none'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 200)));
await page.goto('file://' + htmlPath, { waitUntil: 'load', timeout: 120000 });
const diagrams = await page.evaluate(async () => {
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict', fontFamily: 'DejaVu Sans, sans-serif', flowchart: { htmlLabels: true }, er: { useMaxWidth: true } });
  const nodes = [...document.querySelectorAll('pre.mermaid')];
  let failed = 0;
  for (const n of nodes) {
    try { await mermaid.run({ nodes: [n] }); } catch (e) { failed += 1; n.outerHTML = `<pre class="code"><code>${n.textContent.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</code></pre>`; }
  }
  await document.fonts.ready;
  return { total: nodes.length, failed };
});
console.log('mermaid', JSON.stringify(diagrams));
const deadLinks = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)).filter((id) => !document.getElementById(id)));
console.log('dead internal links', deadLinks.length, JSON.stringify(deadLinks.slice(0, 12)));
const imgs = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
console.log('broken images', imgs.length, imgs.slice(0, 3));
await page.pdf({
  path: OUT, format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate: '<div style="width:100%;font-family:DejaVu Sans,sans-serif;font-size:7.5px;color:#8a857d;padding:0 16mm;display:flex;justify-content:space-between"><span>Oralign · Manuel développeur</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
});
await browser.close();
console.log('pdf', OUT, (fs.statSync(OUT).size / 1048576).toFixed(1) + ' MB');
