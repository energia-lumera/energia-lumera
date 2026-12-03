// Vista previa del README del perfil, parecida a como lo muestra GitHub: escritorio y móvil
// (360 px, el caso más estrecho habitual), con tema claro y oscuro.
//
//   node fuentes/vista-previa.mjs
//
// Convierte solo el Markdown que usa este README (bloques HTML, títulos ##, listas, negrita y
// enlaces). Es una aproximación: la referencia final es el perfil publicado.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { render } from './render.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

function inline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

function markdownToHtml(markdown) {
  const out = [];
  let paragraph = [];
  let list = null;
  let html = null;

  const flush = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    if (list) out.push(`<ul>${list.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
    paragraph = [];
    list = null;
  };

  for (const line of markdown.split(/\r?\n/)) {
    // Bloque HTML: llega hasta la siguiente línea en blanco y no se interpreta (como en GitHub).
    if (html) {
      if (line.trim() === '') {
        out.push(html.join('\n'));
        html = null;
      } else html.push(line);
      continue;
    }
    if (line.trim() === '') {
      flush();
      continue;
    }
    if (line.startsWith('<') && !paragraph.length && !list) {
      html = [line];
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flush();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const item = line.match(/^- (.*)$/);
    if (item) {
      if (paragraph.length) flush();
      (list ??= []).push(item[1]);
      continue;
    }
    if (list && /^\s+\S/.test(line)) {
      list[list.length - 1] += ` ${line.trim()}`;
      continue;
    }
    paragraph.push(line.trim());
  }
  flush();
  if (html) out.push(html.join('\n'));
  return out.join('\n').replaceAll('src="assets/', 'src="../../assets/');
}

const body = markdownToHtml(readFileSync(join(root, 'README.md'), 'utf8'));

const page = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Vista previa del perfil · energia-lumera</title>
<style>
  body { margin: 0; padding: 20px; background: #6e7781; display: flex; gap: 20px; align-items: flex-start; }
  .tema { padding: 16px; border-radius: 8px; }
  .claro { --bg: #ffffff; --fg: #1f2328; --muted: #59636e; --border: #d1d9e0; --borderMuted: #d1d9e0b3; --link: #0969da; }
  .oscuro { --bg: #0d1117; --fg: #f0f6fc; --muted: #9198a1; --border: #3d444d; --borderMuted: #3d444db3; --link: #4493f8; }
  .tema { background: var(--bg); color: var(--fg); }
  .etiqueta { font: 12px ui-monospace, SFMono-Regular, Consolas, monospace; color: var(--muted); margin: 0 0 8px; }
  .box { border: 1px solid var(--border); border-radius: 6px; background: var(--bg); }
  .escritorio .box { width: 830px; padding: 24px 32px; }
  .movil .tema { width: 360px; padding: 16px 0; border-radius: 0; }
  .movil .box { margin: 0 16px; padding: 16px; }
  .movil .etiqueta { margin: 0 16px 8px; }
  .markdown-body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
    font-size: 16px; line-height: 1.5; word-wrap: break-word;
  }
  .markdown-body > :first-child { margin-top: 0; }
  .markdown-body p, .markdown-body ul { margin: 0 0 16px; }
  .markdown-body ul { padding-left: 2em; }
  .markdown-body h2 {
    margin: 24px 0 16px; font-size: 1.5em; font-weight: 600; line-height: 1.25;
    padding-bottom: .3em; border-bottom: 1px solid var(--borderMuted);
  }
  .markdown-body a { color: var(--link); text-decoration: underline; text-underline-offset: .2rem; }
  .markdown-body a:has(img) { text-decoration: none; }
  .markdown-body img { max-width: 100%; box-sizing: content-box; vertical-align: middle; }
  .markdown-body strong { font-weight: 600; }
</style>
</head>
<body>
<script>
  const modo = new URLSearchParams(location.search).get('modo') ?? 'escritorio';
  document.body.className = modo;
  const readme = ${JSON.stringify(body)};
  for (const tema of ['claro', 'oscuro']) {
    document.write(
      '<div class="tema ' + tema + '"><p class="etiqueta">energia-lumera / README.md · tema ' + tema +
      '</p><div class="box"><article class="markdown-body">' + readme + '</article></div></div>',
    );
  }
</script>
</body>
</html>
`;

mkdirSync(join(here, 'salida'), { recursive: true });
writeFileSync(join(here, 'salida', 'vista-previa.html'), page);
render('vista-escritorio');
render('vista-movil');
