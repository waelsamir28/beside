import type { Presets, SampleFile } from '../types';
import { familyIdFromExt } from './formats';

export const DEFAULT_PRESETS: Presets = {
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

export const QUALITY_PRESETS: { id: Presets['qualityPreset']; label: string; quality: number; hint: string }[] = [
  { id: 'best', label: 'Best', quality: 96, hint: 'Near-lossless · print ready' },
  { id: 'balanced', label: 'Balanced', quality: 85, hint: 'Crisp & light · everyday default' },
  { id: 'small', label: 'Small', quality: 68, hint: 'Compact · great for sharing' },
  { id: 'tiny', label: 'Tiny', quality: 45, hint: 'Minimum size · previews & chat' },
];

export const SIZE_OPTIONS: { label: string; maxDim: number }[] = [
  { label: 'Original size', maxDim: 0 },
  { label: '4K · 3840px', maxDim: 3840 },
  { label: 'QHD · 2560px', maxDim: 2560 },
  { label: 'Full HD · 1920px', maxDim: 1920 },
  { label: 'HD · 1280px', maxDim: 1280 },
  { label: '1024px', maxDim: 1024 },
  { label: '800px', maxDim: 800 },
  { label: 'Thumbnail · 400px', maxDim: 400 },
];

export const MAX_SIZE_OPTIONS: { label: string; kb: number }[] = [
  { label: 'No size cap', kb: 0 },
  { label: '≤ 100 KB', kb: 100 },
  { label: '≤ 250 KB', kb: 250 },
  { label: '≤ 500 KB', kb: 500 },
  { label: '≤ 1 MB', kb: 1024 },
  { label: '≤ 2 MB', kb: 2048 },
];

export interface PresetProfile {
  id: string;
  name: string;
  tagline: string;
  apply: Partial<Presets>;
}

export const PRESET_PROFILES: PresetProfile[] = [
  { id: 'smart', name: 'Smart defaults', tagline: 'Balanced quality · beside original', apply: { ...DEFAULT_PRESETS } },
  {
    id: 'email',
    name: 'Email-friendly',
    tagline: '≤ 500 KB per image · quality tuned to fit',
    apply: { qualityPreset: 'small', quality: 72, maxDim: 1920, maxSizeKB: 500, outputMode: 'beside' },
  },
  {
    id: 'web',
    name: 'Crisp for web',
    tagline: '1920px max · 85% quality · beside original',
    apply: { qualityPreset: 'balanced', quality: 85, maxDim: 1920, maxSizeKB: 0 },
  },
  {
    id: 'print',
    name: 'Press & print',
    tagline: 'Best quality · 300 DPI pages',
    apply: { qualityPreset: 'best', quality: 96, dpi: 300, maxDim: 0, maxSizeKB: 0 },
  },
  {
    id: 'preview',
    name: 'Quick previews',
    tagline: 'First page only · 1024px thumbnails',
    apply: { pageMode: 'first', maxDim: 1024, qualityPreset: 'small', quality: 70 },
  },
  {
    id: 'archive-master',
    name: 'Keep beside original',
    tagline: 'Never overwrite · sibling naming',
    apply: { collision: 'rename', outputMode: 'beside', nameTemplate: 'clean', stripMetadata: true },
  },
];

const rawSamples: [string, string, string, number, SampleFile['kind']][] = [
  // Images
  ['IMG_4821', 'heic', '~/Photos/Spring Shoot', 3_840_112, 'still-life'],
  ['studio-still-life', 'jpg', '~/Photos/Spring Shoot', 183_444, 'still-life'],
  ['swatch-cards', 'png', '~/Design/Palette', 412_880, 'swatches'],
  ['press-master-proof', 'tiff', '~/Design/Press', 18_420_992, 'swatches'],
  ['mark-beside', 'svg', '~/Design/Brand', 8_412, 'vector'],
  ['hero-rotation', 'webp', '~/Design/Web', 92_114, 'swatches'],
  ['loader-loop', 'gif', '~/Design/Web', 640_220, 'clip'],
  ['app-icon-raw', 'ico', '~/Design/Brand', 28_448, 'vector'],
  ['soft-gradient', 'avif', '~/Design/Web', 38_120, 'still-life'],
  // PDF & Print
  ['Field-Notes-Moss', 'pdf', '~/Documents/Fieldwork', 1_248_320, 'report'],
  ['Invoice-0428', 'pdf', '~/Documents/Invoices', 86_210, 'invoice'],
  ['press-plate-sleeve', 'ps', '~/Design/Print', 412_800, 'report'],
  ['logo-lockup', 'eps', '~/Design/Print', 64_120, 'vector'],
  ['dispatch-sheet', 'xps', '~/Documents/Fieldwork', 320_190, 'report'],
  ['herbarium-scan-14', 'djvu', '~/Archive/Herbarium', 4_820_400, 'report'],
  // Word & Text
  ['Essay-on-Paper', 'docx', '~/Documents/Writing', 48_920, 'report'],
  ['manuscript-draft-7', 'doc', '~/Documents/Writing', 112_640, 'report'],
  ['Field-Guide-v2', 'pages', '~/Documents/Books', 1_420_900, 'ebook'],
  ['meeting-notes-apr', 'md', '~/Notes/Journal', 9_412, 'notes'],
  ['chapter-one', 'tex', '~/Documents/Thesis', 28_900, 'latex'],
  ['appendix-b', 'rst', '~/Documents/Thesis', 18_330, 'latex'],
  ['brief-openletter', 'odt', '~/Documents/Writing', 34_118, 'report'],
  ['letterhead-body', 'rtf', '~/Documents/Office', 12_604, 'report'],
  ['ideas-plain', 'txt', '~/Notes', 14_220, 'notes'],
  ['about-studio', 'html', '~/Sites/studio.local', 24_810, 'report'],
  // Excel & Data
  ['Q3-Studio-Budget', 'xlsx', '~/Finance/2026', 52_480, 'budget'],
  ['ledger-legacy', 'xls', '~/Finance/Archive', 64_512, 'budget'],
  ['Inventory-Count', 'numbers', '~/Finance/Studio', 388_200, 'budget'],
  ['raw-readings', 'csv', '~/Fieldwork/Sensors', 118_920, 'budget'],
  ['tally-sheet', 'tsv', '~/Fieldwork/Sensors', 84_102, 'budget'],
  ['ledger-free', 'ods', '~/Finance/2026', 44_120, 'budget'],
  // Presentations
  ['Pitch-Local-First', 'pptx', '~/Presentations', 2_410_800, 'deck'],
  ['Keynote-Launch', 'key', '~/Presentations', 8_410_220, 'deck'],
  ['seminar-2009', 'ppt', '~/Presentations/Archive', 3_820_000, 'deck'],
  ['OpenStudio', 'odp', '~/Presentations', 1_120_330, 'deck'],
  // Audio
  ['Field-Recording', 'mp3', '~/Audio/Sessions', 4_210_880, 'melody'],
  ['piano-take-master', 'wav', '~/Audio/Sessions', 28_210_440, 'melody'],
  ['studio-master-01', 'flac', '~/Audio/Masters', 34_882_110, 'melody'],
  ['voice-memo-19', 'm4a', '~/Audio/Memos', 1_210_440, 'melody'],
  ['interlude-master', 'ogg', '~/Audio/Masters', 2_110_904, 'melody'],
  ['podcast-cut-4', 'aac', '~/Audio/Podcast', 2_884_100, 'melody'],
  // Video
  ['Studio-Reel-04', 'mp4', '~/Movies/Reels', 18_420_112, 'clip'],
  ['camera-take-B', 'mov', '~/Movies/Camera', 42_880_000, 'clip'],
  ['archive-rip', 'mkv', '~/Movies/Archive', 64_200_110, 'clip'],
  ['screen-capture', 'webm', '~/Movies/Screens', 9_810_420, 'clip'],
  ['old-camcorder', 'avi', '~/Movies/Archive', 38_100_200, 'clip'],
  ['store-preview', 'm4v', '~/Movies/Store', 12_300_100, 'clip'],
  // Archives
  ['deliverables-pack', 'zip', '~/Clients/Kobo', 4_820_110, 'archive-mix'],
  ['cold-storage', '7z', '~/Backups', 21_400_900, 'archive-mix'],
  ['press-archive', 'rar', '~/Backups', 16_200_500, 'archive-mix'],
  ['unix-bundle', 'tar', '~/Server/Export', 6_210_944, 'archive-mix'],
  ['logs-2026-04', 'gz', '~/Server/Logs', 840_210, 'notes'],
  // Ebooks
  ['The-Paper-Trail', 'epub', '~/Books/Editions', 840_210, 'ebook'],
  ['paper-trail-kindle', 'mobi', '~/Books/Kindle', 912_440, 'ebook'],
  ['kindle-field-guide', 'azw3', '~/Books/Kindle', 1_010_230, 'ebook'],
  ['pocket-reader', 'fb2', '~/Books/Readers', 412_800, 'ebook'],
  ['Botanical-Plates-01', 'cbz', '~/Books/Comics', 14_820_300, 'swatches'],
  // Subtitles
  ['Printshop-Interview', 'srt', '~/Film/Captions', 18_420, 'subs'],
  ['captions-en', 'vtt', '~/Film/Captions', 21_080, 'subs'],
  ['festival-master', 'ass', '~/Film/Captions', 34_112, 'subs'],
  ['substation-old', 'ssa', '~/Film/Archive', 28_440, 'subs'],
  ['microdvd-cut', 'sub', '~/Film/Archive', 15_800, 'subs'],
];

export const SAMPLE_FILES: SampleFile[] = rawSamples.map(([base, ext, dir, sizeBytes, kind], idx) => ({
  id: `sample-${idx + 1}`,
  name: `${base}.${ext}`,
  ext,
  dir,
  sizeBytes,
  kind,
  family: familyIdFromExt(ext),
}));

export const SAMPLE_MAP: Record<string, SampleFile> = SAMPLE_FILES.reduce((acc, s) => {
  acc[s.id] = s;
  return acc;
}, {} as Record<string, SampleFile>);

// The 24-file "lots of files at once" stress batch with great variety.
export const BATCH_24_IDS: string[] = [
  'sample-1', // IMG_4821.heic
  'sample-3', // swatch-cards.png
  'sample-4', // press-master-proof.tiff
  'sample-5', // mark-beside.svg
  'sample-10', // Field-Notes-Moss.pdf
  'sample-11', // Invoice-0428.pdf
  'sample-15', // herbarium-scan-14.djvu
  'sample-16', // Essay-on-Paper.docx
  'sample-18', // Field-Guide-v2.pages
  'sample-19', // meeting-notes-apr.md
  'sample-20', // chapter-one.tex
  'sample-26', // Q3-Studio-Budget.xlsx
  'sample-28', // Inventory-Count.numbers
  'sample-32', // Pitch-Local-First.pptx
  'sample-33', // Keynote-Launch.key
  'sample-36', // Field-Recording.mp3
  'sample-38', // studio-master-01.flac
  'sample-42', // Studio-Reel-04.mp4
  'sample-44', // archive-rip.mkv
  'sample-48', // deliverables-pack.zip
  'sample-53', // The-Paper-Trail.epub
  'sample-54', // paper-trail-kindle.mobi
  'sample-58', // Printshop-Interview.srt
  'sample-59', // captions-en.vtt
];

// Find a sample by extension for CLI glob matching or Formats quick-try.
export function sampleForExt(ext: string): SampleFile | undefined {
  const clean = ext.replace(/^\./, '').toLowerCase();
  return SAMPLE_FILES.find((s) => s.ext === clean) || SAMPLE_FILES.find((s) => familyIdFromExt(s.ext) === familyIdFromExt(clean));
}
