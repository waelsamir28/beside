import { zipSync, unzipSync, gzipSync, gunzipSync, strToU8, strFromU8 } from 'fflate';
import type { ConvertResult, Job, OutputFile, Presets, SampleKind } from '../types';
import { formatByExt, familyIdFromExt, type FamilyId } from '../data/formats';
import {
  buildDocx,
  buildOdt,
  buildOdp,
  buildPptx,
  buildEpub,
  buildFb2,
  docToMarkdown,
  docToPlainText,
  docToHtml,
  docToLatex,
  docToRst,
  docToRtf,
  docToEbook,
  ebookToDoc,
  docToSlides,
  slidesToDoc,
  sheetModelToXlsx,
  sheetModelToDelimited,
  sheetModelToHtml,
  sheetModelFromArrayBuffer,
  sheetToDoc,
  extractDocx,
  extractPptx,
  extractEpub,
  extractFb2,
  extractXps,
  extractPostscript,
  htmlToDoc,
  markdownToDoc,
  latexToMarkdown,
  rstToMarkdown,
  rtfToPlainText,
  parseSubs,
  formatSubs,
  subsToDoc,
  docToPostscript,
  docLogicalPages,
  selectPageNumbers,
  sliceDocByPages,
  baseName,
  niceTitle,
  sampleReportDoc,
  sampleInvoiceDoc,
  sampleNotesDoc,
  sampleBudgetModel,
  sampleDeckModel,
  sampleEbookModel,
  sampleSubsModel,
  type DocModel,
  type SheetModel,
  type DeckModel,
  type EbookModel,
  type SubsModel,
} from './textmodels';
import { extractMobi, buildMobi, encodeWav, parseTar, buildTar, escapeXml } from './encoders';
import {
  fileToImageSource,
  drawToCanvas,
  canvasToRaster,
  samplePhotoCanvas,
  brandSvgCanvas,
  BRAND_SVG,
  framesToGifBlobs,
  renderSampleClipGif,
  drawSampleClipFrame,
  drawSampleClipFrame as drawClipFrame,
  loadVideoElement,
  seekVideo,
  recordCanvasVideo,
  sampleMelodyPcm,
  resampleChannels,
  decodeAudioFile,
  encodeMp3Pcm,
  renderSlideToCanvas,
  renderDocPageToCanvas,
  type PcmAudio,
} from './media';
import {
  docToPdfBytes,
  sheetsToPdfBytes,
  slidesToPdfBytes,
  imagesToPdfBytes,
  getPdfPageCount,
  renderPdfPagesToCanvases,
  extractPdfTextPages,
} from './pdf';

export type ProgressFn = (pct: number) => void;

export function fileExtOf(name: string): string {
  const base = baseName(name);
  const clean = name.split(/[\\/]/).pop() || name;
  return clean.slice(base.length + 1).toLowerCase() || 'txt';
}

export function formatOutputBase(sourceName: string, presets: Presets): string {
  const base = baseName(sourceName);
  if (presets.nameTemplate === 'dash') return `${base}${presets.nameSuffix || '-beside'}`;
  if (presets.nameTemplate === 'tag') return `${base} [${presets.nameSuffix || 'Beside'}]`;
  return base;
}

export function buildOutputDir(job: Pick<Job, 'sourceDir'>, presets: Presets): string {
  const dir = (job.sourceDir || '~/Downloads').replace(/\/+$/, '');
  if (presets.outputMode === 'custom') return presets.customFolder || '~/Beside Outbox';
  if (presets.outputMode === 'subfolder') return `${dir}/${presets.subfolderName || 'Converted'}`;
  return dir;
}

export function buildOutputPath(job: Pick<Job, 'sourceDir'>, fileName: string, presets: Presets): string {
  return `${buildOutputDir(job, presets)}/${fileName}`;
}

function makeOutput(name: string, ext: string, bytesOrBlob: Uint8Array | Blob, mime = 'application/octet-stream'): OutputFile {
  const blob = bytesOrBlob instanceof Blob ? bytesOrBlob : new Blob([bytesOrBlob.buffer as ArrayBuffer], { type: mime });
  return { name, ext, size: blob.size, blob };
}

function markOdfAsTemplate(bytes: Uint8Array, templateMime: string): Uint8Array {
  const files = unzipSync(bytes);
  const manifest = files['META-INF/manifest.xml'];
  if (!files.mimetype || !manifest) throw new Error('Could not create an OpenDocument template from this file.');
  const sourceMime = strFromU8(files.mimetype);
  const manifestXml = strFromU8(manifest);
  const entries: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    mimetype: [strToU8(templateMime), { level: 0 }],
    'META-INF/manifest.xml': strToU8(manifestXml.split(sourceMime).join(templateMime)),
  };
  for (const [name, content] of Object.entries(files)) {
    if (name !== 'mimetype' && name !== 'META-INF/manifest.xml') entries[name] = content;
  }
  return zipSync(entries, { level: 6 });
}

// ---------------- Sample helpers ----------------
function sampleKindOf(job: Job): SampleKind {
  return job.sampleKind || 'report';
}

function seedFromName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function sampleDocForKind(kind: SampleKind): DocModel {
  if (kind === 'invoice') return sampleInvoiceDoc();
  if (kind === 'notes' || kind === 'latex') return sampleNotesDoc(kind);
  if (kind === 'ebook') return ebookToDoc(sampleEbookModel());
  if (kind === 'budget') return sheetToDoc(sampleBudgetModel());
  if (kind === 'deck') return slidesToDoc(sampleDeckModel());
  if (kind === 'subs') return subsToDoc(sampleSubsModel(), 'Printshop Interview');
  return sampleReportDoc();
}

// ---------------- Image acquisition ----------------
async function getJobImageCanvas(job: Job, maxDim: number): Promise<HTMLCanvasElement> {
  const capDim = maxDim > 0 ? maxDim : 2800;
  if (job.file) {
    try {
      const src = await fileToImageSource(job.file, job.sourceName);
      const c = drawToCanvas(src, capDim);
      if (src instanceof ImageBitmap) src.close();
      return c;
    } catch {
      throw new Error(
        `This browser can't decode .${job.sourceExt.toUpperCase()} natively. On macOS, Windows or Linux the desktop build uses its native codec pack. Try our built-in sample for this format meanwhile.`
      );
    }
  }
  const kind = sampleKindOf(job);
  if (job.sourceExt === 'svg' || kind === 'vector') {
    if (job.sourceExt === 'gif') {
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 450;
      drawSampleClipFrame(c.getContext('2d')!, 800, 450, 1.2);
      return c;
    }
    return brandSvgCanvas(Math.min(capDim, 1400));
  }
  if (job.sourceExt === 'gif' || kind === 'clip') {
    const w = Math.min(capDim, 800);
    const h = Math.round((w * 9) / 16);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    drawSampleClipFrame(c.getContext('2d')!, w, h, 0.85);
    return c;
  }
  const photoKind = kind === 'swatches' || job.sourceExt === 'png' ? 'swatches' : 'still-life';
  return samplePhotoCanvas(photoKind, seedFromName(job.sourceName), Math.min(capDim, 2000));
}

// PDF sources (pdf, xps, djvu sample, ps) -> page images
async function getPdfLikePageCanvases(job: Job, presets: Presets, onProgress: ProgressFn): Promise<HTMLCanvasElement[]> {
  if (job.file && job.sourceExt === 'pdf') {
    const bytes = new Uint8Array(await job.file.arrayBuffer());
    const count = await getPdfPageCount(bytes);
    const selected = selectPageNumbers(count, presets.pageMode, presets.pageRange);
    const result: HTMLCanvasElement[] = [];
    const maxDim = presets.maxDim || (presets.dpi >= 300 ? 2600 : presets.dpi <= 72 ? 1100 : 1800);
    for (let i = 0; i < selected.length; i++) {
      const rendered = await renderPdfPagesToCanvases(bytes, [selected[i]], presets.dpi, maxDim);
      result.push(...rendered);
      onProgress(5 + Math.round(((i + 1) / selected.length) * 55));
    }
    return result;
  }
  // Sample PDF / DjVu / XPS / PS -> render our sample document pages crisply
  const doc = sampleDocForKind(sampleKindOf(job) === 'notes' ? 'report' : sampleKindOf(job));
  const pages = docLogicalPages(doc);
  const selected = selectPageNumbers(pages.length, presets.pageMode, presets.pageRange);
  const maxDim = presets.maxDim || (presets.dpi >= 300 ? 1700 : presets.dpi <= 72 ? 800 : 1240);
  const canvases = selected.map((p) => {
    const c = renderDocPageToCanvas(doc, p - 1, 1240);
    return maxDim && maxDim !== 1240 ? drawToCanvas(c, maxDim) : c;
  });
  onProgress(45);
  return canvases;
}

// ---------------- Document acquisition ----------------
function plainParagraphsDoc(text: string, title: string): DocModel {
  const clean = text.replace(/\r\n?/g, '\n').trim();
  const chunks = clean.split(/\n\s*\n/).map((s) => s.replace(/\n/g, ' ').trim()).filter(Boolean);
  const linesOnly = !clean.includes('\n\n') ? clean.split('\n').map((s) => s.trim()).filter(Boolean) : null;
  const src = linesOnly || chunks;
  return { title, blocks: (src.length ? src : ['']).map((t, i) => ({ type: i === 0 && t.length < 80 ? ('h1' as const) : ('p' as const), text: t })) };
}

async function getOdtDoc(u8: Uint8Array, title: string): Promise<DocModel> {
  const files = unzipSync(u8);
  if (files['content.xml']) {
    const xml = strFromU8(files['content.xml']);
    const parsed = htmlToDoc(xml.replace(/<text:h[^>]*>/g, '<h2>').replace(/<\/text:h>/g, '</h2>').replace(/<text:p[^>]*>/g, '<p>').replace(/<\/text:p>/g, '</p>'), title);
    if (parsed.blocks.length && parsed.blocks[0].text) return parsed;
  }
  throw new Error('Could not read text from this OpenDocument file.');
}

async function getOdpDeck(u8: Uint8Array): Promise<DeckModel> {
  const files = unzipSync(u8);
  const content = files['content.xml'] ? strFromU8(files['content.xml']) : '';
  if (content) {
    const doc = new DOMParser().parseFromString(content, 'application/xml');
    const all = Array.from(doc.getElementsByTagName('*'));
    const pages = all.filter((e) => e.localName === 'page');
    const slides = pages.map((pg, idx) => {
      const texts = Array.from(pg.getElementsByTagName('*'))
        .filter((e) => e.localName === 'p')
        .map((e) => (e.textContent || '').trim())
        .filter(Boolean);
      return { title: texts[0] || `Slide ${idx + 1}`, bullets: texts.slice(1) };
    });
    if (slides.length) return { title: slides[0].title, slides };
  }
  return sampleDeckModel();
}

async function getDocModel(job: Job): Promise<DocModel> {
  const title = niceTitle(job.sourceName);
  const ext = job.sourceExt;
  const kind = sampleKindOf(job);

  if (job.file) {
    const u8 = new Uint8Array(await job.file.arrayBuffer());
    switch (ext) {
      case 'docx': {
        const doc = extractDocx(u8);
        if (doc) return doc;
        return sampleDocForKind('report');
      }
      case 'odt':
      case 'ott':
        return getOdtDoc(u8, title);
      case 'rtf':
        return plainParagraphsDoc(rtfToPlainText(strFromU8(u8)), title);
      case 'md':
      case 'markdown':
        return markdownToDoc(strFromU8(u8), title);
      case 'rst':
        return markdownToDoc(rstToMarkdown(strFromU8(u8)), title);
      case 'tex': {
        const raw = strFromU8(u8);
        return { title, blocks: markdownToDoc(latexToMarkdown(raw), title).blocks };
      }
      case 'html':
        return htmlToDoc(strFromU8(u8), title);
      case 'txt':
      case 'json':
      case 'csv':
      case 'tsv':
        return plainParagraphsDoc(strFromU8(u8), title);
      case 'pdf': {
        const { pagesText, pageCount } = await extractPdfTextPages(u8);
        const blocks = pagesText.map((pt, i) => ({
          type: 'p' as const,
          text: pt.replace(/\n+/g, ' ').trim() || `(Page ${i + 1} — image or vector artwork)`,
          pageBreakBefore: i > 0,
        }));
        void pageCount;
        return { title, blocks: blocks.length ? blocks : [{ type: 'p', text: '' }] };
      }
      case 'xps': {
        const xdoc = extractXps(u8);
        if (xdoc) return xdoc;
        throw new Error('No text layers found in this XPS package.');
      }
      case 'ps':
      case 'eps':
        return extractPostscript(strFromU8(u8));
      default:
        // Try reading as plain text if decodable & printable
        return tryDecodeTextDoc(u8, title, ext);
    }
  }

  // Sample documents across special formats (djvu, pages, doc, pdf, xps, ps...)
  return sampleDocForKind(kind === 'vector' ? 'notes' : kind);
}

function tryDecodeTextDoc(u8: Uint8Array, title: string, ext: string): DocModel {
  const t = strFromU8(u8.subarray(0, Math.min(u8.length, 2_000_000)));
  if (t.startsWith('{\\rtf')) return plainParagraphsDoc(rtfToPlainText(t), title);
  if (/^<(!doctype|html)/i.test(t.trim())) return htmlToDoc(t, title);
  if (ext === 'pages') throw new Error('Apple Pages archives use Apple’s compressed iWork format — try our built-in Field-Guide-v2.pages sample in this browser preview.');
  if (ext === 'djvu') throw new Error('Scanned DjVu decoding uses the bundled DjVuLibre codec in Beside for desktop — try sample herbarium-scan-14.djvu here!');
  if (ext === 'doc') throw new Error('Legacy binary .doc files convert natively in the desktop app — try sample manuscript-draft-7.doc in this browser preview!');
  if (u8.subarray(0, Math.min(u8.length, 8192)).includes(0)) {
    throw new Error(`Binary .${ext.toUpperCase()} files convert natively with Beside's desktop codecs — try our built-in sample for ${ext.toUpperCase()} right here.`);
  }
  const printableRatio = t.length ? (t.match(/[\x20-\x7E\n\r\t]/g)?.length || 0) / Math.max(1, Math.min(t.length, 4000)) : 0;
  if (printableRatio > 0.85 && t.length) return plainParagraphsDoc(t, title);
  throw new Error(`Beside's desktop engine handles .${ext.toUpperCase()} locally — in this browser preview try our built-in ${ext.toUpperCase()} sample or a PDF/DOCX/TXT file.`);
}

async function getSheetModel(job: Job): Promise<SheetModel> {
  const title = niceTitle(job.sourceName);
  if (job.file) {
    try {
      const u8 = new Uint8Array(await job.file.arrayBuffer());
      return sheetModelFromArrayBuffer(u8, title);
    } catch {
      throw new Error('Could not parse spreadsheet data from this workbook.');
    }
  }
  return sampleBudgetModel();
}

async function getDeckModel(job: Job): Promise<DeckModel> {
  if (job.file) {
    const u8 = new Uint8Array(await job.file.arrayBuffer());
    if (job.sourceExt === 'pptx') {
      const d = extractPptx(u8);
      if (d) return d;
      throw new Error('No slides found in this PPTX package.');
    }
    if (job.sourceExt === 'odp' || job.sourceExt === 'otp') return getOdpDeck(u8);
    throw new Error(`Desktop converts binary .${job.sourceExt.toUpperCase()} decks natively — try sample Pitch-Local-First.pptx or Keynote-Launch.key here.`);
  }
  return sampleDeckModel();
}

async function getEbookModel(job: Job): Promise<EbookModel> {
  const title = niceTitle(job.sourceName);
  if (job.file) {
    const u8 = new Uint8Array(await job.file.arrayBuffer());
    if (job.sourceExt === 'epub') {
      const eb = extractEpub(u8);
      if (eb) return eb;
      throw new Error('Could not read this EPUB (it may be DRM-protected — Beside never removes DRM).');
    }
    if (job.sourceExt === 'fb2') return extractFb2(strFromU8(u8));
    if (job.sourceExt === 'mobi' || job.sourceExt === 'azw3') {
      const m = extractMobi(u8);
      if (m) {
        const d = htmlToDoc(m.html, m.title || title);
        return docToEbook(d);
      }
      throw new Error('This MOBI/AZW3 uses an encoding reserved for the desktop Calibre-style engine.');
    }
    return docToEbook(plainParagraphsDoc(strFromU8(u8), title));
  }
  return sampleEbookModel();
}

async function getSubsModel(job: Job): Promise<SubsModel> {
  if (job.file) {
    const txt = strFromU8(new Uint8Array(await job.file.arrayBuffer()));
    const cues = parseSubs(txt, job.sourceExt);
    if (cues.length) return { cues };
    return { cues: txt.split('\n').filter(Boolean).slice(0, 60).map((line, i) => ({ index: i + 1, startMs: i * 3200, endMs: i * 3200 + 2800, text: line })) };
  }
  return sampleSubsModel();
}

async function getAudioPcm(job: Job, sampleRate: number): Promise<PcmAudio> {
  if (job.file) {
    return decodeAudioFile(job.file, sampleRate);
  }
  const base = sampleMelodyPcm();
  const channels = resampleChannels(base.channels, base.sampleRate, sampleRate);
  return { channels, sampleRate };
}

// Archive entries (sample or real zip/tar/gz)
async function getArchiveEntries(job: Job, onProgress: ProgressFn): Promise<{ name: string; data: Uint8Array }[]> {
  onProgress(15);
  if (job.file) {
    const u8 = new Uint8Array(await job.file.arrayBuffer());
    const ext = job.sourceExt;
    if (ext === 'zip') {
      const unz = unzipSync(u8);
      const list = Object.keys(unz)
        .filter((k) => !k.endsWith('/') && !k.startsWith('__MACOSX') && !k.includes('/.DS_Store'))
        .slice(0, 400)
        .map((k) => ({ name: k, data: unz[k] }));
      if (!list.length) throw new Error('This ZIP archive is empty.');
      onProgress(45);
      return list;
    }
    if (ext === 'tar') {
      onProgress(40);
      return parseTar(u8);
    }
    if (ext === 'gz') {
      const inflated = gunzipSync(u8);
      // Detect tar magic at offset 257 ('ustar')
      const isTar = inflated.length > 265 && String.fromCharCode(inflated[257], inflated[258], inflated[259], inflated[260], inflated[261]) === 'ustar';
      onProgress(40);
      return isTar ? parseTar(inflated) : [{ name: baseName(job.sourceName) + '.bin', data: inflated }];
    }
    throw new Error(`${ext.toUpperCase()} extraction runs on the bundled 7-Zip / unrar engine in Beside for desktop. Try sample deliverables-pack.zip or sample cold-storage.7z!`);
  }
  // Sample archive contents — genuine files packed together!
  onProgress(35);
  const notesBytes = strToU8(docToPlainText(sampleNotesDoc('notes')));
  const mdBytes = strToU8('# Field delivery brief\n\nAll three files were packed locally on the studio bench.\n');
  const sw = await samplePhotoCanvas('swatches', 1, 900);
  const st = await samplePhotoCanvas('still-life', 2, 900);
  const swBlob = await canvasToRaster(sw, 'jpg', { ...defaultCanvasPresets(), quality: 88 });
  const stBlob = await canvasToRaster(st, 'jpg', { ...defaultCanvasPresets(), quality: 88 });
  onProgress(50);
  return [
    { name: 'notes/field-notes.txt', data: notesBytes },
    { name: 'brief.md', data: mdBytes },
    { name: 'plates/swatches.jpg', data: new Uint8Array(await swBlob.blob.arrayBuffer()) },
    { name: 'plates/still-life.jpg', data: new Uint8Array(await stBlob.blob.arrayBuffer()) },
  ];
}

function defaultCanvasPresets(): Presets {
  return {
    qualityPreset: 'balanced',
    quality: 85,
    maxDim: 0,
    maxSizeKB: 0,
    pageMode: 'all',
    pageRange: '1-3',
    dpi: 150,
    sheetMode: 'all',
    audioBitrate: 192,
    sampleRate: 44100,
    subShiftMs: 0,
    archiveLevel: 6,
    outputMode: 'beside',
    subfolderName: 'Converted',
    customFolder: '~/Beside Outbox',
    nameTemplate: 'clean',
    nameSuffix: '-beside',
    collision: 'rename',
    stripMetadata: true,
  };
}

// ---------------- Video helpers ----------------
async function videoFrames(job: Job, count: number, maxDim: number, onProgress: ProgressFn): Promise<HTMLCanvasElement[]> {
  if (!job.file) {
    // Sample clip canvas frames
    const w = maxDim > 0 ? Math.min(maxDim, 960) : 640;
    const h = Math.round((w * 9) / 16);
    const frames: HTMLCanvasElement[] = [];
    for (let i = 0; i < count; i++) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      drawClipFrame(c.getContext('2d')!, w, h, (i / count) * 3.2);
      frames.push(c);
      onProgress(10 + Math.round(((i + 1) / count) * 70));
    }
    return frames;
  }

  const { video, url } = await loadVideoElement(job.file);
  try {
    const dur = isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
    const frames: HTMLCanvasElement[] = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? Math.min(dur * 0.25, 1) : (i / (count - 1)) * Math.max(0.05, dur - 0.05);
      await seekVideo(video, t);
      const c = drawToCanvas(video, maxDim || 720, '#f3ede2');
      frames.push(c);
      onProgress(10 + Math.round(((i + 1) / count) * 70));
    }
    return frames;
  } finally {
    video.pause();
    URL.revokeObjectURL(url);
    video.removeAttribute('src');
  }
}

// ---------------- Image conversion for image family ----------------
async function convertImageFamily(job: Job, targetExt: string, presets: Presets, onProgress: ProgressFn): Promise<ConvertResult> {
  const isGifAnim = targetExt === 'gif' && (job.sourceExt === 'gif' || sampleKindOf(job) === 'clip') && !job.file;
  const multiPageSrc = false;
  void multiPageSrc;

  // Photo to ZIP special convenience target
  if (targetExt === 'zip') {
    const zipBytes = await packOriginalToZip(job);
    return { outputs: [makeOutput(`${formatOutputBase(job.sourceName, presets)}.zip`, 'zip', zipBytes, 'application/zip')] };
  }

  if (isGifAnim) {
    const w = presets.maxDim ? Math.min(presets.maxDim, 640) : 480;
    const bytes = renderSampleClipGif(w, presets.quality >= 90 ? 16 : 12, 3.2);
    onProgress(85);
    return { outputs: [makeOutput(`${formatOutputBase(job.sourceName, presets)}.gif`, 'gif', bytes, 'image/gif')] };
  }

  if (job.sourceExt === 'svg' && targetExt === 'svg' && !job.file) {
    const svgBytes = strToU8(BRAND_SVG);
    return { outputs: [makeOutput(`${formatOutputBase(job.sourceName, presets)}.svg`, 'svg', svgBytes, 'image/svg+xml')] };
  }

  const canvas = await getJobImageCanvas(job, presets.maxDim);
  onProgress(45);
  const out = await canvasToRaster(canvas, targetExt, presets);
  onProgress(90);
  const name = `${formatOutputBase(job.sourceName, presets)}.${out.ext}`;
  return {
    outputs: [makeOutput(name, out.ext, out.blob)],
    codecNote: out.note,
  };
}

async function packOriginalToZip(job: Job): Promise<Uint8Array> {
  let data: Uint8Array;
  let entryName: string;
  if (job.file) {
    data = new Uint8Array(await job.file.arrayBuffer());
    entryName = job.sourceName;
  } else if (job.sourceExt === 'svg') {
    data = strToU8(BRAND_SVG);
    entryName = job.sourceName;
  } else {
    const c = await getJobImageCanvas(job, 1600);
    const r = await canvasToRaster(c, 'png', defaultCanvasPresets());
    data = new Uint8Array(await r.blob.arrayBuffer());
    entryName = `${baseName(job.sourceName)}.png`;
  }
  return zipSync({ [entryName]: [data, { level: 0 }] });
}

// ---------------- Main conversion entry ----------------
export async function runConversion(job: Job, presets: Presets, onProgress: ProgressFn = () => {}): Promise<ConvertResult> {
  const targetExt = job.targetExt;
  const targetDef = formatByExt(targetExt);
  onProgress(4);

  // 1. Sibling output wrappers for desktop-only binary encoders in browser preview
  if (targetDef && targetDef.writeLocal === 'sibling' && targetDef.siblingExt) {
    const subJob: Job = { ...job, targetExt: targetDef.siblingExt };
    const res = await runConversion(subJob, presets, onProgress);
    const siblingLabel = targetDef.siblingExt.toUpperCase();
    const note = targetDef.note || `Saved as .${targetDef.siblingExt} locally — desktop writes native .${targetDef.ext}.`;
    const fullNote = note.includes(`.${targetDef.siblingExt}`) || note.includes(siblingLabel) ? note : `${note}`;
    return { ...res, codecNote: [fullNote, res.codecNote].filter(Boolean).join(' ') };
  }

  const fam: FamilyId = job.family;
  // Friendly family guards so media binaries never get turned into garbled text pages
  if (fam === 'audio' && !['mp3', 'wav', 'zip'].includes(targetExt)) {
    throw new Error(`Audio converts locally to MP3 or WAV (and ZIP). "${targetExt.toUpperCase()}" is better chosen on an image or document file.`);
  }
  if (fam === 'video' && ['docx', 'odt', 'doc', 'rtf', 'txt', 'md', 'html', 'tex', 'rst', 'xlsx', 'xls', 'ods', 'csv', 'tsv', 'srt', 'vtt', 'ass', 'ssa', 'sub', 'epub', 'mobi', 'fb2'].includes(targetExt)) {
    throw new Error(`Video converts locally to GIF, WebM/MP4, frame images (JPG/PNG/WebP), MP3/WAV audio tracks, or PDF contact sheets — try MP3 or GIF for this clip.`);
  }
  const outBase = formatOutputBase(job.sourceName, presets);
  const mimeText = 'text/plain;charset=utf-8';

  // Cross-family universal ZIP target (except images which handle photo zip above)
  if (targetExt === 'zip' && fam !== 'archives') {
    const entries: Record<string, Uint8Array> = {};
    if (job.file) {
      entries[job.sourceName] = new Uint8Array(await job.file.arrayBuffer());
    } else if (fam === 'docs' || fam === 'ebooks') {
      const doc = await getAnyDocModel(job);
      entries[`${baseName(job.sourceName)}.md`] = strToU8(docToMarkdown(doc));
    } else {
      const c = await getJobImageCanvas(job, 1400);
      const r = await canvasToRaster(c, 'png', presets);
      entries[`${baseName(job.sourceName)}.png`] = new Uint8Array(await r.blob.arrayBuffer());
    }
    onProgress(70);
    const zipped = zipSync(entries, { level: presets.archiveLevel as 0|1|2|3|4|5|6|7|8|9 });
    return { outputs: [makeOutput(`${outBase}.zip`, 'zip', zipped, 'application/zip')] };
  }

  // ---- Archives family targets ----
  if (fam === 'archives' && (targetExt === 'zip' || targetExt === 'tar' || targetExt === 'gz' || targetExt === 'txt' || targetExt === 'cbz')) {
    const entries = await getArchiveEntries(job, onProgress);
    onProgress(65);
    if (targetExt === 'zip') {
      const obj: Record<string, Uint8Array> = {};
      for (const e of entries) obj[e.name] = e.data;
      const z = zipSync(obj, { level: presets.archiveLevel as 0|1|2|3|4|5|6|7|8|9 });
      onProgress(95);
      return { outputs: [makeOutput(`${outBase}.zip`, 'zip', z, 'application/zip')], codecNote: presets.archiveLevel === 0 ? 'Stored without compression (level 0) for maximum speed.' : undefined };
    }
    if (targetExt === 'tar') {
      const t = buildTar(entries);
      onProgress(95);
      return { outputs: [makeOutput(`${outBase}.tar`, 'tar', t, 'application/x-tar')] };
    }
    if (targetExt === 'gz') {
      const gz = gzipSync(buildTar(entries), { level: presets.archiveLevel as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 });
      onProgress(95);
      return { outputs: [makeOutput(`${outBase}.tar.gz`, 'tar.gz', gz, 'application/gzip')], codecNote: 'Packed as gzip-compressed tar (.tar.gz).' };
    }
    if (targetExt === 'txt') {
      const listing = entries.map((e) => `${e.name}  (${formatBytesShort(e.data.length)})`).join('\n') + '\n';
      return { outputs: [makeOutput(`${outBase}.txt`, 'txt', strToU8(listing), mimeText)] };
    }
    if (targetExt === 'cbz') {
      const imgEntries = entries.filter((e) => /\.(png|jpe?g|webp|bmp|gif)$/i.test(e.name)).slice(0, 40);
      if (!imgEntries.length) throw new Error('No images found inside this archive to form a comic CBZ.');
      const cbz: Record<string, Uint8Array> = {};
      for (let i = 0; i < imgEntries.length; i++) {
        const blob = new Blob([imgEntries[i].data.buffer as ArrayBuffer]);
        const src = await fileToImageSource(blob, imgEntries[i].name);
        const c = drawToCanvas(src, 1800, '#fbf7ef');
        const r = await canvasToRaster(c, 'jpg', presets, 90);
        cbz[`${String(i + 1).padStart(3, '0')}.jpg`] = new Uint8Array(await r.blob.arrayBuffer());
      }
      const z = zipSync(cbz, { level: 0 });
      return { outputs: [makeOutput(`${outBase}.cbz`, 'cbz', z, 'application/vnd.comicbook+zip')] };
    }
  }

  // ---- Image target ----
  const imgTargets = new Set(['jpg', 'png', 'webp', 'avif', 'gif', 'tiff', 'bmp', 'svg', 'ico']);
  if (imgTargets.has(targetExt)) {
    // Images -> image target
    if (fam === 'images') return convertImageFamily(job, targetExt, presets, onProgress);

    // PDF-like -> images (real PDF rendered at DPI preset!)
    if (fam === 'pdf') {
      const canvases = await getPdfLikePageCanvases(job, presets, onProgress);
      return rasterizeMultiple(canvases, targetExt, presets, outBase, onProgress);
    }
    // Slides -> images
    if (fam === 'slides') {
      const deck = await getDeckModel(job);
      const selected = selectPageNumbers(deck.slides.length, presets.pageMode, presets.pageRange);
      const out: OutputFile[] = [];
      for (let i = 0; i < selected.length; i++) {
        const sn = selected[i];
        const canvas = renderSlideToCanvas(deck.slides[sn - 1], sn - 1, deck.slides.length, 1600);
        const r = await canvasToRaster(canvas, targetExt, presets);
        const nm = selected.length > 1 ? `${outBase}-slide-${sn}.${r.ext}` : `${outBase}.${r.ext}`;
        out.push(makeOutput(nm, r.ext, r.blob));
        onProgress(20 + Math.round(((i + 1) / selected.length) * 75));
      }
      return { outputs: out, pageCount: out.length };
    }
    // Video -> frame images
    if (fam === 'video') {
      const count = presets.pageMode === 'first' ? 1 : presets.pageMode === 'range' ? Math.min(6, selectPageNumbers(6, 'range', presets.pageRange).length) : 4;
      const frames = await videoFrames(job, count, presets.maxDim || 1280, onProgress);
      const out: OutputFile[] = [];
      for (let i = 0; i < frames.length; i++) {
        const r = await canvasToRaster(frames[i], targetExt, presets);
        const nm = out.length > 0 || frames.length > 1 ? `${outBase}-frame-${i + 1}.${r.ext}` : `${outBase}.${r.ext}`;
        out.push(makeOutput(nm, r.ext, r.blob));
      }
      return { outputs: out, codecNote: job.file ? undefined : 'Frames rendered from Beside’s built-in animated sample reel.' };
    }
    // Docs/ebooks/subtitles/sheets -> rendered pages on paper canvas
    const doc = await getAnyDocModel(job);
    const pages = docLogicalPages(doc);
    const selected = selectPageNumbers(pages.length, presets.pageMode, presets.pageRange);
    const canvases = selected.map((p) => renderDocPageToCanvas(doc, p - 1, presets.maxDim && presets.maxDim < 1240 ? presets.maxDim : 1240));
    return rasterizeMultiple(canvases, targetExt, presets, outBase, onProgress);
  }

  // ---- PDF target ----
  if (targetExt === 'pdf') {
    if (fam === 'images') {
      const c = await getJobImageCanvas(job, presets.maxDim || 2400);
      onProgress(45);
      const r = await imagesToPdfBytes([c], baseName(job.sourceName), presets);
      return { outputs: [makeOutput(`${outBase}.pdf`, 'pdf', r.bytes, 'application/pdf')], pageCount: r.pageCount };
    }
    if (fam === 'pdf' && job.file && job.sourceExt === 'pdf') {
      // PDF -> PDF optimize/recompress via local PDFium-style raster pipeline (pdfjs)
      const canvases = await getPdfLikePageCanvases(job, presets, onProgress);
      const r = await imagesToPdfBytes(canvases, baseName(job.sourceName), presets);
      onProgress(96);
      return { outputs: [makeOutput(`${outBase}.pdf`, 'pdf', r.bytes, 'application/pdf')], pageCount: r.pageCount, codecNote: 'Re-distilled pages at selected DPI & quality (pages preset applied).' };
    }
    if (fam === 'sheets') {
      const model = await getSheetModel(job);
      if (presets.sheetMode === 'first') model.sheets = model.sheets.slice(0, 1);
      const r = sheetsToPdfBytes(model, presets);
      onProgress(95);
      return { outputs: [makeOutput(`${outBase}.pdf`, 'pdf', r.bytes, 'application/pdf')], pageCount: r.pageCount };
    }
    if (fam === 'slides') {
      const deck = await getDeckModel(job);
      const r = slidesToPdfBytes(deck, presets);
      onProgress(95);
      return { outputs: [makeOutput(`${outBase}.pdf`, 'pdf', r.bytes, 'application/pdf')], pageCount: r.pageCount };
    }
    if (fam === 'video') {
      // First frame(s) contact PDF from video
      const count = presets.pageMode === 'first' ? 1 : 3;
      const frames = await videoFrames(job, count, presets.maxDim || 1600, onProgress);
      const r = await imagesToPdfBytes(frames, job.sourceName, presets);
      return { outputs: [makeOutput(`${outBase}.pdf`, 'pdf', r.bytes, 'application/pdf')], pageCount: r.pageCount };
    }
    const doc = await getAnyDocModel(job);
    onProgress(45);
    const r = docToPdfBytes(doc, presets);
    onProgress(96);
    return { outputs: [makeOutput(`${outBase}.pdf`, 'pdf', r.bytes, 'application/pdf')], pageCount: r.pageCount };
  }

  // ---- Document formats ----
  const docTargets = new Set(['docx', 'odt', 'ott', 'doc', 'rtf', 'txt', 'md', 'html', 'tex', 'rst', 'ps', 'eps']);
  if (docTargets.has(targetExt)) {
    if (targetExt === 'html' && fam === 'sheets') {
      const m = await getSheetModel(job);
      const sub = presets.sheetMode === 'first' ? { ...m, sheets: m.sheets.slice(0, 1) } : m;
      return { outputs: [makeOutput(`${outBase}.html`, 'html', strToU8(sheetModelToHtml(sub)), 'text/html;charset=utf-8')] };
    }
    if (fam === 'docs' && targetExt === job.sourceExt && job.file && targetExt !== 'doc') {
      // Re-save clean normalized format via model anyway (strip metadata etc.)
    }
    const doc = await getAnyDocModel(job);
    onProgress(45);
    const sliced = sliceDocByPages(doc, presets.pageMode, presets.pageRange).doc;
    onProgress(75);
    switch (targetExt) {
      case 'docx':
        return { outputs: [makeOutput(`${outBase}.docx`, 'docx', buildDocx(sliced), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')] };
      case 'odt':
        return { outputs: [makeOutput(`${outBase}.odt`, 'odt', buildOdt(sliced), 'application/vnd.oasis.opendocument.text')] };
      case 'ott': {
        const mime = 'application/vnd.oasis.opendocument.text-template';
        const bytes = buildOdt(sliced, mime);
        return { outputs: [makeOutput(`${outBase}.ott`, 'ott', bytes, mime)] };
      }
      case 'doc':
        return { outputs: [makeOutput(`${outBase}.doc`, 'doc', strToU8(docToRtf(sliced)), 'application/msword')], codecNote: 'Saved as Word-compatible .doc (RTF engine) — opens natively in Word, Pages & TextEdit.' };
      case 'rtf':
        return { outputs: [makeOutput(`${outBase}.rtf`, 'rtf', strToU8(docToRtf(sliced)), 'application/rtf')] };
      case 'md':
        return { outputs: [makeOutput(`${outBase}.md`, 'md', strToU8(docToMarkdown(sliced)), mimeText)] };
      case 'html':
        return { outputs: [makeOutput(`${outBase}.html`, 'html', strToU8(docToHtml(sliced)), 'text/html;charset=utf-8')] };
      case 'tex':
        return { outputs: [makeOutput(`${outBase}.tex`, 'tex', strToU8(docToLatex(sliced)), mimeText)] };
      case 'rst':
        return { outputs: [makeOutput(`${outBase}.rst`, 'rst', strToU8(docToRst(sliced)), mimeText)] };
      case 'ps':
      case 'eps':
        return { outputs: [makeOutput(`${outBase}.${targetExt}`, targetExt, strToU8(docToPostscript(sliced, targetExt === 'eps')), 'application/postscript')] };
      default:
        return { outputs: [makeOutput(`${outBase}.txt`, 'txt', strToU8(docToPlainText(sliced)), mimeText)] };
    }
  }

  // ---- Spreadsheet targets ----
  if (targetExt === 'xlsx' || targetExt === 'xls' || targetExt === 'ods' || targetExt === 'ots' || targetExt === 'csv' || targetExt === 'tsv') {
    let model: SheetModel;
    if (fam === 'sheets') model = await getSheetModel(job);
    else {
      const doc = await getAnyDocModel(job);
      model = docToSheetModel(doc);
    }
    onProgress(45);
    if (targetExt === 'xlsx') {
      const bytes = sheetModelToXlsx(model, 'xlsx');
      return { outputs: [makeOutput(`${outBase}.xlsx`, 'xlsx', bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')] };
    }
    if (targetExt === 'xls') {
      const bytes = sheetModelToXlsx(model, 'biff8');
      return { outputs: [makeOutput(`${outBase}.xls`, 'xls', bytes, 'application/vnd.ms-excel')] };
    }
    if (targetExt === 'ods' || targetExt === 'ots') {
      const bytes = sheetModelToXlsx(model, 'ods');
      if (targetExt === 'ods') {
        return { outputs: [makeOutput(`${outBase}.ods`, 'ods', bytes, 'application/vnd.oasis.opendocument.spreadsheet')] };
      }
      const mime = 'application/vnd.oasis.opendocument.spreadsheet-template';
      return { outputs: [makeOutput(`${outBase}.ots`, 'ots', markOdfAsTemplate(bytes, mime), mime)] };
    }
    const delim: '\t' | ',' = targetExt === 'tsv' ? '\t' : ',';
    const mime = targetExt === 'tsv' ? 'text/tab-separated-values;charset=utf-8' : 'text/csv;charset=utf-8';
    const sheets = presets.sheetMode === 'first' ? model.sheets.slice(0, 1) : model.sheets;
    if (sheets.length === 1) {
      const csv = sheetModelToDelimited({ ...model, sheets }, delim);
      return { outputs: [makeOutput(`${outBase}.${targetExt}`, targetExt, strToU8(csv), mime)] };
    }
    const outs = sheets.map((s) =>
      makeOutput(`${outBase}-${s.name.replace(/[^a-z0-9_-]+/gi, '-')}.${targetExt}`, targetExt, strToU8(sheetModelToDelimited({ title: model.title, sheets: [s] }, delim)), mime)
    );
    return { outputs: outs, pageCount: outs.length, codecNote: `Exported ${outs.length} sheets as separate ${targetExt.toUpperCase()} files (or choose "First sheet only" in preset).` };
  }

  // ---- Slides targets ----
  if (targetExt === 'pptx' || targetExt === 'odp' || targetExt === 'otp') {
    const deck = fam === 'slides' ? await getDeckModel(job) : docToSlides(await getAnyDocModel(job));
    onProgress(40);
    if (targetExt === 'pptx') {
      const bytes = await buildPptx(deck);
      onProgress(95);
      return { outputs: [makeOutput(`${outBase}.pptx`, 'pptx', bytes, 'application/vnd.openxmlformats-officedocument.presentationml.presentation')], pageCount: deck.slides.length };
    }
    if (targetExt === 'odp') {
      const bytes = buildOdp(deck);
      return { outputs: [makeOutput(`${outBase}.odp`, 'odp', bytes, 'application/vnd.oasis.opendocument.presentation')], pageCount: deck.slides.length };
    }
    const mime = 'application/vnd.oasis.opendocument.presentation-template';
    const bytes = buildOdp(deck, mime);
    return { outputs: [makeOutput(`${outBase}.otp`, 'otp', bytes, mime)], pageCount: deck.slides.length };
  }

  // ---- Ebook targets ----
  if (targetExt === 'epub' || targetExt === 'mobi' || targetExt === 'fb2' || targetExt === 'cbz') {
    if (targetExt === 'cbz') {
      let canvases: HTMLCanvasElement[];
      if (fam === 'images') {
        canvases = [await getJobImageCanvas(job, 1600)];
      } else if (fam === 'pdf') {
        canvases = await getPdfLikePageCanvases(job, presets, onProgress);
      } else {
        const doc = await getAnyDocModel(job);
        const pages = docLogicalPages(doc);
        const selected = selectPageNumbers(pages.length, presets.pageMode, presets.pageRange);
        canvases = selected.map((p) => renderDocPageToCanvas(doc, p - 1, 1200));
      }
      const entries: Record<string, Uint8Array> = {};
      canvases.slice(0, 60).forEach(() => {});
      for (let i = 0; i < Math.min(canvases.length, 60); i++) {
        const r = await canvasToRaster(canvases[i], 'jpg', presets, Math.max(presets.quality, 85));
        entries[`${String(i + 1).padStart(3, '0')}.jpg`] = new Uint8Array(await r.blob.arrayBuffer());
        onProgress(30 + Math.round(((i + 1) / canvases.length) * 60));
      }
      const cbz = zipSync(entries, { level: 0 });
      return { outputs: [makeOutput(`${outBase}.cbz`, 'cbz', cbz, 'application/vnd.comicbook+zip')], pageCount: canvases.length };
    }
    const eb = fam === 'ebooks' ? await getEbookModel(job) : docToEbook(await getAnyDocModel(job));
    onProgress(50);
    if (targetExt === 'epub') {
      const bytes = buildEpub(eb);
      onProgress(94);
      return { outputs: [makeOutput(`${outBase}.epub`, 'epub', bytes, 'application/epub+zip')] };
    }
    if (targetExt === 'mobi') {
      const bodyHtml = eb.chapters
        .map((c) => `<h3>${escapeXml(c.title)}</h3>${c.blocks.map((b) => `<p>${escapeXml(b.text || (b.rows || []).map((r) => r.join(' — ')).join('<br/>'))}</p>`).join('')}`)
        .join('<mbp:pagebreak/>');
      const mobi = buildMobi(eb.title, bodyHtml, eb.author);
      onProgress(94);
      return { outputs: [makeOutput(`${outBase}.mobi`, 'mobi', mobi, 'application/x-mobipocket-ebook')], codecNote: 'Written with uncompressed PalmDOC — opens in Kindle, Calibre and KOReader.' };
    }
    const fb2 = buildFb2(eb);
    return { outputs: [makeOutput(`${outBase}.fb2`, 'fb2', fb2, 'application/x-fictionbook+xml')] };
  }

  // ---- Subtitle targets ----
  if (targetExt === 'srt' || targetExt === 'vtt' || targetExt === 'ass' || targetExt === 'ssa' || targetExt === 'sub') {
    const subs = await getSubsModel(job);
    onProgress(55);
    if (!subs.cues.length) throw new Error('No timed cues found in this file.');
    const txt = formatSubs(subs.cues, targetExt, presets.subShiftMs);
    onProgress(92);
    return { outputs: [makeOutput(`${outBase}.${targetExt}`, targetExt, strToU8(txt), 'text/plain;charset=utf-8')] };
  }

  // ---- Audio targets ----
  if (targetExt === 'mp3' || targetExt === 'wav') {
    onProgress(12);
    const pcm = await getAudioPcm(job, presets.sampleRate);
    onProgress(45);
    if (targetExt === 'wav') {
      const bytes = encodeWav(pcm.channels, pcm.sampleRate);
      onProgress(92);
      return { outputs: [makeOutput(`${outBase}.wav`, 'wav', bytes, 'audio/wav')] };
    }
    const bytes = encodeMp3Pcm(pcm, presets.audioBitrate);
    onProgress(94);
    return { outputs: [makeOutput(`${outBase}.mp3`, 'mp3', bytes, 'audio/mpeg')], codecNote: `MP3 encoded locally at ${presets.audioBitrate} kbps · ${Math.round(pcm.sampleRate / 1000)} kHz.` };
  }

  // ---- Video targets ----
  const videoTargets = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', 'gif']);
  if (videoTargets.has(targetExt)) {
    if (targetExt === 'gif') {
      if (!job.file) {
        const w = presets.maxDim ? Math.min(presets.maxDim, 640) : 540;
        const bytes = renderSampleClipGif(w, presets.quality >= 90 ? 16 : 12, 3.2);
        onProgress(92);
        return { outputs: [makeOutput(`${outBase}.gif`, 'gif', bytes, 'image/gif')], codecNote: 'Animated GIF rendered locally from Beside’s built-in sample reel.' };
      }
      const count = presets.pageMode === 'first' ? 14 : presets.quality >= 90 ? 42 : presets.quality <= 55 ? 20 : 30;
      const frames = await videoFrames(job, count, presets.maxDim || 560, onProgress);
      const fps = presets.quality >= 90 ? 15 : presets.quality <= 55 ? 8 : 12;
      const bytes = framesToGifBlobs(frames, fps, presets.maxDim || 560);
      onProgress(96);
      return { outputs: [makeOutput(`${outBase}.gif`, 'gif', bytes, 'image/gif')] };
    }

    // Sample video clip or real video -> recorded locally via MediaRecorder (webm/mp4)
    const w = presets.maxDim ? Math.min(presets.maxDim, 1280) : 960;
    const h = Math.round((w * 9) / 16);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;

    if (!job.file) {
      onProgress(20);
      const dur = 3.2;
      const rec = await recordCanvasVideo(
        canvas,
        dur,
        (t, ctx) => drawSampleClipFrame(ctx, w, h, t),
        targetExt === 'mov' ? 'webm' : targetExt
      );
      onProgress(96);
      return { outputs: [makeOutput(`${outBase}.${rec.ext}`, rec.ext, rec.blob)], codecNote: rec.note || 'Recorded live on canvas in local browser memory.' };
    }

    const { video, url } = await loadVideoElement(job.file);
    try {
      const dur = isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
      const seg = Math.min(dur, 6); // Real-time browser recording window
      onProgress(18);
      const rec = await recordCanvasVideo(canvas, seg, (t, ctx) => {
        try {
          ctx.drawImage(video, 0, 0, w, h);
        } catch {
          ctx.fillStyle = '#f3ede2';
          ctx.fillRect(0, 0, w, h);
        }
        void t;
      }, targetExt === 'mov' ? 'webm' : targetExt === 'mp4' ? 'mp4' : 'webm');
      video.play().catch(() => {});
      onProgress(96);
      return {
        outputs: [makeOutput(`${outBase}.${rec.ext}`, rec.ext, rec.blob)],
        codecNote: (dur > seg ? `Recorded first ${seg}s preview segment in browser — desktop converts full length. ` : '') + (rec.note || 'Transcoded locally in memory.'),
      };
    } finally {
      video.pause();
      URL.revokeObjectURL(url);
    }
  }

  throw new Error(`Target format .${targetExt} is not configured for this source.`);
}

async function getAnyDocModel(job: Job): Promise<DocModel> {
  const fam = job.family || familyIdFromExt(job.sourceExt);
  switch (fam) {
    case 'sheets': {
      const m = await getSheetModel(job);
      return sheetToDoc(presetsSheetSubset(m, true));
    }
    case 'slides':
      return slidesToDoc(await getDeckModel(job));
    case 'ebooks':
      if (job.sourceExt === 'cbz') return sampleDocForKind('ebook');
      return ebookToDoc(await getEbookModel(job));
    case 'subtitles':
      return subsToDoc(await getSubsModel(job), niceTitle(job.sourceName));
    default:
      return getDocModel(job);
  }
}

function presetsSheetSubset(m: SheetModel, _all: boolean): SheetModel {
  return m;
}

function docToSheetModel(doc: DocModel): SheetModel {
  const tableBlock = doc.blocks.find((b) => b.type === 'table');
  if (tableBlock && tableBlock.rows) {
    return { title: doc.title, sheets: [{ name: doc.title.slice(0, 25) || 'Data', rows: tableBlock.rows }] };
  }
  const rows = doc.blocks.filter((b) => b.text).map((b) => [b.type === 'bullet' ? '•' : b.type, b.text || '']);
  return { title: doc.title, sheets: [{ name: 'Content', rows: [['Type', 'Text'], ...rows] }] };
}

async function rasterizeMultiple(canvases: HTMLCanvasElement[], targetExt: string, presets: Presets, outBase: string, onProgress: ProgressFn): Promise<ConvertResult> {
  const out: OutputFile[] = [];
  for (let i = 0; i < canvases.length; i++) {
    const r = await canvasToRaster(canvases[i], targetExt, presets);
    const nm = canvases.length > 1 ? `${outBase}-${i + 1}.${r.ext}` : `${outBase}.${r.ext}`;
    out.push(makeOutput(nm, r.ext, r.blob));
    onProgress(65 + Math.round(((i + 1) / canvases.length) * 32));
  }
  return { outputs: out, pageCount: out.length, codecNote: canvases.length > 1 ? `${out.length} pages exported as individual .${out[0].ext.toUpperCase()} files.` : undefined };
}

function formatBytesShort(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
