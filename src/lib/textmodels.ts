import { unzipSync, strToU8, strFromU8, zipSync } from 'fflate';
import * as XLSX from 'xlsx';
import { packOdf, escapeXml } from './encoders';
import type { SampleKind } from '../types';

export interface DocBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'bullet' | 'quote' | 'code' | 'table';
  text?: string;
  rows?: string[][];
  pageBreakBefore?: boolean;
}

export interface DocModel {
  title: string;
  author?: string;
  blocks: DocBlock[];
}

export interface SheetData {
  name: string;
  rows: (string | number)[][];
}

export interface SheetModel {
  title: string;
  sheets: SheetData[];
}

export interface DeckSlide {
  title: string;
  bullets: string[];
  note?: string;
}

export interface DeckModel {
  title: string;
  slides: DeckSlide[];
}

export interface EbookModel {
  title: string;
  author: string;
  chapters: { title: string; blocks: DocBlock[] }[];
}

export interface Cue {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
}

export interface SubsModel {
  cues: Cue[];
  raw?: string;
}

export function baseName(name: string): string {
  const clean = name.split(/[\\/]/).pop() || name;
  const i = clean.lastIndexOf('.');
  return i > 0 ? clean.slice(0, i) : clean;
}

export function niceTitle(s: string): string {
  const cleaned = s
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned
    .split(' ')
    .map((w) => (w.length <= 2 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)))
    .map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')
    .replace(/\b(and|of|the|on|in|for|with)\b/g, (m) => m.toLowerCase())
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}

// ---------------- Page selection helpers ----------------
export function parsePageRange(spec: string, pageCount: number): number[] {
  const result = new Set<number>();
  const parts = spec.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const m = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!m) continue;
    const a = parseInt(m[1], 10);
    const b = m[2] ? parseInt(m[2], 10) : a;
    const start = Math.max(1, Math.min(a, b));
    const end = Math.min(pageCount, Math.max(a, b));
    for (let p = start; p <= end; p++) result.add(p);
  }
  if (result.size === 0) {
    for (let p = 1; p <= Math.min(pageCount, 1); p++) result.add(p);
  }
  return [...result].sort((a, b) => a - b);
}

export function selectPageNumbers(pageCount: number, mode: 'all' | 'range' | 'first', range: string): number[] {
  if (mode === 'all') return Array.from({ length: pageCount }, (_, i) => i + 1);
  if (mode === 'first') return [1];
  return parsePageRange(range, pageCount);
}

// Group DocModel into logical pages via pageBreakBefore or ~16 text units per page
export function docLogicalPages(doc: DocModel): DocBlock[][] {
  const pages: DocBlock[][] = [[]];
  let units = 0;
  for (const b of doc.blocks) {
    const cost = b.type === 'table' ? (b.rows?.length || 4) * 1.4 : b.type?.startsWith('h') ? 3 : Math.max(1.5, Math.ceil((b.text || '').length / 85));
    if (b.pageBreakBefore && pages[pages.length - 1].length > 0) {
      pages.push([]);
      units = 0;
    } else if (units + cost > 22 && pages[pages.length - 1].length > 0 && b.type !== 'table') {
      pages.push([]);
      units = 0;
    }
    pages[pages.length - 1].push(b);
    units += cost;
  }
  return pages.filter((p) => p.length > 0).length ? pages.filter((p) => p.length > 0) : [[]];
}

export function sliceDocByPages(doc: DocModel, mode: 'all' | 'range' | 'first', range: string): { doc: DocModel; pageCount: number } {
  const pages = docLogicalPages(doc);
  const selected = selectPageNumbers(pages.length, mode, range);
  const blocks: DocBlock[] = [];
  selected.forEach((pnum, idx) => {
    const pg = pages[pnum - 1] || [];
    pg.forEach((b, bi) => {
      blocks.push(bi === 0 && idx > 0 ? { ...b, pageBreakBefore: true } : { ...b, pageBreakBefore: bi === 0 ? false : b.pageBreakBefore });
    });
  });
  return { doc: { ...doc, blocks }, pageCount: selected.length };
}

// ---------------- Markdown / Text <-> DocModel ----------------
export function markdownToDoc(md: string, fallbackTitle = 'Document'): DocModel {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  let title = fallbackTitle;
  let titleSet = false;
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      i++;
      continue;
    }
    if (/^```/.test(line)) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        code.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i]
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
        const isSep = cells.every((c) => /^:?-{2,}:?$/.test(c));
        if (!isSep) rows.push(cells);
        i++;
      }
      if (rows.length) blocks.push({ type: 'table', rows });
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const text = cleanInline(h[2]);
      if (!titleSet && level === 1) {
        title = text;
        titleSet = true;
        blocks.push({ type: 'h1', text });
      } else {
        blocks.push({ type: level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3', text });
      }
      i++;
      continue;
    }
    if (/^[-*+]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      blocks.push({ type: 'bullet', text: cleanInline(line.replace(/^([-*+]|\d+\.)\s+/, '')) });
      i++;
      continue;
    }
    if (line.startsWith('>')) {
      blocks.push({ type: 'quote', text: cleanInline(line.replace(/^>\s?/, '')) });
      i++;
      continue;
    }
    if (/^(={3,}|-{3,})$/.test(line)) {
      // Setext heading underline from RST-style input
      const prev = blocks.pop();
      if (prev && prev.text) blocks.push({ type: line.startsWith('=') ? 'h2' : 'h3', text: prev.text });
      i++;
      continue;
    }
    // Merge wrapped plain lines into paragraph
    const para = [cleanInline(line)];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (!next || /^(#{1,6}\s|[-*+]\s|\d+\.\s|>|\||```)/.test(next)) break;
      para.push(cleanInline(next));
      i++;
    }
    blocks.push({ type: 'p', text: para.join(' ') });
  }
  if (!blocks.length) blocks.push({ type: 'p', text: '' });
  return { title, blocks };
}

function cleanInline(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
}

export function docToMarkdown(doc: DocModel): string {
  const out: string[] = [`# ${doc.title}`, ''];
  for (const b of doc.blocks) {
    switch (b.type) {
      case 'h1':
        out.push(`# ${b.text || ''}`, '');
        break;
      case 'h2':
        out.push(`## ${b.text || ''}`, '');
        break;
      case 'h3':
        out.push(`### ${b.text || ''}`, '');
        break;
      case 'bullet':
        out.push(`- ${b.text || ''}`);
        break;
      case 'quote':
        out.push(`> ${b.text || ''}`, '');
        break;
      case 'code':
        out.push('```', b.text || '', '```', '');
        break;
      case 'table': {
        const rows = b.rows || [];
        if (rows.length) {
          out.push('| ' + rows[0].join(' | ') + ' |');
          out.push('| ' + rows[0].map(() => '---').join(' | ') + ' |');
          for (const r of rows.slice(1)) out.push('| ' + r.map((c) => String(c ?? '')).join(' | ') + ' |');
          out.push('');
        }
        break;
      }
      default:
        out.push(b.text || '', '');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function docToPlainText(doc: DocModel): string {
  const out: string[] = [doc.title.toUpperCase(), ''];
  for (const b of doc.blocks) {
    if (b.type === 'table') {
      for (const r of b.rows || []) out.push(r.join('   '));
      out.push('');
    } else if (b.type === 'bullet') {
      out.push(`• ${b.text || ''}`);
    } else if (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') {
      out.push(b.text || '', '');
    } else if (b.type === 'code') {
      out.push(b.text || '', '');
    } else {
      out.push(b.text || '');
      if (b.type !== 'p') out.push('');
      else out.push('');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function inlineToHtml(s: string): string {
  // Preserve simple emphasis if present in escaped form — we keep clean text paragraphs.
  return escapeXml(s);
}

export function docBlocksToHtmlInner(blocks: DocBlock[]): string {
  const parts: string[] = [];
  let listOpen = false;
  for (const b of blocks) {
    if (b.type === 'bullet') {
      if (!listOpen) {
        parts.push('<ul>');
        listOpen = true;
      }
      parts.push(`<li>${inlineToHtml(b.text || '')}</li>`);
      continue;
    }
    if (listOpen) {
      parts.push('</ul>');
      listOpen = false;
    }
    const br = b.pageBreakBefore ? ' style="break-before: page;"' : '';
    switch (b.type) {
      case 'h1':
        parts.push(`<h1${br}>${inlineToHtml(b.text || '')}</h1>`);
        break;
      case 'h2':
        parts.push(`<h2${br}>${inlineToHtml(b.text || '')}</h2>`);
        break;
      case 'h3':
        parts.push(`<h3>${inlineToHtml(b.text || '')}</h3>`);
        break;
      case 'quote':
        parts.push(`<blockquote>${inlineToHtml(b.text || '')}</blockquote>`);
        break;
      case 'code':
        parts.push(`<pre>${escapeXml(b.text || '')}</pre>`);
        break;
      case 'table': {
        const rows = b.rows || [];
        const trs = rows
          .map((r, ri) => {
            const tag = ri === 0 ? 'th' : 'td';
            return '<tr>' + r.map((c) => `<${tag}>${escapeXml(String(c ?? ''))}</${tag}>`).join('') + '</tr>';
          })
          .join('');
        parts.push(`<table>${trs}</table>`);
        break;
      }
      default:
        parts.push(`<p${br}>${inlineToHtml(b.text || '')}</p>`);
    }
  }
  if (listOpen) parts.push('</ul>');
  return parts.join('\n');
}

export function docToHtml(doc: DocModel, styled = true): string {
  const css = styled
    ? `<style>
  :root { color-scheme: light; }
  body { max-width: 740px; margin: 56px auto; padding: 0 28px; background: #fbf7ef; color: #1e1c18; font-family: Georgia, 'Times New Roman', serif; line-height: 1.68; font-size: 17px; }
  h1, h2, h3 { font-family: Georgia, serif; line-height: 1.2; color: #1e1c18; letter-spacing: -0.015em; }
  h1 { font-size: 38px; border-bottom: 3px solid #e05226; padding-bottom: 14px; }
  h2 { font-size: 26px; margin-top: 36px; }
  h3 { font-size: 20px; }
  p { margin: 0 0 16px; }
  blockquote { border-left: 3px solid #466e3f; margin: 24px 0; padding: 8px 22px; color: #4f473b; font-style: italic; background: #f3ede2; }
  pre { font-family: 'Courier New', monospace; font-size: 13px; background: #f3ede2; padding: 18px; border: 1px solid #d6ccb9; overflow: auto; white-space: pre-wrap; }
  table { border-collapse: collapse; width: 100%; margin: 24px 0; font-family: system-ui, sans-serif; font-size: 14px; }
  th, td { border: 1px solid #d6ccb9; padding: 8px 12px; text-align: left; }
  th { background: #e8dfcf; font-weight: 600; }
  ul { margin: 12px 0 20px; padding-left: 24px; }
  footer { margin-top: 56px; font-family: monospace; font-size: 11px; color: #6d6456; border-top: 1px solid #d6ccb9; padding-top: 12px; }
</style>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeXml(doc.title)}</title>
${css}
</head>
<body>
<h1>${escapeXml(doc.title)}</h1>
${docBlocksToHtmlInner(doc.blocks)}
<footer>Converted locally with Beside · 0 bytes uploaded</footer>
</body>
</html>`;
}

export function htmlToDoc(html: string, fallbackTitle = 'Document'): DocModel {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const body = doc.body || doc;
  const blocks: DocBlock[] = [];
  let title = body.querySelector('title')?.textContent?.trim() || '';
  const pushText = (t: string, type: DocBlock['type']) => {
    const clean = t.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    if (type === 'h1' && !title) title = clean;
    blocks.push({ type, text: clean });
  };

  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg') continue;
      if (tag === 'h1') pushText(child.textContent || '', 'h1');
      else if (tag === 'h2') pushText(child.textContent || '', 'h2');
      else if (tag === 'h3' || tag === 'h4') pushText(child.textContent || '', 'h3');
      else if (tag === 'p') pushText(child.textContent || '', 'p');
      else if (tag === 'blockquote') pushText(child.textContent || '', 'quote');
      else if (tag === 'pre') blocks.push({ type: 'code', text: child.textContent || '' });
      else if (tag === 'li') pushText(child.textContent || '', 'bullet');
      else if (tag === 'ul' || tag === 'ol') {
        for (const li of Array.from(child.children)) {
          if (li.tagName.toLowerCase() === 'li') pushText(li.textContent || '', 'bullet');
        }
      } else if (tag === 'table') {
        const rows: string[][] = [];
        child.querySelectorAll('tr').forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th,td')).map((c) => (c.textContent || '').trim());
          if (cells.length) rows.push(cells);
        });
        if (rows.length) blocks.push({ type: 'table', rows });
      } else {
        walk(child);
      }
    }
  };
  if (body.children.length === 0) {
    const txt = (body.textContent || '').trim();
    if (txt) blocks.push({ type: 'p', text: txt });
  } else {
    walk(body);
  }
  const finalTitle = title || niceTitle(fallbackTitle);
  // Strip duplicate first h1 if equal to doc title header
  const trimmed = blocks[0] && blocks[0].type === 'h1' && blocks[0].text === finalTitle ? blocks.slice(1) : blocks;
  return { title: finalTitle, blocks: trimmed.length ? trimmed : [{ type: 'p', text: (doc.body?.textContent || '').slice(0, 4000) }] };
}

export function docToLatex(doc: DocModel): string {
  const esc = (s: string) =>
    s
      .replace(/\\/g, '\\textbackslash{}')
      .replace(/&/g, '\\&')
      .replace(/%/g, '\\%')
      .replace(/\$/g, '\\$')
      .replace(/#/g, '\\#')
      .replace(/_/g, '\\_')
      .replace(/\{/g, '\\{')
      .replace(/\}/g, '\\}');
  const lines = [
    '\\documentclass[11pt]{article}',
    '\\usepackage[T1]{fontenc}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[margin=1in]{geometry}',
    '\\usepackage{booktabs}',
    `\\title{${esc(doc.title)}}`,
    `\\author{${esc(doc.author || 'Beside Local Press')}}`,
    '\\begin{document}',
    '\\maketitle',
    '',
  ];
  let itemize = false;
  for (const b of doc.blocks) {
    if (b.type === 'bullet') {
      if (!itemize) {
        lines.push('\\begin{itemize}');
        itemize = true;
      }
      lines.push(`  \\item ${esc(b.text || '')}`);
      continue;
    }
    if (itemize) {
      lines.push('\\end{itemize}', '');
      itemize = false;
    }
    if (b.pageBreakBefore) lines.push('\\newpage');
    switch (b.type) {
      case 'h1':
        lines.push(`\\section{${esc(b.text || '')}}`, '');
        break;
      case 'h2':
        lines.push(`\\subsection{${esc(b.text || '')}}`, '');
        break;
      case 'h3':
        lines.push(`\\subsubsection{${esc(b.text || '')}}`, '');
        break;
      case 'quote':
        lines.push('\\begin{quote}', esc(b.text || ''), '\\end{quote}', '');
        break;
      case 'code':
        lines.push('\\begin{verbatim}', b.text || '', '\\end{verbatim}', '');
        break;
      case 'table': {
        const rows = b.rows || [];
        const cols = Math.max(1, rows[0]?.length || 1);
        lines.push(`\\begin{tabular}{${'l'.repeat(cols)}}`, '\\toprule');
        rows.forEach((r, i) => {
          lines.push(r.map((c) => esc(String(c ?? ''))).join(' & ') + ' \\\\');
          if (i === 0) lines.push('\\midrule');
        });
        lines.push('\\bottomrule', '\\end{tabular}', '');
        break;
      }
      default:
        lines.push(esc(b.text || ''), '');
    }
  }
  if (itemize) lines.push('\\end{itemize}');
  lines.push('\\end{document}', '');
  return lines.join('\n');
}

export function latexToMarkdown(tex: string): string {
  let s = tex;
  s = s.replace(/%.*$/gm, '');
  s = s.replace(/\\title\{([^}]*)\}/g, '# $1');
  s = s.replace(/\\maketitle/g, '');
  s = s.replace(/\\section\*?\{([^}]*)\}/g, '\n\n## $1\n');
  s = s.replace(/\\subsection\*?\{([^}]*)\}/g, '\n\n### $1\n');
  s = s.replace(/\\subsubsection\*?\{([^}]*)\}/g, '\n\n#### $1\n');
  s = s.replace(/\\begin\{document\}|\\end\{document\}|\\documentclass(\[[^\]]*\])?\{[^}]*\}|\\usepackage(\[[^\]]*\])?\{[^}]*\}/g, '');
  s = s.replace(/\\begin\{itemize\}|\\end\{itemize\}/g, '');
  s = s.replace(/\\item\s+/g, '\n- ');
  s = s.replace(/\\textbf\{([^}]*)\}/g, '**$1**');
  s = s.replace(/\\emph\{([^}]*)\}/g, '*$1*');
  s = s.replace(/\\begin\{quote\}/g, '\n> ').replace(/\\end\{quote\}/g, '\n');
  s = s.replace(/\\[a-zA-Z]+(\[[^\]]*\])?(\{[^}]*\})?/g, ' ');
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

export function docToRst(doc: DocModel): string {
  const lines: string[] = [doc.title, '='.repeat(Math.max(4, doc.title.length)), ''];
  for (const b of doc.blocks) {
    switch (b.type) {
      case 'h1':
        lines.push(b.text || '', '='.repeat(Math.max(4, (b.text || '').length)), '');
        break;
      case 'h2':
        lines.push(b.text || '', '-'.repeat(Math.max(4, (b.text || '').length)), '');
        break;
      case 'h3':
        lines.push(b.text || '', '^'.repeat(Math.max(4, (b.text || '').length)), '');
        break;
      case 'bullet':
        lines.push(`* ${b.text || ''}`);
        break;
      case 'quote':
        lines.push(`  ${b.text || ''}`, '');
        break;
      case 'code':
        lines.push('::', '', ...(b.text || '').split('\n').map((l) => '    ' + l), '');
        break;
      case 'table':
        for (const r of b.rows || []) lines.push('  ' + r.join(' | '));
        lines.push('');
        break;
      default:
        lines.push(b.text || '', '');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

export function rstToMarkdown(rst: string): string {
  const lines = rst.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const next = (lines[i + 1] || '').trim();
    if (l.trim() && next && /^={3,}$/.test(next)) {
      out.push(`# ${l.trim()}`);
      i++;
    } else if (l.trim() && next && /^-{3,}$/.test(next)) {
      out.push(`## ${l.trim()}`);
      i++;
    } else if (l.trim() && next && /^\^{3,}$/.test(next)) {
      out.push(`### ${l.trim()}`);
      i++;
    } else if (/^\* /.test(l)) {
      out.push(`- ${l.slice(2)}`);
    } else {
      out.push(l);
    }
  }
  return out.join('\n');
}

export function docToRtf(doc: DocModel): string {
  const esc = (s: string) => {
    let out = '';
    for (const ch of s) {
      const code = ch.codePointAt(0)!;
      if (ch === '\\' || ch === '{' || ch === '}') out += '\\' + ch;
      else if (ch === '\n') out += '\\line ';
      else if (code < 128) out += ch;
      else out += `\\u${code > 32767 ? code - 65536 : code}?`;
    }
    return out;
  };
  const parts: string[] = [
    '{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\froman Times New Roman;}{\\f1\\fswiss Helvetica;}{\\f2\\fmodern Courier New;}}\\viewkind4\\uc1',
    `{\\pard\\qc\\f0\\fs40\\b ${esc(doc.title)}\\b0\\par}`,
    '\\pard',
  ];
  for (const b of doc.blocks) {
    const br = b.pageBreakBefore ? '\\page ' : '';
    switch (b.type) {
      case 'h1':
        parts.push(`{\\pard\\f0\\fs32\\b ${br}${esc(b.text || '')}\\b0\\par}\\pard`);
        break;
      case 'h2':
        parts.push(`{\\pard\\f0\\fs26\\b ${br}${esc(b.text || '')}\\b0\\par}\\pard`);
        break;
      case 'h3':
        parts.push(`{\\pard\\f1\\fs23\\b ${br}${esc(b.text || '')}\\b0\\par}\\pard`);
        break;
      case 'bullet':
        parts.push(`\\pard\\li360\\fi-180 {\\'95\\tab ${esc(b.text || '')}}\\par\\pard`);
        break;
      case 'quote':
        parts.push(`\\pard\\li360\\ri360\\i ${esc(b.text || '')}\\i0\\par\\pard`);
        break;
      case 'code':
        parts.push(`\\pard\\f2\\fs19 ${esc(b.text || '')}\\f0\\fs22\\par\\pard`);
        break;
      case 'table': {
        for (const r of b.rows || []) {
          parts.push('\\trowd');
          for (let ci = 0; ci < r.length; ci++) parts.push(`\\cellx${(ci + 1) * 1800}`);
          for (const c of r) parts.push(`${esc(String(c ?? ''))}\\cell `);
          parts.push('\\row');
        }
        parts.push('\\pard');
        break;
      }
      default:
        parts.push(`\\pard\\fs22 ${esc(b.text || '')}\\par`);
    }
  }
  parts.push('}');
  return parts.join('\n');
}

export function rtfToPlainText(rtf: string): string {
  let s = rtf;
  s = s.replace(/\\par[d]?/g, '\n');
  s = s.replace(/\\line/g, '\n');
  s = s.replace(/\\'([0-9a-fA-F]{2})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
  s = s.replace(/\\u(-?\d+)\??/g, (_m, num) => String.fromCharCode(parseInt(num, 10)));
  s = s.replace(/\\tab/g, '\t');
  s = s.replace(/\\[a-zA-Z]+-?\d* ?/g, '');
  s = s.replace(/[{}]/g, '');
  return s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n\n');
}

// ---------------- DOCX (OOXML zip via fflate) ----------------
export function buildDocx(doc: DocModel): Uint8Array {
  const p = (text: string, opts: { style?: string; bold?: boolean; size?: number; italic?: boolean } = {}) => {
    const rpr: string[] = [];
    if (opts.bold) rpr.push('<w:b/>');
    if (opts.italic) rpr.push('<w:i/>');
    if (opts.size) rpr.push(`<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>`);
    const ppr = opts.style ? `<w:pPr><w:pStyle w:val="${opts.style}"/></w:pPr>` : '';
    const runs = text
      .split('\n')
      .map((line, idx) => `${idx > 0 ? '<w:r><w:br/></w:r>' : ''}<w:r><w:rPr>${rpr.join('')}</w:rPr><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`)
      .join('');
    return `<w:p>${ppr}${runs}</w:p>`;
  };
  const body: string[] = [];
  body.push(p(doc.title, { style: 'Title' }));
  for (const b of doc.blocks) {
    const br = b.pageBreakBefore ? '<w:r><w:br w:type="page"/></w:r>' : '';
    const prependBr = (xml: string) => xml.replace('<w:p>', `<w:p>${br ? '<w:r><w:br w:type="page"/></w:r>' : ''}`).replace('<w:p><w:r><w:br w:type="page"/></w:r>', `<w:p>${br}`);
    void prependBr;
    if (b.type === 'h1') body.push(`<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${br}<w:r><w:t xml:space="preserve">${escapeXml(b.text || '')}</w:t></w:r></w:p>`);
    else if (b.type === 'h2') body.push(`<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${br}<w:r><w:t xml:space="preserve">${escapeXml(b.text || '')}</w:t></w:r></w:p>`);
    else if (b.type === 'h3') body.push(p(b.text || '', { bold: true, size: 26 }));
    else if (b.type === 'bullet') body.push(`<w:p><w:pPr><w:pStyle w:val="ListParagraph"/></w:pPr><w:r><w:t xml:space="preserve">•  ${escapeXml(b.text || '')}</w:t></w:r></w:p>`);
    else if (b.type === 'quote') body.push(p(b.text || '', { italic: true }));
    else if (b.type === 'code') body.push(p(b.text || '', { size: 19 }));
    else if (b.type === 'table') {
      const rows = b.rows || [];
      const nCols = Math.max(1, rows[0]?.length || 1);
      const colW = Math.floor(9000 / nCols);
      const tblPr = `<w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="B9AD97"/><w:left w:val="single" w:sz="4" w:space="0" w:color="B9AD97"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="B9AD97"/><w:right w:val="single" w:sz="4" w:space="0" w:color="B9AD97"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D6CCB9"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D6CCB9"/></w:tblBorders></w:tblPr>`;
      const grid = `<w:tblGrid>${Array.from({ length: nCols }, () => `<w:gridCol w:w="${colW}"/>`).join('')}</w:tblGrid>`;
      const trs = rows
        .map(
          (r, ri) =>
            `<w:tr>${Array.from({ length: nCols }, (_x, ci) => {
              const cell = escapeXml(String(r[ci] ?? ''));
              const shd = ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="E8DFCF"/>' : '';
              return `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${shd}</w:tcPr>${p(cell, { bold: ri === 0, size: 20 })}</w:tc>`;
            }).join('')}</w:tr>`
        )
        .join('');
      body.push(`<w:tbl>${tblPr}${grid}${trs}</w:tbl>`);
    } else body.push(`${br ? p('') : ''}${p(b.text || '')}`);
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Georgia"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:color w:val="E05226"/><w:sz w:val="44"/><w:szCs w:val="44"/></w:rPr><w:pPr><w:spacing w:after="240"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:color w:val="1E1C18"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr><w:pPr><w:spacing w:before="280" w:after="120"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:pPr><w:spacing w:before="220" w:after="100"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360"/></w:pPr></w:style>
</w:styles>`;

  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(doc.title)}</dc:title><dc:creator>${escapeXml(doc.author || 'Beside')}</dc:creator></cp:coreProperties>`;

  return zipSync(
    {
      '[Content_Types].xml': strToU8(contentTypes),
      '_rels/.rels': strToU8(rels),
      'word/document.xml': strToU8(documentXml),
      'word/_rels/document.xml.rels': strToU8(docRels),
      'word/styles.xml': strToU8(styles),
      'docProps/core.xml': strToU8(core),
    },
    { level: 6 }
  );
}

export function extractDocx(bytes: Uint8Array): DocModel | null {
  try {
    const files = unzipSync(bytes);
    const xmlBytes = files['word/document.xml'];
    if (!xmlBytes) return null;
    const xml = strFromU8(xmlBytes);
    const xmlDoc = new DOMParser().parseFromString(xml, 'application/xml');
    const getLocal = (root: Element, name: string) => {
      const out: Element[] = [];
      const all = root.getElementsByTagName('*');
      for (let i = 0; i < all.length; i++) if (all[i].localName === name) out.push(all[i]);
      return out;
    };
    const directParas = (el: Element) => {
      const list = getLocal(el, 'p');
      // Only include p's not inside nested tables when processing body level (handled below)
      return list.map((pEl) => {
        const texts = getLocal(pEl, 't').map((t) => t.textContent || '');
        const pStyle = getLocal(pEl, 'pStyle')[0]?.getAttribute('w:val') || getLocal(pEl, 'pStyle')[0]?.getAttribute('val') || '';
        return { text: texts.join('').trim(), pStyle };
      });
    };
    const bodyList = getLocal(xmlDoc.documentElement, 'body');
    const body = bodyList[0];
    if (!body) return null;
    const blocks: DocBlock[] = [];
    let title = 'Document';
    for (const child of Array.from(body.children)) {
      if (child.localName === 'p') {
        const text = getLocal(child, 't').map((t) => t.textContent || '').join('').trim();
        const st = getLocal(child, 'pStyle')[0];
        const styleVal = st ? st.getAttribute('w:val') || st.getAttribute('val') || '' : '';
        if (!text) continue;
        if (styleVal === 'Title' || (!blocks.length && styleVal === 'Heading1')) {
          title = text;
        } else if (styleVal === 'Heading1') blocks.push({ type: 'h2', text });
        else if (styleVal === 'Heading2') blocks.push({ type: 'h3', text });
        else blocks.push({ type: 'p', text });
      } else if (child.localName === 'tbl') {
        const rows: string[][] = [];
        for (const tr of Array.from(child.children)) {
          if (tr.localName !== 'tr') continue;
          const row: string[] = [];
          for (const tc of Array.from(tr.children)) {
            if (tc.localName !== 'tc') continue;
            row.push(directParas(tc).map((d) => d.text).filter(Boolean).join(' '));
          }
          if (row.length) rows.push(row);
        }
        if (rows.length) blocks.push({ type: 'table', rows });
      }
    }
    return { title, blocks: blocks.length ? blocks : [{ type: 'p', text: '' }] };
  } catch {
    return null;
  }
}

// ---------------- ODT & ODP ----------------
export function buildOdt(
  doc: DocModel,
  mimeType = 'application/vnd.oasis.opendocument.text'
): Uint8Array {
  const body: string[] = [];
  for (const b of doc.blocks) {
    const br = b.pageBreakBefore ? ' text:style-name="BreakPage"' : '';
    void br;
    if (b.type === 'h1') body.push(`<text:h text:style-name="Heading_20_1" text:outline-level="1">${escapeXml(b.text || '')}</text:h>`);
    else if (b.type === 'h2') body.push(`<text:h text:style-name="Heading_20_2" text:outline-level="2">${escapeXml(b.text || '')}</text:h>`);
    else if (b.type === 'bullet') body.push(`<text:p>• ${escapeXml(b.text || '')}</text:p>`);
    else if (b.type === 'table') {
      const rows = b.rows || [];
      const cols = Math.max(1, rows[0]?.length || 1);
      const trs = rows
        .map((r) => `<table:table-row>${Array.from({ length: cols }, (_x, ci) => `<table:table-cell office:value-type="string"><text:p>${escapeXml(String(r[ci] ?? ''))}</text:p></table:table-cell>`).join('')}</table:table-row>`)
        .join('');
      body.push(`<table:table table:name="Table"><table:table-column table:number-columns-repeated="${cols}"/>${trs}</table:table>`);
    } else body.push(`<text:p>${escapeXml(b.text || '')}</text:p>`);
  }
  const content = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">
<office:automatic-styles/>
<office:body><office:text><text:p text:style-name="Title">${escapeXml(doc.title)}</text:p>${body.join('')}</office:text></office:body></office:document-content>`;
  const styles = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" office:version="1.2"><office:styles><style:style xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" style:name="Standard" style:family="paragraph"/></office:styles></office:document-styles>`;
  return packOdf(mimeType, content, styles);
}

export function buildOdp(
  deck: DeckModel,
  mimeType = 'application/vnd.oasis.opendocument.presentation'
): Uint8Array {
  const ns =
    'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"';
  const pages = deck.slides
    .map((s, i) => {
      const bullets = s.bullets.map((b) => `<text:p>• ${escapeXml(b)}</text:p>`).join('');
      return `<draw:page draw:name="Slide ${i + 1}" draw:master-page-name="Default">
  <draw:frame svg:x="0.8in" svg:y="0.6in" svg:width="8.6in" svg:height="1.3in"><draw:text-box><text:p>${escapeXml(s.title)}</text:p></draw:text-box></draw:frame>
  <draw:frame svg:x="0.9in" svg:y="2.2in" svg:width="8.2in" svg:height="5in"><draw:text-box>${bullets}</draw:text-box></draw:frame>
</draw:page>`;
    })
    .join('');
  const content = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${ns} office:version="1.2"><office:body><office:presentation>${pages}</office:presentation></office:body></office:document-content>`;
  const styles = `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${ns} office:version="1.2"><office:master-styles><draw:master-page draw:name="Default"/></office:master-styles></office:document-styles>`;
  return packOdf(mimeType, content, styles);
}

// ---------------- Spreadsheets via SheetJS ----------------
export function sheetModelFromArrayBuffer(buf: ArrayBuffer | Uint8Array, title: string): SheetModel {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const wb = XLSX.read(u8, { type: 'array' });
  const sheets: SheetData[] = wb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' }) as (string | number)[][],
  }));
  return { title, sheets: sheets.length ? sheets : [{ name: 'Sheet1', rows: [] }] };
}

export function sheetModelToXlsx(model: SheetModel, bookType: 'xlsx' | 'biff8' | 'ods' = 'xlsx'): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const s of model.sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows.length ? s.rows : [['']]);
    const safeName = (s.name || 'Sheet1').replace(/[\\/?*[\]:]/g, ' ').slice(0, 30) || 'Sheet1';
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }
  const out = XLSX.write(wb, { type: 'array', bookType });
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

export function sheetModelToDelimited(model: SheetModel, delimiter: '\t' | ','): string {
  const ws = XLSX.utils.aoa_to_sheet(model.sheets[0]?.rows.length ? model.sheets[0].rows : [['']]);
  return XLSX.utils.sheet_to_csv(ws, { FS: delimiter });
}

export function sheetModelToHtml(model: SheetModel): string {
  const parts = model.sheets.map((s) => {
    const rows = s.rows
      .map((r, ri) => {
        const tag = ri === 0 ? 'th' : 'td';
        return '<tr>' + r.map((c) => `<${tag}>${escapeXml(String(c ?? ''))}</${tag}>`).join('') + '</tr>';
      })
      .join('');
    return `<h2>${escapeXml(s.name)}</h2><table><thead>${rows}</thead></table>`;
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeXml(model.title)}</title><style>body{font-family:system-ui,sans-serif;background:#fbf7ef;color:#1e1c18;max-width:980px;margin:40px auto;padding:0 24px}table{border-collapse:collapse;width:100%;margin-bottom:32px;font-size:13px}th,td{border:1px solid #d6ccb9;padding:7px 10px;text-align:left}th{background:#e8dfcf}h1{font-family:Georgia,serif;font-size:32px}</style></head><body><h1>${escapeXml(model.title)}</h1>${parts.join('')}</body></html>`;
}

export function sheetToDoc(model: SheetModel): DocModel {
  const blocks: DocBlock[] = [];
  model.sheets.forEach((s, idx) => {
    blocks.push({ type: 'h2', text: s.name, pageBreakBefore: idx > 0 && model.sheets.length <= 6 });
    blocks.push({ type: 'table', rows: s.rows.slice(0, 80).map((r) => r.map((c) => String(c ?? ''))) });
  });
  return { title: model.title, blocks };
}

// ---------------- Presentations (PPTX via pptxgenjs dynamic import, read via fflate) ----------------
export async function buildPptx(deck: DeckModel): Promise<Uint8Array> {
  const mod = await import('pptxgenjs');
  const PptxGenJS = mod.default || (mod as unknown as { default: new () => InstanceType<typeof mod.default> }).default;
  const pptx = new PptxGenJS();
  pptx.title = deck.title;
  pptx.author = 'Beside';
  pptx.subject = 'Converted locally with Beside';
  pptx.defineLayout({ name: 'BESIDE_WIDE', width: 13.333, height: 7.5 });
  pptx.layout = 'BESIDE_WIDE';

  deck.slides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    const dark = idx === 0;
    slide.background = { color: dark ? '1E1C18' : 'FBF7EF' };
    // Accent bar
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.22, h: 7.5, fill: { color: 'E05226' } });
    // Slide number pill
    slide.addText(String(idx + 1).padStart(2, '0'), {
      x: 11.8,
      y: 6.65,
      w: 1.1,
      h: 0.4,
      fontSize: 12,
      fontFace: 'Courier New',
      color: dark ? 'E05226' : '6D6456',
      align: 'right',
    });
    slide.addText(s.title, {
      x: 0.85,
      y: dark ? 1.9 : 0.85,
      w: 11.6,
      h: dark ? 2.0 : 1.3,
      fontSize: dark ? 44 : 34,
      fontFace: 'Georgia',
      bold: true,
      color: dark ? 'FBF7EF' : '1E1C18',
      valign: 'middle',
    });
    if (s.bullets.length) {
      slide.addText(
        s.bullets.map((b) => ({
          text: b,
          options: { bullet: { code: '25A0' }, breakLine: true, color: dark ? 'E8DFCF' : '3A352C' },
        })),
        {
          x: 0.95,
          y: dark ? 4.1 : 2.45,
          w: 11.2,
          h: dark ? 2.4 : 4.2,
          fontSize: dark ? 20 : 21,
          fontFace: 'Helvetica',
          paraSpaceAfter: 14,
          valign: 'top',
        }
      );
    }
    if (s.note) {
      slide.addNotes(s.note);
    }
  });

  const out = await pptx.write({ outputType: 'arraybuffer' });
  return new Uint8Array(out as ArrayBuffer);
}

export function extractPptx(bytes: Uint8Array): DeckModel | null {
  try {
    const files = unzipSync(bytes);
    const slidePaths = Object.keys(files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
      .sort((a, b) => parseInt(a.match(/(\d+)\.xml$/)![1], 10) - parseInt(b.match(/(\d+)\.xml$/)![1], 10));
    if (!slidePaths.length) return null;
    const slides: DeckSlide[] = [];
    let deckTitle = 'Imported deck';
    for (const p of slidePaths) {
      const xml = strFromU8(files[p]);
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const sps: Element[] = [];
      const all = doc.getElementsByTagName('*');
      for (let i = 0; i < all.length; i++) if (all[i].localName === 'sp') sps.push(all[i]);
      const titles: string[] = [];
      const bullets: string[] = [];
      for (const sp of sps) {
        const isTitle = Array.from(sp.getElementsByTagName('*')).some((el) => el.localName === 'ph' && /title/i.test(el.getAttribute('type') || ''));
        const paras: string[] = [];
        for (const child of Array.from(sp.getElementsByTagName('*'))) {
          if (child.localName !== 'p') continue;
          const runs: string[] = [];
          for (const t of Array.from(child.getElementsByTagName('*'))) {
            if (t.localName === 't' && t.textContent) runs.push(t.textContent);
          }
          const txt = runs.join('').trim();
          if (txt) paras.push(txt);
        }
        if (isTitle && paras.length) titles.push(paras.join(' '));
        else bullets.push(...paras);
      }
      if (!titles.length && bullets.length) {
        titles.push(bullets.shift()!);
      }
      if (!titles.length) titles.push(`Slide ${slides.length + 1}`);
      slides.push({ title: titles[0], bullets });
      if (slides.length === 1) deckTitle = titles[0];
    }
    return { title: deckTitle, slides };
  } catch {
    return null;
  }
}

export function slidesToDoc(deck: DeckModel): DocModel {
  const blocks: DocBlock[] = [];
  deck.slides.forEach((s, i) => {
    blocks.push({ type: 'h2', text: `${i + 1}. ${s.title}`, pageBreakBefore: i > 0 });
    s.bullets.forEach((b) => blocks.push({ type: 'bullet', text: b }));
    if (s.note) blocks.push({ type: 'p', text: s.note });
  });
  return { title: deck.title, blocks };
}

export function docToSlides(doc: DocModel): DeckModel {
  const slides: DeckSlide[] = [{ title: doc.title, bullets: ['Converted locally with Beside'] }];
  let current: DeckSlide | null = null;
  for (const b of doc.blocks) {
    if (b.type === 'h1' || b.type === 'h2') {
      current = { title: b.text || 'Section', bullets: [] };
      slides.push(current);
    } else if (b.type === 'table') {
      for (const r of (b.rows || []).slice(0, 5)) {
        const line = r.join(' · ');
        if (current) current.bullets.push(line);
      }
    } else if (b.text) {
      const txt = b.text.trim();
      if (!txt) continue;
      if (b.type === 'bullet') {
        if (!current) {
          current = slides[0];
        }
        current.bullets.push(txt);
      } else {
        // Split long paragraphs into short slide bullets by sentence
        const sentences = txt.match(/[^.!?]+[.!?]?/g) || [txt];
        for (const s of sentences) {
          const clean = s.trim();
          if (clean.length < 4) continue;
          if (current) current.bullets.push(clean.slice(0, 140));
          else slides[0].bullets.push(clean.slice(0, 140));
        }
      }
    }
    // Roll over to a new slide when 5 bullets accumulate
    if (current && current.bullets.length > 5) {
      const extraBullets: string[] = current.bullets.splice(4);
      const nextSlide: DeckSlide = { title: `${current.title} (cont.)`, bullets: extraBullets };
      slides.push(nextSlide);
      current = nextSlide;
    }
  }
  const cleaned = slides.map((s) => ({ ...s, bullets: s.bullets.length ? s.bullets : ['See full notes in original document'] }));
  return { title: doc.title, slides: cleaned };
}

// ---------------- Ebooks ----------------
export function buildEpub(model: EbookModel): Uint8Array {
  const uid = `urn:beside:${Math.random().toString(36).slice(2, 12)}`;
  const d = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const chapters: { title: string; blocks: DocBlock[] }[] = model.chapters.length
    ? model.chapters
    : [{ title: model.title, blocks: [{ type: 'p' as const, text: '' }] }];

  const opfManifest = [
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    '<item id="css" href="style.css" media-type="text/css"/>',
    ...chapters.map((_, i) => `<item id="chap${i + 1}" href="chap${i + 1}.xhtml" media-type="application/xhtml+xml"/>`),
  ].join('');
  const spine = chapters.map((_, i) => `<itemref idref="chap${i + 1}"/>`).join('');
  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${uid}</dc:identifier>
    <dc:title>${escapeXml(model.title)}</dc:title>
    <dc:language>en</dc:language>
    <dc:creator>${escapeXml(model.author || 'Beside Local Press')}</dc:creator>
    <meta property="dcterms:modified">${d}</meta>
  </metadata>
  <manifest>${opfManifest}</manifest>
  <spine>${spine}</spine>
</package>`;

  const navItems = chapters.map((c, i) => `<li><a href="chap${i + 1}.xhtml">${escapeXml(c.title)}</a></li>`).join('');
  const navXhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><meta charset="utf-8"/><title>Contents</title></head>
<body><nav epub:type="toc"><h1>Contents</h1><ol>${navItems}</ol></nav></body></html>`;

  const entries: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {};
  entries['mimetype'] = [strToU8('application/epub+zip'), { level: 0 }];
  entries['META-INF/container.xml'] = strToU8(`<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  entries['OEBPS/content.opf'] = strToU8(opf);
  entries['OEBPS/nav.xhtml'] = strToU8(navXhtml);
  entries['OEBPS/style.css'] = strToU8('body{font-family:serif;line-height:1.6;margin:1em}h1,h2{line-height:1.2}');

  chapters.forEach((c, i) => {
    const chapterDoc: DocModel = { title: c.title, blocks: c.blocks };
    const inner = docBlocksToHtmlInner(chapterDoc.blocks)
      // Remove xmlns-incompatible entities? Already escaped via escapeXml; self-close <br/> etc none generated.
      .replace(/<br>/g, '<br/>');
    const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" lang="en"><head><meta charset="utf-8"/><title>${escapeXml(c.title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body><section><h1>${escapeXml(c.title)}</h1>${inner}</section></body></html>`;
    entries[`OEBPS/chap${i + 1}.xhtml`] = strToU8(xhtml);
  });
  return zipSync(entries, { level: 6 });
}

export function extractEpub(bytes: Uint8Array): EbookModel | null {
  try {
    const files = unzipSync(bytes);
    let opfPath = '';
    if (files['META-INF/container.xml']) {
      const cXml = strFromU8(files['META-INF/container.xml']);
      const doc = new DOMParser().parseFromString(cXml, 'application/xml');
      const rf = doc.getElementsByTagName('rootfile')[0] || doc.getElementsByTagName('*')[0];
      opfPath = rf?.getAttribute('full-path') || '';
    }
    if (!opfPath) opfPath = Object.keys(files).find((k) => k.endsWith('.opf')) || '';
    if (!opfPath || !files[opfPath]) return null;

    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const opfDoc = new DOMParser().parseFromString(strFromU8(files[opfPath]), 'application/xml');
    const title = opfDoc.getElementsByTagName('dc:title')[0]?.textContent?.trim() || opfDoc.getElementsByTagName('title')[0]?.textContent?.trim() || 'Untitled';
    const author = opfDoc.getElementsByTagName('dc:creator')[0]?.textContent?.trim() || 'Unknown';

    const manifest = new Map<string, string>();
    const items = opfDoc.getElementsByTagName('item');
    for (let i = 0; i < items.length; i++) {
      const id = items[i].getAttribute('id');
      const href = items[i].getAttribute('href');
      const mt = items[i].getAttribute('media-type') || '';
      if (id && href && (mt.includes('html') || /\.x?html?$/i.test(href))) {
        manifest.set(id, decodeURIComponent(href).split('#')[0]);
      }
    }
    const spineIds: string[] = [];
    const refs = opfDoc.getElementsByTagName('itemref');
    for (let i = 0; i < refs.length; i++) {
      const idref = refs[i].getAttribute('idref');
      if (idref && manifest.has(idref)) spineIds.push(idref);
    }
    const hrefs = spineIds.length ? spineIds.map((id) => manifest.get(id)!) : [...manifest.values()];
    const chapters: { title: string; blocks: DocBlock[] }[] = [];
    for (const href of hrefs.slice(0, 120)) {
      const path = opfDir + href;
      const normPath = path.replace(/\/\.\//g, '/').replace(/([^:]\/)\/+/g, '$1');
      const data = files[normPath] || files[path];
      if (!data) continue;
      const htmlStr = new TextDecoder('utf-8').decode(data);
      const cd = htmlToDoc(htmlStr, niceTitle(href));
      const cleanTitle = cd.title && cd.title !== niceTitle(href) ? cd.title : niceTitle(href);
      if (cd.blocks.length) chapters.push({ title: cleanTitle, blocks: cd.blocks });
    }
    if (!chapters.length) return null;
    return { title, author, chapters };
  } catch {
    return null;
  }
}

export function docToEbook(doc: DocModel, author = 'Local Author'): EbookModel {
  const chapters: { title: string; blocks: DocBlock[] }[] = [];
  const ensureChapter = (titleText: string): { title: string; blocks: DocBlock[] } => {
    const c = { title: titleText, blocks: [] as DocBlock[] };
    chapters.push(c);
    return c;
  };
  let cur: { title: string; blocks: DocBlock[] } | null = null;
  for (const b of doc.blocks) {
    if (b.type === 'h1' || (b.type === 'h2' && b.pageBreakBefore)) {
      cur = ensureChapter(b.text || `Chapter ${chapters.length + 1}`);
    } else {
      if (!cur) cur = ensureChapter(doc.title);
      cur.blocks.push(b);
    }
  }
  if (!chapters.length) chapters.push({ title: doc.title, blocks: doc.blocks });
  return { title: doc.title, author: doc.author || author, chapters };
}

export function ebookToDoc(model: EbookModel): DocModel {
  const blocks: DocBlock[] = [];
  model.chapters.forEach((c, i) => {
    blocks.push({ type: 'h1', text: c.title, pageBreakBefore: i > 0 });
    blocks.push(...c.blocks);
  });
  return { title: model.title, author: model.author, blocks };
}

export function buildFb2(model: EbookModel): Uint8Array {
  const sections = model.chapters
    .map(
      (c) =>
        `<section><title><p>${escapeXml(c.title)}</p></title>${c.blocks
          .map((b) => {
            if (b.type === 'table') return `<p>${escapeXml((b.rows || []).map((r) => r.join(' — ')).join('\n'))}</p>`;
            return `<p>${escapeXml(b.text || '')}</p>`;
          })
          .join('')}</section>`
    )
    .join('');
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
<description><title-info><genre>prose_nonfiction</genre><author><first-name>${escapeXml(model.author)}</first-name></author><book-title>${escapeXml(model.title)}</book-title><lang>en</lang></title-info></description>
<body>${sections}</body></FictionBook>`;
  return strToU8(xml);
}

export function extractFb2(xml: string): EbookModel {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const title = doc.getElementsByTagName('book-title')[0]?.textContent?.trim() || 'FictionBook';
  const author = doc.getElementsByTagName('author')[0]?.textContent?.trim() || 'Author';
  const bodies: Element[] = [];
  const all = doc.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) if (all[i].localName === 'body') bodies.push(all[i]);
  const blocks: DocBlock[] = [];
  const localOf = (el: Element) => el.localName || el.nodeName.replace(/^.*:/, '');
  const findChildText = (el: Element, tag: string): string => {
    for (const ch of Array.from(el.children)) {
      if (localOf(ch) === tag) return (ch.textContent || '').replace(/\s+/g, ' ').trim();
    }
    return '';
  };
  const visit = (el: Element) => {
    const ln = localOf(el);
    if (ln === 'section') {
      const t = findChildText(el, 'title');
      blocks.push({ type: 'h2', text: t || 'Section' });
      for (const ch of Array.from(el.children)) {
        if (localOf(ch) !== 'title') visit(ch);
      }
      return;
    }
    if (ln === 'p') {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ type: 'p', text: t });
      return;
    }
    for (const ch of Array.from(el.children)) visit(ch);
  };
  for (const body of bodies) visit(body);
  return { title, author, chapters: docToEbook({ title, blocks: blocks.length ? blocks : [{ type: 'p', text: xml.replace(/<[^>]+>/g, ' ').slice(0, 5000) }] }).chapters };
}

// ---------------- XPS & PostScript (input readers) ----------------
export function extractXps(bytes: Uint8Array): DocModel | null {
  try {
    const files = unzipSync(bytes);
    const pagePaths = Object.keys(files)
      .filter((k) => /\.fpage$/i.test(k))
      .sort();
    if (!pagePaths.length) return null;
    const blocks: DocBlock[] = [];
    let pageNum = 0;
    for (const p of pagePaths) {
      pageNum++;
      const xml = strFromU8(files[p]);
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const glyphs: Element[] = [];
      const all = doc.getElementsByTagName('*');
      for (let i = 0; i < all.length; i++) if (all[i].localName === 'Glyphs') glyphs.push(all[i]);
      const lines = glyphs.map((g) => g.getAttribute('UnicodeString') || '').filter(Boolean);
      lines.forEach((line, i) => blocks.push({ type: i === 0 ? 'h2' : 'p', text: line, pageBreakBefore: i === 0 && pageNum > 1 }));
    }
    return { title: niceTitle('XPS Document'), blocks };
  } catch {
    return null;
  }
}

export function extractPostscript(text: string): DocModel {
  // Pull literal strings (...) used with show / (..) ... Tj and TJ arrays
  const matches: string[] = [];
  const re = /\((?:\\.|[^\\()])*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[0].slice(1, -1);
    const unesc = raw.replace(/\\n/g, ' ').replace(/\\r/g, ' ').replace(/\\t/g, ' ').replace(/\\([()\\])/g, '$1').trim();
    if (unesc.length >= 2) matches.push(unesc);
  }
  const paragraphs = matches.length ? matches : [text.slice(0, 6000)];
  return {
    title: niceTitle('PostScript Document'),
    blocks: paragraphs.map((t, i) => ({ type: i === 0 ? 'h1' : 'p', text: t, pageBreakBefore: false })),
  };
}

export function docToPostscript(doc: DocModel, eps = false): string {
  const esc = (s: string) => s.replace(/[\\()]/g, (m) => '\\' + m).replace(/[^\x20-\x7E]/g, '');
  const pages: string[][] = [];
  let lines: string[] = [];
  const lineHeight = 18;
  let y = 750;
  const pushLine = (txt: string, font = 'Times-Roman', size = 12) => {
    if (y < 60) {
      pages.push(lines);
      lines = [];
      y = 750;
    }
    lines.push(`/${font} findfont ${size} scalefont setfont 60 ${y} moveto (${esc(txt)}) show`);
    y -= size >= 18 ? size + 14 : lineHeight;
  };
  pushLine(doc.title, 'Times-Bold', 22);
  y -= 10;
  for (const b of doc.blocks) {
    if (b.pageBreakBefore) {
      pages.push(lines);
      lines = [];
      y = 750;
    }
    if (b.type === 'table') {
      for (const r of (b.rows || []).slice(0, 40)) pushLine(r.join('   '), 'Helvetica', 10);
      continue;
    }
    const font = b.type === 'h1' || b.type === 'h2' ? 'Times-Bold' : b.type === 'code' ? 'Courier' : 'Times-Roman';
    const size = b.type === 'h1' ? 18 : b.type === 'h2' ? 14 : 11;
    const words = (b.text || '').split(' ');
    let cur = b.type === 'bullet' ? '- ' : '';
    for (const w of words) {
      if ((cur + w).length > 82) {
        pushLine(cur, font, size);
        cur = w + ' ';
      } else cur += w + ' ';
    }
    if (cur.trim()) pushLine(cur, font, size);
    y -= b.type?.startsWith('h') ? 6 : 8;
  }
  pages.push(lines);

  const header = eps
    ? `%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 612 792\n%%Creator: Beside Local Engine\n%%Pages: 1\n%%EndComments\n`
    : `%!PS-Adobe-3.0\n%%Creator: Beside Local Engine\n%%Title: ${esc(doc.title)}\n%%Pages: ${pages.length}\n%%EndComments\n`;

  const pageDefs = pages
    .map(
      (pg, i) =>
        `${eps ? '' : `%%Page: ${i + 1} ${i + 1}\nnewpage\n`}${pg.join('\n')}\nshowpage\n`
    )
    .join('');

  return `${header}${pageDefs}%%EOF\n`;
}

// ---------------- Subtitles ----------------
export function parseTimestampMs(s: string): number {
  const clean = s.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600000 + parts[1] * 60000 + Math.round(parts[2] * 1000);
  if (parts.length === 2) return parts[0] * 60000 + Math.round(parts[1] * 1000);
  return Math.round((parts[0] || 0) * 1000);
}

export function formatSrtTime(ms: number): string {
  const v = Math.max(0, Math.round(ms));
  const h = Math.floor(v / 3600000);
  const m = Math.floor((v % 3600000) / 60000);
  const s = Math.floor((v % 60000) / 1000);
  const milli = v % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(milli).padStart(3, '0')}`;
}

export function formatVttTime(ms: number): string {
  return formatSrtTime(ms).replace(',', '.');
}

export function formatAssTime(ms: number): string {
  const v = Math.max(0, Math.round(ms));
  const h = Math.floor(v / 3600000);
  const m = Math.floor((v % 3600000) / 60000);
  const s = Math.floor((v % 60000) / 1000);
  const cs = Math.floor((v % 1000) / 10);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function parseSubs(text: string, ext = 'srt'): Cue[] {
  const cues: Cue[] = [];
  const norm = text.replace(/\r\n?/g, '\n');

  if (ext === 'ass' || ext === 'ssa') {
    for (const line of norm.split('\n')) {
      if (!line.startsWith('Dialogue:')) continue;
      const rest = line.slice('Dialogue:'.length).trim();
      const parts = rest.split(',');
      if (parts.length < 10) continue;
      const start = parseAssTime(parts[1]);
      const end = parseAssTime(parts[2]);
      const rawTxt = parts.slice(9).join(',');
      const cleanTxt = rawTxt
        .replace(/\{\\[^}]*\}/g, '')
        .replace(/\\N/gi, '\n')
        .replace(/\\n/g, '\n')
        .trim();
      if (cleanTxt) cues.push({ index: cues.length + 1, startMs: start, endMs: Math.max(start + 100, end), text: cleanTxt });
    }
    return cues;
  }

  if (ext === 'sub' || /\{\d+\}\{\d+\}/.test(norm)) {
    const re = /\{(\d+)\}\{(\d+)\}([^\n]*)/g;
    let m: RegExpExecArray | null;
    const fps = 23.976;
    while ((m = re.exec(norm))) {
      const startMs = Math.round((parseInt(m[1], 10) / fps) * 1000);
      const endMs = Math.round((parseInt(m[2], 10) / fps) * 1000);
      const t = m[3].replace(/\|/g, '\n').trim();
      if (t) cues.push({ index: cues.length + 1, startMs, endMs: Math.max(startMs + 200, endMs), text: t });
    }
    return cues;
  }

  // SRT or VTT
  const body = norm.replace(/^WEBVTT[^\n]*\n/, '');
  const blocks = body.split(/\n\n+/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim().length > 0 && !l.startsWith('NOTE'));
    if (!lines.length) continue;
    const arrowIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowIdx === -1) continue;
    const timing = lines[arrowIdx];
    const [sPart, ePart] = timing.split('-->');
    const startMs = parseTimestampMs(sPart.trim());
    const endMs = parseTimestampMs((ePart || '').trim().split(' ')[0]);
    const textLines = lines.slice(arrowIdx + 1);
    const txt = textLines.join('\n').trim();
    if (txt) cues.push({ index: cues.length + 1, startMs, endMs: Math.max(startMs + 100, endMs), text: txt });
  }
  return cues;
}

function parseAssTime(s: string): number {
  // h:mm:ss.cc
  const m = s.trim().match(/^(\d+):(\d+):(\d+)\.(\d+)$/);
  if (!m) return parseTimestampMs(s);
  return parseInt(m[1], 10) * 3600000 + parseInt(m[2], 10) * 60000 + parseInt(m[3], 10) * 1000 + parseInt(m[4].padEnd(3, '0').slice(0, 3), 10);
}

export function formatSubs(cues: Cue[], targetExt: string, shiftMs = 0): string {
  const shifted = cues.map((c, i) => ({
    ...c,
    index: i + 1,
    startMs: Math.max(0, c.startMs + shiftMs),
    endMs: Math.max(Math.max(0, c.startMs + shiftMs) + 100, c.endMs + shiftMs),
  }));

  if (targetExt === 'txt') {
    return shifted.map((c) => `[${formatSrtTime(c.startMs).slice(0, 12)}] ${c.text}`).join('\n') + '\n';
  }
  if (targetExt === 'vtt') {
    const body = shifted
      .map((c) => `${formatVttTime(c.startMs)} --> ${formatVttTime(c.endMs)}\n${c.text}`)
      .join('\n\n');
    return `WEBVTT\nKind: captions\nLanguage: en\n\n${body}\n`;
  }
  if (targetExt === 'ass' || targetExt === 'ssa') {
    const ver = targetExt === 'ass' ? 'v4.00+' : 'v4.00';
    const fmt = targetExt === 'ass' ? 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text' : 'Format: Marked, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text';
    const styleFmt = targetExt === 'ass' ? 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding' : 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, TertiaryColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, AlphaLevel, Encoding';
    const styleLine =
      targetExt === 'ass'
        ? 'Style: Beside,Georgia,46,&H00EFEAF4,&H000000FF,&H001E1C18,&H801E1C18,0,0,0,0,100,100,0,0,1,2.5,1,2,40,40,46,1'
        : 'Style: Beside,Georgia,22,239,239,244,28,0,0,1,2,2,2,20,20,25,128,1';
    const head = `[Script Info]\nTitle: Converted locally with Beside\nScriptType: ${ver}\nPlayResX: 1280\nPlayResY: 720\nWrapStyle: 2\n\n[V4+ Styles]\n${styleFmt}\n${styleLine}\n\n[Events]\n${fmt}`;
    // For SSA use its own styles section header & format
    const header = targetExt === 'ssa' ? head.replace('[V4+ Styles]', '[V4 Styles]').replace(`Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding`, styleFmt) : head;
    void head;
    const events = shifted
      .map((c) => {
        const txt = c.text.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, '\\N');
        return targetExt === 'ass'
          ? `Dialogue: 0,${formatAssTime(c.startMs)},${formatAssTime(c.endMs)},Beside,,0,0,0,,${txt}`
          : `Dialogue: Marked=0,${formatAssTime(c.startMs)},${formatAssTime(c.endMs)},Beside,,20,20,20,,${txt}`;
      })
      .join('\n');
    const fixedHeader = targetExt === 'ssa' ? header.replace(/^Format: .*$/m, 'Format: Marked, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text') : header;
    return `${fixedHeader}\n${events}\n`;
  }
  if (targetExt === 'sub') {
    const fps = 23.976;
    return shifted
      .map((c) => `{${Math.round((c.startMs / 1000) * fps)}}{${Math.round((c.endMs / 1000) * fps)}}${c.text.replace(/\r?\n/g, '|')}`)
      .join('\n') + '\n';
  }
  // SRT default
  return shifted.map((c) => `${c.index}\n${formatSrtTime(c.startMs)} --> ${formatSrtTime(c.endMs)}\n${c.text}`).join('\n\n') + '\n';
}

export function subsToDoc(subs: SubsModel, title: string): DocModel {
  return {
    title,
    blocks: subs.cues.map((c) => ({ type: 'p', text: `[${formatSrtTime(c.startMs).slice(0, 11)}]  ${c.text.replace(/\n/g, ' ')}` })),
  };
}

// ---------------- Sample content synthesizers (genuine backing data for sample files) ----------------
export const REPORT_PAGES: { heading: string; paras: string[] }[] = [
  {
    heading: 'Field Notes on Alpine Moss',
    paras: [
      'Observed along the northern ridge at 2,140 metres, the moss forms soft olive cushions between fractured limestone and old snowmelt channels. Where the stone holds morning warmth, colonies thicken into deep mats; on the shaded side they stay flat and close to the rock.',
      'Each sample was photographed in diffuse daylight against a warm cream card and logged by hand before being bagged. Nothing was taken from protected patches. The notebook pages were pressed flat overnight under brass weights so the margins kept their honest curl.',
      'Notes from this survey were typeset on warm paper with orange proofing marks and green marginal ticks for verified specimens — the same palette we keep reaching for in the studio.',
    ],
  },
  {
    heading: '2. Conditions and Method',
    paras: [
      'Humidity averaged 78 percent across the week. Measurements were taken at first light, before the valley mist lifted, using a pocket hygrometer and a folding brass rule.',
      'Twelve quadrats of 25 by 25 centimetres were marked with cotton cord. Coverage was estimated in quarters, recorded to the nearest quarter-square, then averaged by slope aspect.',
      'Specimens that required later microscopy were pressed between unbleached blotters and kept in paper envelopes, never in plastic, to avoid trapping condensation.',
    ],
  },
  {
    heading: '3. Observations from the Quadrats',
    paras: [
      'The eastern slope held the most consistent carpets of bryophytes. On quadrats four and seven, small liverworts traced the damp seams of each rock with surprising precision.',
      'Birds used the tallest tussocks as perches, leaving clean grey seeds along the northern edges. Every trace of movement was noted in pencil and later transferred to the clean ledger.',
      'By Thursday afternoon the wind turned dry and the moss pulled inward, going from a lush olive green to a dusty grey-green in under twenty minutes. It was a good reminder that nothing in a specimen bag behaves like it does on the mountain.',
    ],
  },
  {
    heading: '4. Summary and Next Visit',
    paras: [
      'We recommend returning in late September, after the first night frosts but before heavy snow closes the track. Two visits per season are enough to build an honest record without trampling the site.',
      'All raw notes, photographs and counts are archived together in a single folder, saved beside their original scans so anyone picking up the folder finds every version at a glance.',
      'Prepared in the Beside print room. Set in serif on cream stock, proofed locally, never sent through a cloud queue.',
    ],
  },
];

export function sampleReportDoc(): DocModel {
  const blocks: DocBlock[] = [];
  REPORT_PAGES.forEach((pg, idx) => {
    blocks.push({ type: idx === 0 ? 'h1' : 'h2', text: pg.heading, pageBreakBefore: idx > 0 });
    pg.paras.forEach((p) => blocks.push({ type: 'p', text: p }));
  });
  blocks.push({
    type: 'table',
    rows: [
      ['Quadrat', 'Aspect', 'Coverage', 'Humidity'],
      ['Q-01', 'North-east', '72%', '79%'],
      ['Q-04', 'East', '91%', '84%'],
      ['Q-07', 'East', '88%', '81%'],
      ['Q-10', 'North', '64%', '76%'],
    ],
  });
  return { title: 'Field Notes on Alpine Moss', author: 'Kobo Field Studio', blocks };
}

export function sampleInvoiceDoc(): DocModel {
  return {
    title: 'Invoice #0428 — Studio Services',
    author: 'Kobo Print & Bindery',
    blocks: [
      { type: 'p', text: 'Issued to: Harbor Press Editions · 18 Margin Lane · Billing period: March 2026' },
      { type: 'h2', text: 'Line items' },
      {
        type: 'table',
        rows: [
          ['Description', 'Qty', 'Unit', 'Amount'],
          ['Letterpress plates (moss & cream inks)', '3', '$42.00', '$126.00'],
          ['Heavy cotton stock, 300gsm sheets', '250', '$0.85', '$212.50'],
          ['Bookbinding — hand-sewn signatures', '40', '$11.50', '$460.00'],
          ['Foil edge finishing (burnt orange)', '40', '$4.00', '$160.00'],
          ['Total due', '', '', '$958.50'],
        ],
      },
      { type: 'h2', text: 'Payment & terms' },
      { type: 'p', text: 'Payable within 30 days. Reference 0428-HPE on transfer. This invoice was rendered locally on your machine; no client or billing data was sent anywhere.' },
    ],
  };
}

export function sampleNotesDoc(kind: SampleKind = 'notes'): DocModel {
  if (kind === 'latex') {
    const tex = `\\documentclass[11pt]{article}
\\usepackage[T1]{fontenc}
\\title{Margins of the Printed Page}
\\author{Studio Research}
\\begin{document}
\\maketitle
\\section{Why Paper Still Matters}
Paper slows a reader down in the right places. A generous inner margin lets the hand hold a book without covering a single line of type.
\\section{Local Workflows}
\\begin{itemize}
\\item Files stay on disk next to the originals they came from.
\\item Batch jobs convert overnight without waiting on an upload queue.
\\item Presets carry quality, page ranges and output folders together.
\\end{itemize}
\\subsection{Open Formats}
LaTeX, Markdown and OpenDocument text share plain readable text at their core, which makes them natural companions.
\\end{document}`;
    return markdownToDoc(latexToMarkdown(tex), 'Margins of the Printed Page');
  }
  const md = `# Spring Studio Notes

## Small tools that stay out of the way

The best desk tools are the ones you barely notice. A brass ruler, a pot of paste, a converter that sits quietly in the menu bar until you hold a key.

- Hold **Space** and the format wheel opens right under your cursor.
- Drop a file on a format and the result lands beside the original.
- Set sensible defaults once — quality, size, pages — and stop thinking about them.

> Your files never leave the room.

## Batch notes from April

We converted four hundred press scans to web-sized WebP while finishing coffee. Average size dropped from 18 MB to 640 KB, quality preset at 85, originals untouched.

| Item | Old size | New size |
| ---- | -------- | -------- |
| Proof 01 | 18.2 MB | 620 KB |
| Proof 02 | 17.9 MB | 598 KB |
`;
  return markdownToDoc(md, 'Spring Studio Notes');
}

export function sampleBudgetModel(): SheetModel {
  return {
    title: 'Q3 Studio Budget',
    sheets: [
      {
        name: 'Summary',
        rows: [
          ['Category', 'Budget (USD)', 'Spent (USD)', 'Remaining (USD)'],
          ['Paper & stock', 12000, 8450, 3550],
          ['Inks & plates', 4500, 3120, 1380],
          ['Binding & thread', 8200, 6975, 1225],
          ['Equipment upkeep', 6000, 4190, 1810],
          ['Studio rent', 18000, 18000, 0],
          ['Total', 48700, 40735, 7965],
        ],
      },
      {
        name: 'Expenses',
        rows: [
          ['Date', 'Vendor', 'Item', 'Amount'],
          ['2026-04-02', 'Hahn Paper Mill', 'Cotton rag stock 300gsm', 1850],
          ['2026-04-05', 'Tintoretto Inks', 'Olive & tangerine offset ink', 420],
          ['2026-04-09', 'Studio Electric', 'Press motor service', 310],
          ['2026-04-14', 'Linen Supply Co', 'Bookcloth bolts', 960],
          ['2026-04-21', 'Brass Works', 'Guillotine blades', 540],
        ],
      },
      {
        name: 'Forecast',
        rows: [
          ['Quarter', 'Orders', 'Unit revenue', 'Projected revenue'],
          ['Q1', 320, 68, 21760],
          ['Q2', 410, 72, 29520],
          ['Q3', 485, 75, 36375],
          ['Q4', 560, 78, 43680],
        ],
      },
    ],
  };
}

export function sampleDeckModel(): DeckModel {
  return {
    title: 'Local First, Always',
    slides: [
      { title: 'Local First, Always', bullets: ['A quiet converter for Mac, Windows and Linux', 'Beside Design Group · Spring 2026'] },
      { title: 'The problem with upload converters', bullets: ['Waiting on upstream bandwidth for large rushes', 'Sensitive contracts sitting on a stranger’s disk', 'Usage caps right in the middle of a deadline'] },
      { title: 'Drop, hold Space, done', bullets: ['Wheel blooms at the cursor — no hunting menus', 'Drop files straight onto the target format', 'Results save beside the originals by default'] },
      { title: 'Built for batches of hundreds', bullets: ['Parallel local engines saturate your own CPU', 'Per-file presets for quality, size and page range', 'Progress you can watch at a glance'] },
      { title: 'Everyday families, special formats', bullets: ['Images, PDFs, Word, Excel and decks', 'Audio, video, archives and ebooks', 'LaTeX, DjVu, XPS, Pages and subtitles too'] },
      { title: 'Your files never leave the room', bullets: ['Zero network calls during conversion', 'EXIF and location tags stripped on request', 'macOS, Windows and Linux, in paper and ink'] },
    ],
  };
}

export function sampleEbookModel(): EbookModel {
  const chapters = [
    {
      title: 'I. The Weight of a Sheet',
      paras: [
        'Before a book is words, it is a weight in the hand and a sound between the thumb and forefinger. Printers know within a moment of lifting a ream whether paper will lie flat or fight them.',
        'We began this little guide with a simple rule: describe only what can be touched. Paper grain, ink sit, the dry whisper of uncoated stock turning on a quiet afternoon.',
        'On our workbench in early spring there were four stacks — cream cotton, grey board, newsprint offcuts, and a heavy rag card dyed the colour of weak tea.',
      ],
    },
    {
      title: 'II. Inks That Remember Trees',
      paras: [
        'Good ink is mostly patience and binder. Black ink should look like ink, not a hole cut in the paper; tangerine should glow without shouting; moss green should feel like shade under pines.',
        'When we mixed our studio’s house orange, we wrote the recipe in pencil on a sticky label and taped it inside the cabinet door. It is still there, smudged at the corners, worth far more than the memory of it.',
        'Every proof pull was laid on the same bench beside the morning’s first pull so that small shifts in pressure could not hide.',
      ],
    },
    {
      title: 'III. Margins Are Part of the Text',
      paras: [
        'A margin is not empty space. It is where the reader holds the book, where a pencil note lives, where the eye rests between one thought and the next.',
        'Set too narrow, margins make even kind words look hurried. Set with a little generosity, an ordinary page acquires calm — the way a room does when someone clears a chair for you.',
        'Keep a little breathing room in tools, too. Fewer buttons that shout, more gestures that work the first time.',
      ],
    },
    {
      title: 'IV. Keeping Things Close',
      paras: [
        'There is a quiet dignity in software that runs entirely on the machine in front of you. No spinning wheels asking permission from a distant building, no progress bars tied to someone else’s afternoon.',
        'When a job is done it belongs on the shelf — beside the manuscript, beside the negative, beside the recording — where your hands already know to look for it.',
        'We hope whatever you make next sits comfortably beside what inspired it.',
      ],
    },
  ];
  return {
    title: 'The Paper Trail',
    author: 'Beside Studio Editions',
    chapters: chapters.map((c) => ({
      title: c.title,
      blocks: [
        ...c.paras.map((t) => ({ type: 'p', text: t }) as DocBlock),
        ...(c.title.startsWith('IV')
          ? [{ type: 'quote', text: 'Keep the originals close, and never trade quiet tools for busy ones.' } as DocBlock]
          : []),
      ],
    })),
  };
}

export function sampleSubsModel(): SubsModel {
  const lines = [
    'Every morning the press wakes up before the rest of the street.',
    'There is ink on the door handles, on the ledger, on everything we love.',
    'We mix tangerine first because it forgives nothing.',
    'Hold a proof up to the window — never trust the desk lamp alone.',
    'People think margins are leftovers. They are not.',
    'A margin is where your thumb belongs when you turn the page.',
    'We keep every proof beside the sheet it came from.',
    'If something goes wrong, you compare the two on the same bench.',
    'Paper is honest. It tells you what pressure did.',
    'And what about the digital files?',
    'Same rule. Keep them on your own disk.',
    'Convert them on your own machine.',
    'Never send a manuscript across the ocean just to change its jacket.',
    'In our workshop everything stays in the room.',
    'Whether it is a stack of cotton paper or four hundred scans.',
    'Beside the original. Always.',
  ];
  const cues: Cue[] = [];
  let t = 800;
  lines.forEach((text, i) => {
    const dur = 2200 + (i % 4) * 380;
    cues.push({ index: i + 1, startMs: t, endMs: t + dur, text });
    t += dur + 260;
  });
  return { cues };
}

export function docToCbzPages(doc: DocModel): number {
  return docLogicalPages(doc).length;
}
