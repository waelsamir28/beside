import { jsPDF } from 'jspdf';
import type { Presets } from '../types';
import {
  type DocModel,
  type DocBlock,
  type DeckModel,
  type SheetModel,
  docLogicalPages,
  selectPageNumbers,
  sheetToDoc,
} from './textmodels';
import { renderSlideToCanvas } from './media';

const PAPER: [number, number, number] = [251, 247, 239];
const SAND: [number, number, number] = [232, 223, 207];
const INK: [number, number, number] = [30, 28, 24];
const MUTED: [number, number, number] = [109, 100, 86];
const ORANGE: [number, number, number] = [224, 82, 38];
const MOSS: [number, number, number] = [70, 110, 63];
const LINE: [number, number, number] = [214, 204, 185];

function cleanPdfText(s: string): string {
  return (s || '')
    .replace(/\t/g, '  ')
    .replace(/\u2011/g, '-')
    .replace(/[\u2028\u2029]/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, (ch) => {
      // Keep common symbols that jsPDF maps via WinAnsi; degrade rare glyphs cleanly
      const code = ch.charCodeAt(0);
      if (code === 0x20ac || code === 0x2022) return ch;
      return '?';
    });
}

function startPage(doc: jsPDF, title: string, pageNum: number, w: number, h: number, showHeader = true) {
  doc.setPage(doc.getNumberOfPages());
  doc.setFillColor(PAPER[0], PAPER[1], PAPER[2]);
  doc.rect(0, 0, w, h, 'F');

  if (showHeader) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(cleanPdfText(title.toUpperCase().slice(0, 54)), 56, 38);
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
    doc.setLineWidth(0.8);
    doc.line(56, 46, w - 56, 46);
  }

  doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.line(56, h - 42, w - 56, h - 42);
  doc.text('BESIDE LOCAL ENGINE', 56, h - 26);
  doc.text(`PAGE ${pageNum}`, w - 56, h - 26, { align: 'right' });
}

function drawBlocksOnPdf(doc: jsPDF, title: string, blocks: DocBlock[], pageW: number, pageH: number) {
  const margin = 62;
  const contentW = pageW - margin * 2;
  const bottomLimit = pageH - 64;
  let y = 96;
  let pageCounter = doc.getNumberOfPages();
  startPage(doc, title, pageCounter, pageW, pageH);

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      pageCounter++;
      y = 96;
      startPage(doc, title, pageCounter, pageW, pageH);
    }
  };

  const writeWrapped = (text: string, font: string, style: string, size: number, rgb: [number, number, number], indent = 0, extraGap = 10) => {
    doc.setFont(font, style);
    doc.setFontSize(size);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    const lines: string[] = doc.splitTextToSize(cleanPdfText(text), contentW - indent);
    const lh = size * 1.42;
    for (const line of lines) {
      ensureSpace(lh);
      doc.text(line, margin + indent, y);
      y += lh;
    }
    y += extraGap;
  };

  for (const b of blocks) {
    if (b.pageBreakBefore) {
      doc.addPage();
      pageCounter++;
      y = 96;
      startPage(doc, title, pageCounter, pageW, pageH);
    }
    switch (b.type) {
      case 'h1':
        writeWrapped(b.text || '', 'times', 'bold', 23, INK, 0, 12);
        doc.setFillColor(ORANGE[0], ORANGE[1], ORANGE[2]);
        doc.rect(margin, y - 10, 90, 3, 'F');
        y += 12;
        break;
      case 'h2':
        y += 6;
        writeWrapped(b.text || '', 'times', 'bold', 16, INK, 0, 8);
        break;
      case 'h3':
        writeWrapped(b.text || '', 'helvetica', 'bold', 12, INK, 0, 5);
        break;
      case 'bullet':
        for (const [li, line] of doc.splitTextToSize(cleanPdfText(b.text || ''), contentW - 20).entries()) {
          ensureSpace(17);
          if (li === 0) {
            doc.setFillColor(ORANGE[0], ORANGE[1], ORANGE[2]);
            doc.rect(margin + 2, y - 6.5, 4.5, 4.5, 'F');
          }
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(11);
          doc.setTextColor(42, 38, 32);
          doc.text(line, margin + 18, y);
          y += 16;
        }
        y += 4;
        break;
      case 'quote': {
        const lines: string[] = doc.splitTextToSize(cleanPdfText(b.text || ''), contentW - 34);
        const boxH = lines.length * 17 + 18;
        ensureSpace(boxH + 8);
        doc.setFillColor(243, 237, 226);
        doc.rect(margin, y - 13, contentW, boxH, 'F');
        doc.setFillColor(MOSS[0], MOSS[1], MOSS[2]);
        doc.rect(margin, y - 13, 3, boxH, 'F');
        doc.setFont('times', 'italic');
        doc.setFontSize(11.5);
        doc.setTextColor(74, 67, 55);
        let ty = y + 5;
        for (const l of lines) {
          doc.text(l, margin + 18, ty);
          ty += 17;
        }
        y += boxH + 12;
        break;
      }
      case 'code': {
        const rawLines = cleanPdfText(b.text || '').split('\n').flatMap((l) => doc.splitTextToSize(l || ' ', contentW - 24));
        const boxH = rawLines.length * 14 + 20;
        ensureSpace(boxH + 10);
        doc.setFillColor(243, 237, 226);
        doc.rect(margin, y - 13, contentW, boxH, 'F');
        doc.setFont('courier', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(INK[0], INK[1], INK[2]);
        let ty = y + 4;
        for (const l of rawLines) {
          doc.text(l, margin + 12, ty);
          ty += 14;
        }
        y += boxH + 12;
        break;
      }
      case 'table': {
        const rows = (b.rows || []).map((r) => r.map((c) => cleanPdfText(String(c ?? ''))));
        if (!rows.length) break;
        const nCols = Math.max(1, rows[0].length);
        // Estimate column weights from content length
        const weights = Array.from({ length: nCols }, (_, ci) =>
          Math.max(6, ...rows.map((r) => Math.min(28, (r[ci] || '').length)))
        );
        const totalW = weights.reduce((a, b) => a + b, 0);
        const colWs = weights.map((w) => (w / totalW) * contentW);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);

        rows.forEach((row, ri) => {
          const wrapped = row.map((cell, ci) => doc.splitTextToSize(cell, colWs[ci] - 14).slice(0, 5));
          const maxLines = Math.max(1, ...wrapped.map((w: string[]) => w.length));
          const rowH = maxLines * 13 + 12;
          ensureSpace(rowH);
          const top = y - 10;
          if (ri === 0) {
            doc.setFillColor(SAND[0], SAND[1], SAND[2]);
            doc.rect(margin, top, contentW, rowH, 'F');
          } else if (ri % 2 === 0) {
            doc.setFillColor(247, 243, 235);
            doc.rect(margin, top, contentW, rowH, 'F');
          }
          doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
          doc.setLineWidth(0.6);
          doc.rect(margin, top, contentW, rowH);
          let x = margin;
          row.forEach((_c, ci) => {
            if (ci > 0) doc.line(x, top, x, top + rowH);
            doc.setFont('helvetica', ri === 0 ? 'bold' : 'normal');
            doc.setTextColor(INK[0], INK[1], INK[2]);
            doc.text(wrapped[ci], x + 7, top + 14);
            x += colWs[ci];
          });
          y += rowH;
        });
        y += 14;
        break;
      }
      default:
        writeWrapped(b.text || '', 'times', 'normal', 11.5, INK, 0, 10);
    }
  }
}

export function docToPdfBytes(doc: DocModel, presets: Presets): { bytes: Uint8Array; pageCount: number } {
  const allPages = docLogicalPages(doc);
  const selected = selectPageNumbers(allPages.length, presets.pageMode, presets.pageRange);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
  pdf.setProperties({ title: doc.title, author: doc.author || 'Beside', creator: 'Beside Local Engine' });

  selected.forEach((pageNum, idx) => {
    if (idx > 0) pdf.addPage();
    drawBlocksOnPdf(pdf, doc.title, allPages[pageNum - 1] || [], 595.28, 841.89);
  });

  const bytes = new Uint8Array(pdf.output('arraybuffer') as ArrayBuffer);
  return { bytes, pageCount: selected.length };
}

export function sheetsToPdfBytes(model: SheetModel, presets: Presets): { bytes: Uint8Array; pageCount: number } {
  const doc = sheetToDoc(model);
  return docToPdfBytes(doc, presets);
}

export function slidesToPdfBytes(deck: DeckModel, presets: Presets): { bytes: Uint8Array; pageCount: number } {
  const selected = selectPageNumbers(deck.slides.length, presets.pageMode, presets.pageRange);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [960, 540], compress: true });
  pdf.setProperties({ title: deck.title, creator: 'Beside Local Engine' });
  selected.forEach((slideNo, i) => {
    if (i > 0) pdf.addPage([960, 540], 'landscape');
    const s = deck.slides[slideNo - 1] || deck.slides[0];
    const canvas = renderSlideToCanvas(s, slideNo - 1, deck.slides.length, 1600);
    const dataUrl = canvas.toDataURL('image/jpeg', presets.quality / 100);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, 960, 540, undefined, 'FAST');
  });
  return { bytes: new Uint8Array(pdf.output('arraybuffer') as ArrayBuffer), pageCount: selected.length };
}

export async function imagesToPdfBytes(images: HTMLCanvasElement[], title: string, presets: Presets): Promise<{ bytes: Uint8Array; pageCount: number }> {
  let q = presets.quality / 100;
  let bytes = buildPdf(q);

  if (presets.maxSizeKB > 0) {
    const limit = presets.maxSizeKB * 1024;
    let rounds = 0;
    while (bytes.length > limit && rounds < 6) {
      rounds++;
      q = Math.max(0.14, q - 0.12);
      bytes = buildPdf(q);
    }
  }

  function buildPdf(quality: number): Uint8Array {
    const first = images[0];
    const landscape = first && first.width > first.height;
    const pdf = new jsPDF({
      orientation: landscape ? 'landscape' : 'portrait',
      unit: 'pt',
      format: 'a4',
      compress: true,
    });
    pdf.setProperties({ title, creator: 'Beside Local Engine' });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();

    images.forEach((img, idx) => {
      if (idx > 0) pdf.addPage([pw, ph], img.width > img.height ? 'landscape' : 'portrait');
      const cw = pdf.internal.pageSize.getWidth();
      const ch = pdf.internal.pageSize.getHeight();
      pdf.setFillColor(PAPER[0], PAPER[1], PAPER[2]);
      pdf.rect(0, 0, cw, ch, 'F');
      const margin = 36;
      const maxW = cw - margin * 2;
      const maxH = ch - margin * 2 - 22;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (cw - w) / 2;
      const y = (ch - 22 - h) / 2 + 8;
      pdf.addImage(img.toDataURL('image/jpeg', quality), 'JPEG', x, y, w, h, undefined, 'FAST');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      pdf.text(`${idx + 1} / ${images.length}  ·  BESIDE`, cw / 2, ch - 20, { align: 'center' });
    });
    return new Uint8Array(pdf.output('arraybuffer') as ArrayBuffer);
  }

  return { bytes, pageCount: images.length };
}

// ---------------- PDF reading & rendering via pdfjs-dist (local worker via Blob URL) ----------------
type PdfJsModule = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<PdfJsModule> | null = null;

function polyfillWithResolvers() {
  if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
    (Promise as unknown as { withResolvers: <T>() => { promise: Promise<T>; resolve: (v: T | PromiseLike<T>) => void; reject: (r?: unknown) => void } }).withResolvers = function <T>() {
      let resolve!: (v: T | PromiseLike<T>) => void;
      let reject!: (r?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  }
}

async function getPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      polyfillWithResolvers();
      const [lib, workerRawMod] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?raw'),
      ]);
      const workerCode = (workerRawMod.default || workerRawMod) as unknown as string;
      const blob = new Blob([workerCode], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      lib.GlobalWorkerOptions.workerSrc = blobUrl;
      return lib;
    })();
  }
  return pdfjsPromise;
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await getPdfJs();
  const loading = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const doc = await loading.promise;
  const count = doc.numPages;
  await doc.destroy();
  return count;
}

export async function extractPdfTextPages(bytes: Uint8Array, maxPages = 80): Promise<{ pagesText: string[]; pageCount: number }> {
  const pdfjs = await getPdfJs();
  const loading = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const doc = await loading.promise;
  const pagesText: string[] = [];
  const limit = Math.min(doc.numPages, maxPages);
  for (let p = 1; p <= limit; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let cur = '';
    for (const item of content.items) {
      if (!('str' in item)) continue;
      cur += item.str;
      const itemRec = item as unknown as { hasEOL?: boolean };
      if (itemRec.hasEOL) {
        if (cur.trim()) lines.push(cur.trim());
        cur = '';
      } else if (cur && !cur.endsWith(' ')) {
        cur += ' ';
      }
    }
    if (cur.trim()) lines.push(cur.trim());
    pagesText.push(lines.join('\n'));
  }
  const pageCount = doc.numPages;
  await doc.destroy();
  return { pagesText, pageCount };
}

export async function renderPdfPagesToCanvases(
  bytes: Uint8Array,
  pageNumbers: number[],
  dpi: number,
  maxDim: number,
  onProgress?: (frac: number) => void
): Promise<HTMLCanvasElement[]> {
  const pdfjs = await getPdfJs();
  const loading = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
  const doc = await loading.promise;
  const canvases: HTMLCanvasElement[] = [];
  try {
    for (let i = 0; i < pageNumbers.length; i++) {
      const pnum = Math.min(doc.numPages, Math.max(1, pageNumbers[i]));
      const page = await doc.getPage(pnum);
      const base = page.getViewport({ scale: 1 });
      let scale = dpi / 72;
      if (maxDim > 0) scale = Math.min(scale, maxDim / Math.max(base.width, base.height));
      scale = Math.min(scale, 3); // safety cap at 216 DPI to keep memory sane
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport }).promise;
      canvases.push(canvas);
      onProgress?.((i + 1) / pageNumbers.length);
    }
  } finally {
    await doc.destroy();
  }
  return canvases;
}

