export type FamilyId =
  | 'images'
  | 'pdf'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'audio'
  | 'video'
  | 'archives'
  | 'ebooks'
  | 'subtitles';

export interface FamilyDef {
  id: FamilyId;
  name: string;
  short: string;
  tagline: string;
  accent: string; // muted earthy accent for file tabs
  tint: string;
  defaultTarget: string;
  localSummary: string;
}

export type LocalCap = 'native' | 'desktop';
// native: encoded/decoded 100% locally in this browser preview into an exact file of that extension.
// sibling: encoded locally into the closest open sibling format, clearly labelled on the job (desktop build writes native).
export type WriteCap = 'native' | 'sibling' | 'desktop';

export interface FormatDef {
  ext: string;
  label: string;
  name: string;
  family: FamilyId;
  aliases?: string[];
  readLocal: LocalCap; // whether real uploaded files can be parsed in browser locally
  writeLocal: WriteCap; // native = exact format locally; sibling = local sibling with note
  siblingExt?: string;
  localReason?: string;
  popularTo?: string[];
  note?: string;
}

export const FAMILIES: FamilyDef[] = [
  {
    id: 'images',
    name: 'Images',
    short: 'Images',
    tagline: 'Stills, vectors, RAW-adjacent phone photos and print masters.',
    accent: '#c94a22',
    tint: '#f6e2d6',
    defaultTarget: 'jpg',
    localSummary: 'PNG, JPG, WebP, GIF, TIFF, BMP, SVG, ICO & AVIF encoded on-canvas. HEIC read natively on desktop.',
  },
  {
    id: 'pdf',
    name: 'PDF & Print',
    short: 'PDF',
    tagline: 'Fixed-layout pages, press sheets, XPS packages and scanned DjVu.',
    accent: '#b53822',
    tint: '#f4dcd6',
    defaultTarget: 'pdf',
    localSummary: 'PDF rendered and written locally at up to 300 DPI. PostScript written natively.',
  },
  {
    id: 'docs',
    name: 'Word & Text',
    short: 'Docs',
    tagline: 'Word processors, plain text, Markdown, web pages and LaTeX.',
    accent: '#4d5d75',
    tint: '#e4e7ec',
    defaultTarget: 'docx',
    localSummary: 'DOCX, ODT, RTF, HTML, MD, TXT, TEX & RST read and written straight in local memory.',
  },
  {
    id: 'sheets',
    name: 'Excel & Data',
    short: 'Sheets',
    tagline: 'Workbooks, legacy spreadsheets, OpenDocument sheets and CSV.',
    accent: '#466e3f',
    tint: '#e0e9da',
    defaultTarget: 'xlsx',
    localSummary: 'XLSX, XLS, ODS, CSV & TSV parsed and written locally with SheetJS.',
  },
  {
    id: 'slides',
    name: 'Presentations',
    short: 'Slides',
    tagline: 'Decks, OpenDocument slides and Apple Keynote files.',
    accent: '#b36320',
    tint: '#f5e5d3',
    defaultTarget: 'pdf',
    localSummary: 'PPTX generated locally, decks rendered to PDF or per-slide JPG/PNG.',
  },
  {
    id: 'audio',
    name: 'Audio',
    short: 'Audio',
    tagline: 'Lossless masters, voice memos, compressed libraries and stems.',
    accent: '#7a4e78',
    tint: '#eee3ec',
    defaultTarget: 'mp3',
    localSummary: 'Web Audio decodes WAV, MP3, FLAC, OGG, M4A & AAC locally. Encodes MP3, WAV & Opus.',
  },
  {
    id: 'video',
    name: 'Video',
    short: 'Video',
    tagline: 'Clips, screen recordings and camera rushes.',
    accent: '#3e5d68',
    tint: '#dce8eb',
    defaultTarget: 'mp4',
    localSummary: 'Local frame extraction to GIF/JPG/PNG and WebM recording; audio tracks to MP3/WAV.',
  },
  {
    id: 'archives',
    name: 'Archives',
    short: 'Archives',
    tagline: 'Bundles, backups, tarballs and compressed parcels.',
    accent: '#85683c',
    tint: '#efe6d5',
    defaultTarget: 'zip',
    localSummary: 'ZIP, TAR, TGZ & GZ packed and unpacked locally with zero servers.',
  },
  {
    id: 'ebooks',
    name: 'Ebooks',
    short: 'Ebooks',
    tagline: 'Reflowable books, Kindle files, FictionBook and comic bundles.',
    accent: '#8a3d3d',
    tint: '#f3dfdf',
    defaultTarget: 'epub',
    localSummary: 'EPUB, MOBI, FB2 & CBZ packed locally — MOBI via native PalmDOC compression.',
  },
  {
    id: 'subtitles',
    name: 'Subtitles',
    short: 'Subs',
    tagline: 'Caption tracks, styled subtitles and MicroDVD timings.',
    accent: '#555b3d',
    tint: '#e7ead9',
    defaultTarget: 'srt',
    localSummary: 'SRT, VTT, ASS, SSA & SUB parsed and retimed locally to the millisecond.',
  },
];

const f = (
  ext: string,
  label: string,
  name: string,
  family: FamilyId,
  readLocal: LocalCap,
  writeLocal: WriteCap,
  extra: Partial<FormatDef> = {}
): FormatDef => ({ ext, label, name, family, readLocal, writeLocal, ...extra });

export const FORMATS: FormatDef[] = [
  // 1. Images (10)
  f('jpg', 'JPG', 'JPEG image', 'images', 'native', 'native', { aliases: ['jpeg'], popularTo: ['png', 'webp', 'pdf'] }),
  f('png', 'PNG', 'Portable Network Graphics', 'images', 'native', 'native', { popularTo: ['jpg', 'webp', 'pdf'] }),
  f('webp', 'WEBP', 'WebP image', 'images', 'native', 'native', { popularTo: ['png', 'jpg', 'avif'] }),
  f('avif', 'AVIF', 'AV1 Image Format', 'images', 'native', 'native', { popularTo: ['webp', 'jpg', 'png'] }),
  f('gif', 'GIF', 'Animated / indexed GIF', 'images', 'native', 'native', { popularTo: ['png', 'mp4', 'webp'] }),
  f('tiff', 'TIFF', 'Tagged Image File Format', 'images', 'native', 'native', { aliases: ['tif'], popularTo: ['jpg', 'pdf', 'png'] }),
  f('bmp', 'BMP', 'Windows bitmap', 'images', 'native', 'native', { popularTo: ['png', 'jpg', 'webp'] }),
  f('svg', 'SVG', 'Scalable Vector Graphics', 'images', 'native', 'native', { popularTo: ['png', 'jpg', 'pdf'] }),
  f('heic', 'HEIC', 'High Efficiency Image', 'images', 'desktop', 'sibling', {
    siblingExt: 'png',
    popularTo: ['jpg', 'png', 'webp'],
    note: 'Phone HEIC photos decode natively in Beside’s desktop codec pack; this browser preview uses built-in sample HEIC models or Safari decode.',
    localReason: 'HEIC decode requires OS ImageIO / native codec (or Safari).',
  }),
  f('ico', 'ICO', 'Windows icon', 'images', 'native', 'native', { popularTo: ['png', 'jpg', 'webp'] }),

  // 2. PDF & Print (5)
  f('pdf', 'PDF', 'Portable Document Format', 'pdf', 'native', 'native', {
    popularTo: ['docx', 'jpg', 'txt', 'png'],
  }),
  f('xps', 'XPS', 'XML Paper Specification', 'pdf', 'native', 'sibling', {
    siblingExt: 'pdf',
    popularTo: ['pdf', 'txt', 'docx'],
    note: 'Preview exports PDF locally; desktop writes native OpenXPS.',
  }),
  f('ps', 'PS', 'PostScript', 'pdf', 'native', 'native', { popularTo: ['pdf', 'png', 'txt'] }),
  f('eps', 'EPS', 'Encapsulated PostScript', 'pdf', 'native', 'native', { popularTo: ['pdf', 'png', 'svg'] }),
  f('djvu', 'DJVU', 'DjVu scanned document', 'pdf', 'desktop', 'sibling', {
    siblingExt: 'pdf',
    popularTo: ['pdf', 'png', 'txt'],
    note: 'Scanned page conversion runs on bundled DjVuLibre in desktop. Sample scans convert right here.',
    localReason: 'DjVu needs the bundled native wavelet decoder.',
  }),

  // 3. Word & Text (11)
  f('docx', 'DOCX', 'Word document (OOXML)', 'docs', 'native', 'native', { popularTo: ['pdf', 'md', 'txt'] }),
  f('doc', 'DOC', 'Legacy Word document', 'docs', 'desktop', 'native', {
    popularTo: ['docx', 'pdf', 'txt'],
    note: 'Writes clean RTF-based .doc that Word, Pages & TextEdit open directly.',
    localReason: 'Legacy binary OLE streams are handled by desktop LibreOffice-kit; preview converts sample .doc models.',
  }),
  f('odt', 'ODT', 'OpenDocument text (LibreOffice Writer)', 'docs', 'native', 'native', { popularTo: ['docx', 'pdf', 'txt', 'ott'] }),
  f('ott', 'OTT', 'OpenDocument text template (Writer)', 'docs', 'native', 'native', { popularTo: ['odt', 'docx', 'pdf'] }),
  f('rtf', 'RTF', 'Rich Text Format', 'docs', 'native', 'native', { popularTo: ['docx', 'pdf', 'txt'] }),
  f('txt', 'TXT', 'Plain text', 'docs', 'native', 'native', { popularTo: ['pdf', 'docx', 'epub'] }),
  f('md', 'MD', 'Markdown', 'docs', 'native', 'native', { aliases: ['markdown'], popularTo: ['pdf', 'docx', 'html'] }),
  f('html', 'HTML', 'Web page / HTML document', 'docs', 'native', 'native', { aliases: ['htm'], popularTo: ['pdf', 'md', 'docx'] }),
  f('pages', 'PAGES', 'Apple Pages document', 'docs', 'desktop', 'sibling', {
    siblingExt: 'docx',
    popularTo: ['docx', 'pdf', 'epub'],
    note: 'Desktop unpacks iWork locally. Preview converts sample Pages files and saves standard .docx.',
    localReason: 'iWork protobuf archives are unpacked by the desktop iWork engine.',
  }),
  f('tex', 'TEX', 'LaTeX source', 'docs', 'native', 'native', { aliases: ['latex'], popularTo: ['pdf', 'docx', 'md'] }),
  f('rst', 'RST', 'reStructuredText', 'docs', 'native', 'native', { popularTo: ['pdf', 'html', 'docx'] }),

  // 4. Excel & Data (7)
  f('xlsx', 'XLSX', 'Excel workbook (OOXML)', 'sheets', 'native', 'native', { popularTo: ['csv', 'pdf', 'xls'] }),
  f('xls', 'XLS', 'Legacy Excel workbook', 'sheets', 'native', 'native', { popularTo: ['xlsx', 'csv', 'pdf'] }),
  f('ods', 'ODS', 'OpenDocument spreadsheet (LibreOffice Calc)', 'sheets', 'native', 'native', { popularTo: ['xlsx', 'csv', 'pdf', 'ots'] }),
  f('ots', 'OTS', 'OpenDocument spreadsheet template (Calc)', 'sheets', 'native', 'native', { popularTo: ['ods', 'xlsx', 'pdf'] }),
  f('csv', 'CSV', 'Comma-separated values', 'sheets', 'native', 'native', { popularTo: ['xlsx', 'pdf', 'tsv'] }),
  f('tsv', 'TSV', 'Tab-separated values', 'sheets', 'native', 'native', { popularTo: ['xlsx', 'csv'] }),
  f('numbers', 'NUMBERS', 'Apple Numbers spreadsheet', 'sheets', 'desktop', 'sibling', {
    siblingExt: 'xlsx',
    popularTo: ['xlsx', 'csv', 'pdf'],
    note: 'Desktop unpacks iWork Numbers locally. Preview converts sample Numbers sheets and saves .xlsx.',
    localReason: 'iWork Numbers tables are unpacked by the desktop iWork engine.',
  }),

  // 5. Presentations (5)
  f('pptx', 'PPTX', 'PowerPoint presentation', 'slides', 'native', 'native', { popularTo: ['pdf', 'png', 'odp'] }),
  f('ppt', 'PPT', 'Legacy PowerPoint show', 'slides', 'desktop', 'sibling', {
    siblingExt: 'pptx',
    popularTo: ['pdf', 'pptx', 'png'],
    note: 'Desktop converts legacy binary .ppt; preview writes standard .pptx that PowerPoint opens.',
    localReason: 'Binary PPT streams are parsed by desktop LibreOffice-kit.',
  }),
  f('odp', 'ODP', 'OpenDocument presentation (LibreOffice Impress)', 'slides', 'native', 'native', { popularTo: ['pdf', 'pptx', 'otp'] }),
  f('otp', 'OTP', 'OpenDocument presentation template (Impress)', 'slides', 'native', 'native', { popularTo: ['odp', 'pptx', 'pdf'] }),
  f('key', 'KEY', 'Apple Keynote deck', 'slides', 'desktop', 'sibling', {
    siblingExt: 'pptx',
    popularTo: ['pdf', 'pptx', 'png'],
    note: 'Keynote and PowerPoint both open .pptx; desktop writes native .key and PDFs directly.',
    localReason: 'Keynote archives are unpacked on desktop.',
  }),

  // 6. Audio (6)
  f('mp3', 'MP3', 'MPEG Layer III audio', 'audio', 'native', 'native', { popularTo: ['wav', 'ogg', 'flac'] }),
  f('wav', 'WAV', 'Waveform PCM audio', 'audio', 'native', 'native', { popularTo: ['mp3', 'ogg', 'flac'] }),
  f('flac', 'FLAC', 'Free Lossless Audio Codec', 'audio', 'native', 'sibling', {
    siblingExt: 'wav',
    popularTo: ['mp3', 'wav', 'ogg'],
    note: 'Preview saves lossless PCM .wav (FLAC is lossless too). Desktop writes native .flac.',
  }),
  f('ogg', 'OGG', 'Ogg Vorbis / Opus audio', 'audio', 'native', 'sibling', {
    siblingExt: 'wav',
    popularTo: ['mp3', 'wav'],
    note: 'Decoded natively; preview saves lossless WAV output. Desktop encodes Ogg Vorbis.',
  }),
  f('m4a', 'M4A', 'MPEG-4 Audio (AAC / ALAC)', 'audio', 'native', 'sibling', {
    siblingExt: 'wav',
    popularTo: ['mp3', 'wav'],
    note: 'Decoded natively; preview saves lossless WAV output. Desktop encodes AAC .m4a.',
  }),
  f('aac', 'AAC', 'Advanced Audio Coding', 'audio', 'native', 'sibling', {
    siblingExt: 'wav',
    popularTo: ['mp3', 'wav'],
    note: 'Decoded natively; preview saves lossless WAV output. Desktop encodes ADTS .aac.',
  }),

  // 7. Video (6)
  f('mp4', 'MP4', 'MPEG-4 video', 'video', 'native', 'native', {
    popularTo: ['gif', 'mp3', 'webm'],
    note: 'Records MP4 locally where MediaRecorder supports it (modern Chrome/Safari); otherwise WebM sibling.',
  }),
  f('mov', 'MOV', 'QuickTime movie', 'video', 'native', 'sibling', {
    siblingExt: 'webm',
    popularTo: ['mp4', 'gif', 'mp3'],
    note: 'Preview renders locally to WebM (or MP4 via target picker); desktop encodes H.264 ProRes .mov.',
  }),
  f('mkv', 'MKV', 'Matroska video', 'video', 'native', 'sibling', {
    siblingExt: 'webm',
    popularTo: ['mp4', 'gif', 'mp3'],
    note: 'Preview encodes WebM locally; desktop muxes native .mkv.',
  }),
  f('webm', 'WEBM', 'WebM video (VP8/VP9)', 'video', 'native', 'native', { popularTo: ['gif', 'mp4', 'mp3'] }),
  f('avi', 'AVI', 'Audio Video Interleave', 'video', 'native', 'sibling', {
    siblingExt: 'webm',
    popularTo: ['mp4', 'gif', 'mp3'],
    note: 'Preview encodes WebM locally; desktop transcodes to classic codecs.',
  }),
  f('m4v', 'M4V', 'iTunes MPEG-4 video', 'video', 'native', 'sibling', {
    siblingExt: 'mp4',
    popularTo: ['mp4', 'gif', 'mp3'],
  }),

  // 8. Archives (5)
  f('zip', 'ZIP', 'ZIP archive', 'archives', 'native', 'native', { popularTo: ['tar', 'gz', 'cbz'] }),
  f('tar', 'TAR', 'Tape archive (uncompressed)', 'archives', 'native', 'native', { popularTo: ['zip', 'gz'] }),
  f('gz', 'GZ', 'Gzip compressed stream', 'archives', 'native', 'native', {
    aliases: ['tgz'],
    popularTo: ['zip', 'tar'],
    note: 'Packs contents into a real gzipped tar stream.',
  }),
  f('7z', '7Z', '7-Zip archive', 'archives', 'desktop', 'sibling', {
    siblingExt: 'zip',
    popularTo: ['zip', 'tar'],
    note: 'Desktop unpacks 7z via 7-Zip local engine; preview exports standard ZIP.',
    localReason: 'LZMA2 7z containers are unpacked by the bundled desktop 7z engine.',
  }),
  f('rar', 'RAR', 'RAR archive', 'archives', 'desktop', 'sibling', {
    siblingExt: 'zip',
    popularTo: ['zip'],
    note: 'Desktop unpacks RAR locally (writes ZIP); preview exports standard ZIP.',
    localReason: 'RAR extraction is handled by unrar in the desktop engine.',
  }),

  // 9. Ebooks (5)
  f('epub', 'EPUB', 'Electronic Publication', 'ebooks', 'native', 'native', { popularTo: ['pdf', 'mobi', 'md'] }),
  f('mobi', 'MOBI', 'Mobipocket ebook', 'ebooks', 'native', 'native', {
    popularTo: ['epub', 'pdf', 'txt'],
  }),
  f('azw3', 'AZW3', 'Kindle Format 8 (KF8)', 'ebooks', 'native', 'sibling', {
    siblingExt: 'mobi',
    popularTo: ['epub', 'pdf', 'mobi'],
    note: 'Preview writes standard MOBI6 (Kindle reads it natively); desktop writes full KF8.',
  }),
  f('fb2', 'FB2', 'FictionBook 2 XML', 'ebooks', 'native', 'native', { popularTo: ['epub', 'mobi', 'pdf'] }),
  f('cbz', 'CBZ', 'Comic Book ZIP', 'ebooks', 'native', 'native', { popularTo: ['pdf', 'epub', 'zip'] }),

  // 10. Subtitles (5)
  f('srt', 'SRT', 'SubRip subtitles', 'subtitles', 'native', 'native', { popularTo: ['vtt', 'ass', 'txt'] }),
  f('vtt', 'VTT', 'WebVTT captions', 'subtitles', 'native', 'native', { popularTo: ['srt', 'ass', 'txt'] }),
  f('ass', 'ASS', 'Advanced SubStation Alpha', 'subtitles', 'native', 'native', { aliases: ['ssa'], popularTo: ['srt', 'vtt'] }),
  f('ssa', 'SSA', 'SubStation Alpha', 'subtitles', 'native', 'native', { popularTo: ['srt', 'ass', 'vtt'] }),
  f('sub', 'SUB', 'MicroDVD subtitles', 'subtitles', 'native', 'native', { popularTo: ['srt', 'vtt'] }),
];

// Small targeted refinements after creation so every field matches our exact capabilities.
const byExtMap = new Map<string, FormatDef>();
for (const item of FORMATS) {
  // Fix notes that should reflect true native encoding for common web outputs
  if (item.ext === 'png' || item.ext === 'jpg' || item.ext === 'webp' || item.ext === 'gif' || item.ext === 'bmp' || item.ext === 'tiff' || item.ext === 'ico' || item.ext === 'svg') {
    item.readLocal = 'native';
    item.writeLocal = 'native';
  }
  byExtMap.set(item.ext, item);
  for (const a of item.aliases || []) byExtMap.set(a, item);
}

export const FAMILY_MAP: Record<FamilyId, FamilyDef> = FAMILIES.reduce((acc, fam) => {
  acc[fam.id] = fam;
  return acc;
}, {} as Record<FamilyId, FamilyDef>);

export const TOTAL_FORMATS = FORMATS.length; // 62
export const TOTAL_FAMILIES = FAMILIES.length; // 10

export function formatByExt(ext: string | undefined | null): FormatDef | undefined {
  if (!ext) return undefined;
  return byExtMap.get(ext.toLowerCase().replace(/^\./, ''));
}

export function familyIdFromExt(ext: string): FamilyId {
  return formatByExt(ext)?.family ?? 'docs';
}

export function formatsInFamily(family: FamilyId): FormatDef[] {
  return FORMATS.filter((f) => f.family === family);
}

export function extOfFilename(name: string): string {
  const clean = name.split(/[\\/]/).pop() || name;
  const idx = clean.lastIndexOf('.');
  if (idx <= 0) return 'txt';
  return clean.slice(idx + 1).toLowerCase();
}

export function baseOfFilename(name: string): string {
  const clean = name.split(/[\\/]/).pop() || name;
  const idx = clean.lastIndexOf('.');
  if (idx <= 0) return clean;
  return clean.slice(0, idx);
}

export function normalizeTargetExt(ext: string): string {
  const def = formatByExt(ext);
  return def ? def.ext : ext.toLowerCase();
}

// Curated, relevant wheel bridges per source family — 5 to 12 clean wedges, never random filler.
const BRIDGES: Partial<Record<FamilyId, string[]>> = {
  images: ['jpg', 'png', 'webp', 'avif', 'gif', 'tiff', 'bmp', 'svg', 'pdf', 'ico', 'zip'],
  pdf: ['docx', 'jpg', 'png', 'txt', 'md', 'epub', 'odt', 'html', 'rtf', 'zip'],
  docs: ['pdf', 'docx', 'odt', 'ott', 'epub', 'mobi', 'txt', 'md', 'html', 'rtf', 'fb2', 'tex'],
  sheets: ['xlsx', 'csv', 'pdf', 'xls', 'ods', 'ots', 'tsv', 'html', 'docx'],
  slides: ['pdf', 'pptx', 'png', 'jpg', 'odp', 'otp', 'html', 'txt'],
  audio: ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'],
  video: ['gif', 'mp4', 'webm', 'mp3', 'wav', 'jpg', 'png', 'mov'],
  archives: ['zip', 'tar', 'gz', 'cbz', 'txt'],
  ebooks: ['epub', 'mobi', 'pdf', 'docx', 'txt', 'md', 'fb2'],
  subtitles: ['srt', 'vtt', 'ass', 'ssa', 'sub', 'txt'],
};

export function sensibleDefaultTarget(sourceExt: string): string {
  const def = formatByExt(sourceExt);
  if (!def) return 'pdf';
  const fam = def.family;
  if (fam === 'images') return sourceExt === 'jpg' ? 'webp' : 'jpg';
  if (fam === 'pdf') return sourceExt === 'pdf' ? 'docx' : 'pdf';
  if (fam === 'docs') return sourceExt === 'pdf' ? 'docx' : sourceExt === 'docx' ? 'pdf' : sourceExt === 'md' ? 'pdf' : 'docx';
  if (fam === 'sheets') return sourceExt === 'xlsx' ? 'csv' : 'xlsx';
  if (fam === 'slides') return sourceExt === 'pdf' ? 'pptx' : 'pdf';
  if (fam === 'audio') return sourceExt === 'mp3' ? 'wav' : 'mp3';
  if (fam === 'video') return sourceExt === 'mp4' ? 'gif' : sourceExt === 'webm' ? 'gif' : 'mp4';
  if (fam === 'archives') return sourceExt === 'zip' ? 'tar' : 'zip';
  if (fam === 'ebooks') return sourceExt === 'epub' ? 'mobi' : 'epub';
  if (fam === 'subtitles') return sourceExt === 'srt' ? 'vtt' : 'srt';
  return 'pdf';
}

export function wheelTargetsFor(sourceExt: string, customOrder?: string[], limit = 12): FormatDef[] {
  const def = formatByExt(sourceExt);
  const fam: FamilyId = def ? def.family : 'docs';
  const baseList = customOrder && customOrder.length ? customOrder : BRIDGES[fam] || ['pdf'];
  const seen = new Set<string>();
  const out: FormatDef[] = [];
  for (const e of baseList) {
    const t = formatByExt(e);
    if (t && !seen.has(t.ext)) {
      seen.add(t.ext);
      out.push(t);
    }
  }
  return out.slice(0, limit);
}

export function compatibleTargets(sourceExt: string): FormatDef[] {
  const def = formatByExt(sourceExt);
  const fam: FamilyId = def ? def.family : 'docs';
  const bridge = (BRIDGES[fam] || []).map((e) => formatByExt(e)!).filter(Boolean);
  const others = formatsInFamily(fam).filter((t) => t.ext !== sourceExt);
  const seen = new Set<string>();
  const merged: FormatDef[] = [];
  for (const t of [...bridge, ...others]) {
    if (!seen.has(t.ext)) {
      seen.add(t.ext);
      merged.push(t);
    }
  }
  return merged;
}
