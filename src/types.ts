import type { FamilyId } from './data/formats';

export type ThemeMode = 'light' | 'dark';
export type LanguageMode = 'en' | 'ar';
export type WheelTheme = 'paper' | 'ocean' | 'berry';
export type AppColorTheme = 'paper' | 'ocean' | 'berry' | 'forest';
export type FontFamily = 'system' | 'serif' | 'rounded' | 'mono';

export type PageId = 'home' | 'convert' | 'formats' | 'integrations' | 'privacy' | 'guide' | 'settings';

export type IntegrationTab = 'watch' | 'menu' | 'cli';

export type Route = {
  page: PageId;
  integrationTab?: IntegrationTab;
  preselectTarget?: string;
  preselectSamples?: string[];
};

export type OutputMode = 'beside' | 'subfolder' | 'custom';

export interface Presets {
  qualityPreset: 'best' | 'balanced' | 'small' | 'tiny' | 'custom';
  quality: number; // 10 - 100
  maxDim: number; // 0 = original
  maxSizeKB: number; // 0 = no cap
  pageMode: 'all' | 'range' | 'first';
  pageRange: string; // e.g. "1-3, 5"
  dpi: number; // 72, 150, 300
  sheetMode: 'all' | 'first';
  audioBitrate: number; // kbps
  sampleRate: number; // Hz
  subShiftMs: number; // ms offset for subtitles
  archiveLevel: number; // 0 store .. 9 best
  outputMode: OutputMode;
  subfolderName: string;
  customFolder: string;
  nameTemplate: 'clean' | 'dash' | 'tag';
  nameSuffix: string;
  collision: 'rename' | 'overwrite' | 'skip';
  stripMetadata: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  appColorTheme: AppColorTheme;
  fontFamily: FontFamily;
  language: LanguageMode;
  wheelKey: 'Ctrl' | 'Space' | 'Alt' | 'Shift';
  wheelSize: 'compact' | 'default' | 'large';
  wheelTheme: WheelTheme;
  wheelAnimation: boolean;
  autoConvertOnDrop: boolean;
  concurrency: number;
  keepHistory: boolean;
  startOnLogin: boolean;
  notifyOnComplete: boolean;
  contextMenuEnabled: boolean;
}

export interface OutputFile {
  name: string;
  ext: string;
  size: number;
  blob: Blob;
}

export type JobStatus = 'queued' | 'held' | 'working' | 'done' | 'error';

export interface Job {
  id: string;
  file?: File; // Real file dropped by user (never leaves memory)
  sampleId?: string; // Built-in sample file id
  sampleKind?: SampleKind;
  isSample: boolean;
  sourceName: string;
  sourceExt: string;
  family: FamilyId;
  sourceSize: number;
  sourceDir: string; // Display path e.g. ~/Documents/Field Notes
  targetExt: string;
  presets: Partial<Presets>; // Per-item overrides
  status: JobStatus;
  progress: number;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  durationMs?: number;
  outputs?: OutputFile[];
  codecNote?: string;
  pageCount?: number;
  error?: string;
  flipDone?: boolean;
  savedToDisk?: boolean;
  desktopAutoSave?: boolean;
  fromWatch?: string;
}

export type SampleKind =
  | 'still-life'
  | 'swatches'
  | 'report'
  | 'invoice'
  | 'budget'
  | 'deck'
  | 'ebook'
  | 'subs'
  | 'melody'
  | 'spoken'
  | 'clip'
  | 'archive-mix'
  | 'notes'
  | 'latex'
  | 'vector';

export interface SampleFile {
  id: string;
  name: string;
  ext: string;
  dir: string;
  sizeBytes: number;
  kind: SampleKind;
  family: FamilyId;
}

export interface RecentItem {
  id: string;
  sourceName: string;
  sourceExt: string;
  targetExt: string;
  outputName: string;
  sourceSize: number;
  outputSize: number;
  durationMs: number;
  timestamp: number;
  outputPath: string;
  pageCount?: number;
}

export interface WatchRule {
  id: string;
  label: string;
  folderLabel: string;
  pattern: string; // e.g. "*.png, *.heic"
  targetExt: string;
  quality: number;
  outputMode: OutputMode;
  enabled: boolean;
  isReal?: boolean;
  processedCount: number;
}

export interface WatchLogItem {
  id: string;
  time: number;
  message: string;
  kind: 'info' | 'done' | 'skip';
  jobId?: string;
}

export interface ContextMenuConfig {
  pinnedFormats: string[];
  showWheelItem: boolean;
  showLastUsed: boolean;
  showSendToWatch: boolean;
  showForFolders: boolean;
}

export interface ConvertInput {
  job: Job;
  file?: File;
  presets: Presets;
}

export interface ConvertResult {
  outputs: OutputFile[];
  pageCount?: number;
  codecNote?: string;
  suggestedExt?: string;
}
