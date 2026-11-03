// Gera PDFs do README e de docs/*.md em docs/pdf/. Uso: npm run pdf
// Requer: npm install e um Chromium do Playwright (npx playwright install chromium).
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'pdf');
const repoBlob = 'https://github.com/pedrospenques/adota-ong/blob/main/';
mkdirSync(out, { recursive: true });

const sources = [
  { file: 'README.md', dir: '' },
  ...readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => ({ file: `docs/${f}`, dir: 'docs' })),
];
const pdfNames = new Map(sources.map((s) => [posix.normalize(s.file), `${basename(s.file, '.md')}.pdf`]));

function rewriteLinks(html, dir) {
  return html.replace(/href="([^"#:]+?)(#[^"]*)?"/g, (m, href, hash = '') => {
    const target = posix.normalize(posix.join(dir, href));
    if (pdfNames.has(target)) return `href="${pdfNames.get(target)}${hash}"`;
    if (target.startsWith('..')) return m;
    return `href="${repoBlob}${target}${hash}"`;
  });
}

/** Embute imagens locais como data URI, para o PDF não depender de arquivos externos. */
function inlineImages(html, dir) {
  return html.replace(/src="([^":]+?\.(png|jpe?g|svg))"/g, (m, src, ext) => {
    const file = join(root, dir, src);
    if (!existsSync(file)) return m;
    const mime = ext === 'svg' ? 'image/svg+xml' : ext.startsWith('jp') ? 'image/jpeg' : 'image/png';
    return `src="data:${mime};base64,${readFileSync(file).toString('base64')}"`;
  });
}

const css = `
  img { max-width: 100%; height: auto; border: 1px solid #e5d9cc; border-radius: 6px; page-break-inside: avoid; }
  @page { margin: 18mm 16mm; }
  body { font: 11pt/1.55 "Segoe UI", Arial, sans-serif; color: #1f2933; }
  h1 { font-size: 22pt; border-bottom: 2px solid #4f1d10; padding-bottom: 6px; color: #4f1d10; }
  h2 { font-size: 15pt; margin-top: 22px; color: #4f1d10; border-bottom: 1px solid #e5d9cc; padding-bottom: 3px; }
  h3 { font-size: 12.5pt; margin-top: 16px; }
  a { color: #0d6e6a; }
  code { background: #f3ece4; padding: 1px 4px; border-radius: 3px; font: 9.5pt Consolas, monospace; }
  pre { background: #f6f1ea; border: 1px solid #e5d9cc; border-radius: 6px; padding: 10px; white-space: pre-wrap; word-break: break-word; page-break-inside: avoid; }
  pre code { background: none; padding: 0; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 10pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th, td { border: 1px solid #d8cdbf; padding: 5px 8px; vertical-align: top; text-align: left; }
  th { background: #f3ece4; }
  blockquote { margin: 10px 0; padding: 4px 14px; border-left: 4px solid #d2603c; background: #fbf4ec; }
  li { margin: 2px 0; }
`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, dir } of sources) {
  const md = readFileSync(join(root, file), 'utf8');
  const body = inlineImages(rewriteLinks(marked.parse(md, { gfm: true }), dir), dir);
  await page.setContent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`);
  const name = pdfNames.get(posix.normalize(file));
  await page.pdf({
    path: join(out, name), format: 'A4', printBackground: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#777"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
  });
  console.log(`[pdf] ${file} -> docs/pdf/${name}`);
}
await browser.close();
