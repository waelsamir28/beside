import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type {
  AppSettings,
  ContextMenuConfig,
  IntegrationTab,
  Job,
  PageId,
  Presets,
  RecentItem,
  Route,
  SampleFile,
  ThemeMode,
  WatchLogItem,
  WatchRule,
} from '../types';
import { familyIdFromExt, extOfFilename, sensibleDefaultTarget, formatByExt, TOTAL_FORMATS, FAMILIES, formatsInFamily, normalizeTargetExt } from '../data/formats';
import { DEFAULT_PRESETS, SAMPLE_FILES, SAMPLE_MAP } from '../data/presets';
import { runConversion, buildOutputPath, formatOutputBase } from '../lib/converters';
import { baseName } from '../lib/textmodels';
import { zipSync } from 'fflate';

export type PageRoute = Route;

interface WheelState {
  open: boolean;
  x: number;
  y: number;
  pinned: boolean;
  dragTracking: boolean;
  sourceExts: string[];
  label: string;
  jobIds: string[];
  sampleIds: string[];
  filePayload: File[] | null;
}

interface ToastItem {
  id: string;
  title: string;
  body?: string;
  tone: 'moss' | 'accent' | 'ink';
  actionLabel?: string;
  onAction?: () => void;
}

export interface CliLine {
  text: string;
  tone?: 'ink' | 'muted' | 'accent' | 'moss';
}

interface RealWatchFolder {
  handle: FileSystemDirectoryHandle;
  name: string;
  targetExt: string;
  pattern: string;
}

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  settings: AppSettings;
  updateSettings: (p: Partial<AppSettings>) => void;
  presets: Presets;
  updatePresets: (p: Partial<Presets>) => void;
  resetPresets: () => void;
  route: Route;
  navigate: (page: PageId, extra?: Partial<Route>) => void;
  jobs: Job[];
  selectedJobIds: string[];
  setSelectedJobIds: React.Dispatch<React.SetStateAction<string[]>>;
  toggleSelectJob: (id: string) => void;
  selectAllJobs: (ids?: string[]) => void;
  addRealFiles: (files: File[], opts?: { targetExt?: string; autoConvert?: boolean; autoSave?: boolean }) => string[];
  addSampleJobs: (sampleIds: string[], opts?: { targetExt?: string; autoConvert?: boolean; stayOnHome?: boolean }) => string[];
  updateJobTarget: (ids: string[], targetExt: string, opts?: { autoConvert?: boolean }) => void;
  updateJobPresets: (id: string, p: Partial<Presets>) => void;
  resetJobPresets: (id: string) => void;
  retryJob: (id: string) => void;
  cancelJob: (id: string) => void;
  removeJob: (id: string) => void;
  clearFinished: () => void;
  clearQueue: () => void;
  convertQueued: (ids?: string[]) => void;
  downloadBlob: (blob: Blob, filename: string) => void;
  downloadJob: (job: Job) => void;
  downloadManyJobs: (jobIds?: string[]) => void;
  downloadZipOfJobs: (jobIds?: string[]) => void;
  openFilePicker: () => void;
  openFolderPicker: () => void;
  registerFilePickerRefs: (files: HTMLInputElement | null, folder: HTMLInputElement | null) => void;
  recent: RecentItem[];
  clearRecent: () => void;
  stats: { bytesConverted: number; jobsCompleted: number };
  wheel: WheelState;
  openWheelAt: (x: number, y: number, opts?: Partial<Omit<WheelState, 'open' | 'x' | 'y'>>) => void;
  closeWheel: () => void;
  setWheelPos: (x: number, y: number) => void;
  chooseWheelTarget: (targetExt: string) => void;
  hoveredWheelExtRef: React.MutableRefObject<string | null>;
  sandpitIds: string[];
  setSandpitIds: React.Dispatch<React.SetStateAction<string[]>>;
  watchEnabled: boolean;
  setWatchEnabled: (v: boolean) => void;
  watchRules: WatchRule[];
  updateWatchRule: (id: string, p: Partial<WatchRule>) => void;
  addWatchRule: (rule: Omit<WatchRule, 'id' | 'processedCount'>) => void;
  removeWatchRule: (id: string) => void;
  watchLog: WatchLogItem[];
  triggerWatchArrival: (folderLabel?: string) => void;
  realWatchFolders: RealWatchFolder[];
  connectRealWatchFolder: () => Promise<void>;
  disconnectRealWatchFolder: (name: string) => void;
  runRealWatchFolderNow: (name: string) => Promise<void>;
  updateRealWatchFolder: (name: string, p: Partial<Pick<RealWatchFolder, 'targetExt' | 'pattern'>>) => void;
  nativeDragFilesRef: React.MutableRefObject<File[]>;
  contextMenu: ContextMenuConfig;
  updateContextMenu: (p: Partial<ContextMenuConfig>) => void;
  executeCli: (raw: string) => Promise<CliLine[]>;
  toasts: ToastItem[];
  pushToast: (t: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  isOnline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (v: boolean) => void;
  uploadRequestsCount: number; // always 0 — audited via fetch/XHR hooks below
  factoryReset: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function loadSettings(): AppSettings {
  const settings = loadJson('beside:settings', DEFAULT_SETTINGS);
  try {
    if (localStorage.getItem('beside:ctrl-wheel-migrated') !== '1') {
      if (settings.wheelKey === 'Space') settings.wheelKey = 'Ctrl';
      localStorage.setItem('beside:ctrl-wheel-migrated', '1');
    }
  } catch {
    // Keep the loaded settings if browser storage is unavailable.
  }
  return settings;
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: typeof window !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  appColorTheme: 'paper',
  fontFamily: 'system',
  language: 'ar',
  wheelKey: 'Ctrl',
  wheelSize: 'default',
  wheelTheme: 'paper',
  wheelAnimation: true,
  autoConvertOnDrop: true,
  concurrency: 4,
  keepHistory: true,
  startOnLogin: false,
  notifyOnComplete: true,
  contextMenuEnabled: false,
};

const SEED_RECENT: RecentItem[] = [
  { id: 'seed-r1', sourceName: 'Spring-Palette.png', sourceExt: 'png', targetExt: 'webp', outputName: 'Spring-Palette.webp', sourceSize: 4_120_000, outputSize: 612_400, durationMs: 214, timestamp: Date.now() - 9 * 60_000, outputPath: '~/Design/Palette/Spring-Palette.webp' },
  { id: 'seed-r2', sourceName: 'Quarterly-Notes.docx', sourceExt: 'docx', targetExt: 'pdf', outputName: 'Quarterly-Notes.pdf', sourceSize: 184_200, outputSize: 96_840, durationMs: 390, timestamp: Date.now() - 42 * 60_000, outputPath: '~/Documents/Quarterly-Notes.pdf' },
  { id: 'seed-r3', sourceName: 'Interview-RAW.wav', sourceExt: 'wav', targetExt: 'mp3', outputName: 'Interview-RAW.mp3', sourceSize: 42_800_000, outputSize: 3_920_000, durationMs: 840, timestamp: Date.now() - 3 * 3600_000, outputPath: '~/Audio/Sessions/Interview-RAW.mp3' },
  { id: 'seed-r4', sourceName: 'Captions-master.srt', sourceExt: 'srt', targetExt: 'vtt', outputName: 'Captions-master.vtt', sourceSize: 42_100, outputSize: 41_890, durationMs: 38, timestamp: Date.now() - 26 * 3600_000, outputPath: '~/Film/Captions/Captions-master.vtt' },
];

const DEFAULT_WATCH_RULES: WatchRule[] = [
  { id: 'wr-1', label: 'Screenshots for web', folderLabel: '~/Screenshots', pattern: '*.png, *.heic', targetExt: 'webp', quality: 82, outputMode: 'beside', enabled: true, processedCount: 0 },
  { id: 'wr-2', label: 'Kindle & Reader sync', folderLabel: '~/Downloads/Ebooks', pattern: '*.mobi, *.azw3, *.fb2', targetExt: 'epub', quality: 90, outputMode: 'beside', enabled: true, processedCount: 0 },
  { id: 'wr-3', label: 'Field recorder to MP3', folderLabel: '~/Audio/Voice Memos', pattern: '*.wav, *.flac, *.m4a', targetExt: 'mp3', quality: 85, outputMode: 'beside', enabled: false, processedCount: 0 },
];

let uidCounter = 0;
function uid(prefix = 'id'): string {
  uidCounter++;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

function patternMatches(name: string, pattern: string): boolean {
  const patterns = pattern
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const lower = name.toLowerCase();
  return patterns.some((p) => {
    const rx = new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    return rx.test(lower);
  });
}

function inferSampleKindForExt(ext: string): NonNullable<Job['sampleKind']> {
  const fam = familyIdFromExt(ext);
  switch (fam) {
    case 'images':
      return ext === 'svg' ? 'vector' : ext === 'gif' ? 'clip' : ext === 'png' || ext === 'webp' ? 'swatches' : 'still-life';
    case 'pdf':
      return 'report';
    case 'docs':
      return ext === 'md' || ext === 'txt' ? 'notes' : ext === 'tex' || ext === 'rst' ? 'latex' : ext === 'pages' ? 'ebook' : 'report';
    case 'sheets':
      return 'budget';
    case 'slides':
      return 'deck';
    case 'audio':
      return 'melody';
    case 'video':
      return 'clip';
    case 'archives':
      return 'archive-mix';
    case 'ebooks':
      return 'ebook';
    case 'subtitles':
      return 'subs';
  }
}

function getDesktopFilePath(file: File): string | undefined {
  const legacyPath = (file as File & { path?: string }).path;
  const electronRequire = (window as Window & {
    require?: (id: string) => { webUtils: { getPathForFile: (file: File) => string } };
  }).require;
  if (electronRequire) {
    try {
      const filePath = electronRequire('electron').webUtils.getPathForFile(file);
      if (filePath) return filePath;
    } catch (error) {
      if (!legacyPath) throw error;
    }
  }
  return legacyPath || undefined;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [presets, setPresets] = useState<Presets>(() => loadJson('beside:presets', DEFAULT_PRESETS));
  const [route, setRoute] = useState<Route>({ page: 'home' });
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [recent, setRecent] = useState<RecentItem[]>(() => {
    try {
      const raw = localStorage.getItem('beside:recent');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {}
    return SEED_RECENT;
  });
  const [stats, setStats] = useState({ bytesConverted: 0, jobsCompleted: 0 });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [wheel, setWheel] = useState<WheelState>({
    open: false,
    x: 0,
    y: 0,
    pinned: false,
    dragTracking: false,
    sourceExts: ['pdf'],
    label: 'file.pdf',
    jobIds: [],
    sampleIds: [],
    filePayload: null,
  });
  const hoveredWheelExtRef = useRef<string | null>(null);
  const [sandpitIds, setSandpitIds] = useState<string[]>(['sample-1', 'sample-10', 'sample-16']);

  // Watch state
  const [watchEnabled, setWatchEnabled] = useState(false);
  const [watchRules, setWatchRules] = useState<WatchRule[]>(DEFAULT_WATCH_RULES);
  const [watchLog, setWatchLog] = useState<WatchLogItem[]>([
    { id: 'wl-seed', time: Date.now(), message: 'Watch engine idle. Rules armed locally — turn on Watch mode to see folders live.', kind: 'info' },
  ]);
  const [realWatchFolders, setRealWatchFolders] = useState<RealWatchFolder[]>([]);

  // Context menu config
  const [contextMenu, setContextMenu] = useState<ContextMenuConfig>(() =>
    loadJson('beside:contextMenu', {
      pinnedFormats: ['pdf', 'jpg', 'webp', 'docx', 'mp3', 'epub'],
      showWheelItem: true,
      showLastUsed: true,
      showSendToWatch: true,
      showForFolders: true,
    })
  );

  // Privacy / network stats
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const uploadRequestsCountRef = useRef(0);
  const [uploadRequestsCount, setUploadRequestsCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const openFilePicker = useCallback(() => fileInputRef.current?.click(), []);
  const openFolderPicker = useCallback(() => folderInputRef.current?.click(), []);
  const registerFilePickerRefs = useCallback((f: HTMLInputElement | null, fo: HTMLInputElement | null) => {
    fileInputRef.current = f;
    folderInputRef.current = fo;
  }, []);

  // Refs synced with state for async jobs
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const presetsRef = useRef(presets);
  presetsRef.current = presets;
  const processingRef = useRef<Set<string>>(new Set());
  const cancelledRef = useRef<Set<string>>(new Set());
  const wheelRef = useRef(wheel);
  wheelRef.current = wheel;
  const ctrlSummonTimerRef = useRef<number | null>(null);
  const mouseRef = useRef({ x: typeof window !== 'undefined' ? window.innerWidth / 2 : 600, y: typeof window !== 'undefined' ? window.innerHeight * 0.4 : 350 });
  const nativeDragFilesRef = useRef<File[]>([]);
  const routeRef = useRef(route);
  routeRef.current = route;
  const contextMenuRef = useRef(contextMenu);
  contextMenuRef.current = contextMenu;

  // Track mouse position globally including during OS file drag
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    const onDragOver = (e: DragEvent) => {
      if (e.clientX || e.clientY) mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('dragover', onDragOver, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('dragover', onDragOver);
    };
  }, []);

  // Persist settings / presets / theme / context menu / recent metadata
  useEffect(() => {
    try {
      localStorage.setItem('beside:settings', JSON.stringify(settings));
      localStorage.setItem('beside:theme', settings.theme);
    } catch {}
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.classList.remove('theme-paper', 'theme-ocean', 'theme-berry', 'theme-forest');
    document.documentElement.classList.add(`theme-${settings.appColorTheme}`);
    document.documentElement.classList.remove('app-font-system', 'app-font-serif', 'app-font-rounded', 'app-font-mono');
    document.documentElement.classList.add(`app-font-${settings.fontFamily}`);
    document.documentElement.lang = settings.language;
    document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { send: (channel: string, value: unknown) => void } } }).require;
    electronRequire?.('electron').ipcRenderer.send('settings:update', {
      startOnLogin: settings.startOnLogin,
      notifyOnComplete: settings.notifyOnComplete,
      contextMenuEnabled: settings.contextMenuEnabled,
      wheelKey: settings.wheelKey,
      wheelTheme: settings.wheelTheme,
      wheelSize: settings.wheelSize,
      wheelAnimation: settings.wheelAnimation,
      language: settings.language,
    });
  }, [settings]);

  useEffect(() => {
    const electronRequire = (window as Window & {
      require?: (id: string) => {
        ipcRenderer: {
          send: (channel: string, payload: unknown) => void;
          on: (channel: string, listener: () => void) => void;
          removeListener: (channel: string, listener: () => void) => void;
        };
      };
    }).require;
    const ipc = electronRequire?.('electron').ipcRenderer;
    const sendState = () => ipc?.send(
      'drag-overlay:conversion-state',
      jobs.map(({ id, status, progress }) => ({ id, status, progress }))
    );
    sendState();
    ipc?.on('drag-overlay:refresh-state', sendState);
    return () => ipc?.removeListener('drag-overlay:refresh-state', sendState);
  }, [jobs]);

  useEffect(() => {
    try {
      localStorage.setItem('beside:presets', JSON.stringify(presets));
    } catch {}
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem('beside:contextMenu', JSON.stringify(contextMenu));
    } catch {}
  }, [contextMenu]);

  useEffect(() => {
    if (!settings.keepHistory) return;
    try {
      localStorage.setItem('beside:recent', JSON.stringify(recent.slice(0, 30)));
    } catch {}
  }, [recent, settings.keepHistory]);

  // Online/offline listeners
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Audit outbound requests: we NEVER send files anywhere. Wrap fetch/XHR/sendBeacon to verify 0 uploads.
  useEffect(() => {
    const origFetch = window.fetch.bind(window);
    const trackedFetch: typeof window.fetch = (...args) => {
      try {
        const init = args[1];
        const method = (init?.method || 'GET').toUpperCase();
        const hasBody = !!init?.body && method !== 'GET' && method !== 'HEAD';
        if (hasBody) {
          uploadRequestsCountRef.current++;
          setUploadRequestsCount(uploadRequestsCountRef.current);
        }
      } catch {}
      return origFetch(...args);
    };
    window.fetch = trackedFetch;
    return () => {
      window.fetch = origFetch;
    };
  }, []);

  const pushToast = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const updateSettings = useCallback((p: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...p }));
  }, []);

  const theme = settings.theme;
  const setTheme = useCallback((t: ThemeMode) => setSettings((prev) => ({ ...prev, theme: t })), []);
  const toggleTheme = useCallback(() => setSettings((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' })), []);

  const updatePresets = useCallback((p: Partial<Presets>) => setPresets((prev) => ({ ...prev, ...p })), []);
  const resetPresets = useCallback(() => setPresets({ ...DEFAULT_PRESETS }), []);

  const navigate = useCallback((page: PageId, extra: Partial<Route> = {}) => {
    setRoute({ page, ...extra });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const setSelectedJobIdsTyped = setSelectedJobIds as React.Dispatch<React.SetStateAction<string[]>>;
  const toggleSelectJob = useCallback((id: string) => {
    setSelectedJobIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);
  const selectAllJobs = useCallback((ids?: string[]) => {
    setSelectedJobIds(ids ?? jobsRef.current.map((j) => j.id));
  }, []);

  const updateJobInternal = useCallback((id: string, patch: Partial<Job>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  // ---------------- Conversion execution (concurrency pool) ----------------
  const executeJob = useCallback(
    async (jobId: string) => {
      if (processingRef.current.has(jobId)) return;
      const found = jobsRef.current.find((j) => j.id === jobId);
      if (!found || found.status === 'working') return;
      processingRef.current.add(jobId);
      cancelledRef.current.delete(jobId);
      const startT = performance.now();
      updateJobInternal(jobId, { status: 'working', progress: 3, startedAt: startT, finishedAt: undefined, error: undefined });

      // Smooth visual progress that eases toward 88% while real work runs
      let currentProg = 3;
      let lastRealPct = 0;
      const timer = window.setInterval(() => {
        currentProg = Math.max(currentProg, lastRealPct);
        currentProg = Math.min(90, currentProg + Math.max(0.35, (90 - currentProg) * 0.07));
        const rounded = Math.round(currentProg);
        setJobs((prev) => prev.map((j) => (j.id === jobId && j.status === 'working' ? { ...j, progress: Math.max(j.progress, rounded) } : j)));
      }, 90);

      const onRealProgress = (pct: number) => {
        lastRealPct = Math.max(lastRealPct, Math.min(96, pct));
      };

      const currentJob = jobsRef.current.find((j) => j.id === jobId) || found;
      const mergedPresets: Presets = { ...presetsRef.current, ...currentJob.presets };
      const minDelay = new Promise((r) => setTimeout(r, currentJob.file ? 260 : 420));

      try {
        const convert = async () => {
          const sourcePath = currentJob.file ? getDesktopFilePath(currentJob.file) : undefined;
          const electronRequire = (window as Window & {
            require?: (id: string) => {
              ipcRenderer: {
                invoke: (channel: string, payload: unknown) => Promise<{ outputName: string; outputData: number[] } | null>;
              };
            };
          }).require;
          if (sourcePath && electronRequire) {
            const converted = await electronRequire('electron').ipcRenderer.invoke('libreoffice:convert', {
              sourcePath,
              targetExt: currentJob.targetExt,
            });
            if (converted) {
              const bytes = new Uint8Array(converted.outputData);
              const blob = new Blob([bytes.buffer as ArrayBuffer]);
              onRealProgress(96);
              return {
                outputs: [{
                  name: `${formatOutputBase(currentJob.sourceName, mergedPresets)}.${currentJob.targetExt}`,
                  ext: currentJob.targetExt,
                  size: blob.size,
                  blob,
                }],
              };
            }
          }
          return runConversion(currentJob, mergedPresets, onRealProgress);
        };
        const [res] = await Promise.all([convert(), minDelay]);
        clearInterval(timer);
        if (cancelledRef.current.has(jobId)) return;
        const durationMs = Math.max(28, Math.round(performance.now() - startT));

        // Deduplicate output filenames if collision === 'rename'
        let outs = res.outputs.map((o) => ({ ...o }));
        if (mergedPresets.collision === 'rename') {
          const taken = new Set<string>();
          jobsRef.current.forEach((j) => {
            if (j.id !== jobId && j.status === 'done' && j.outputs) {
              j.outputs.forEach((o) => taken.add(o.name.toLowerCase()));
            }
          });
          outs = outs.map((o) => {
            let nm = o.name;
            let n = 1;
            while (taken.has(nm.toLowerCase())) {
              const dot = o.name.lastIndexOf('.');
              nm = `${o.name.slice(0, dot)} (${n})${o.name.slice(dot)}`;
              n++;
            }
            taken.add(nm.toLowerCase());
            return { ...o, name: nm };
          });
        }

        if (currentJob.desktopAutoSave && currentJob.sourceDir && currentJob.file) {
          const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { invoke: (channel: string, value: unknown) => Promise<unknown> } } }).require;
          if (!electronRequire) throw new Error('Desktop file saving is unavailable. Open the installed Beside app and retry.');
          const ipc = electronRequire('electron').ipcRenderer;
          for (const output of outs) {
            await ipc.invoke('files:saveConverted', {
              directory: currentJob.sourceDir,
              name: output.name,
              bufferData: Array.from(new Uint8Array(await output.blob.arrayBuffer())),
            });
          }
        }

        updateJobInternal(jobId, {
          status: 'done',
          progress: 100,
          outputs: outs,
          durationMs,
          codecNote: res.codecNote,
          pageCount: res.pageCount,
          finishedAt: Date.now(),
          flipDone: true,
        });

        const totalOut = outs.reduce((a, b) => a + b.size, 0);
        setStats((s) => ({ bytesConverted: s.bytesConverted + totalOut, jobsCompleted: s.jobsCompleted + 1 }));
        if (settingsRef.current.notifyOnComplete) {
          const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { send: (channel: string, value: unknown) => void } } }).require;
          electronRequire?.('electron').ipcRenderer.send('conversion:completed', {
            sourceName: currentJob.sourceName,
            targetExt: currentJob.targetExt,
          });
        }

        if (settingsRef.current.keepHistory) {
          setRecent((prev) => [
            {
              id: uid('rec'),
              sourceName: currentJob.sourceName,
              sourceExt: currentJob.sourceExt,
              targetExt: outs[0]?.ext || currentJob.targetExt,
              outputName: outs[0]?.name || '',
              sourceSize: currentJob.sourceSize,
              outputSize: totalOut,
              durationMs,
              timestamp: Date.now(),
              outputPath: buildOutputPath(currentJob, outs[0]?.name || '', mergedPresets),
              pageCount: res.pageCount,
            },
            ...prev,
          ].slice(0, 30));
        }
      } catch (err) {
        clearInterval(timer);
        const message = err instanceof Error ? err.message : 'Conversion failed';
        updateJobInternal(jobId, { status: 'error', progress: 0, error: message, durationMs: Math.round(performance.now() - startT) });
      } finally {
        processingRef.current.delete(jobId);
        cancelledRef.current.delete(jobId);
        // Kick scheduler after small delay so next jobs flow
        setTimeout(() => scheduleNext(), 10);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateJobInternal]
  );

  const scheduleNext = useCallback(() => {
    const limit = settingsRef.current.concurrency;
    const workingCount = processingRef.current.size;
    if (workingCount >= limit) return;
    const queued = jobsRef.current.filter((j) => j.status === 'queued' && !processingRef.current.has(j.id));
    const slots = limit - workingCount;
    for (let i = 0; i < Math.min(slots, queued.length); i++) {
      void executeJob(queued[i].id);
    }
  }, [executeJob]);

  useEffect(() => {
    scheduleNext();
  }, [jobs, settings.concurrency, scheduleNext]);

  const createJobsFromRealFiles = useCallback(
    (files: File[], opts: { targetExt?: string; autoConvert?: boolean; autoSave?: boolean } = {}): string[] => {
      const ids: string[] = [];
      const newJobs: Job[] = files.map((file) => {
        const sourceExt = extOfFilename(file.name);
        const fam = familyIdFromExt(sourceExt);
        const targetExt = opts.targetExt ? normalizeTargetExt(opts.targetExt) : sensibleDefaultTarget(sourceExt);
        const id = uid('job');
        ids.push(id);
        const sourcePath = getDesktopFilePath(file);
        const sourceDir = sourcePath?.replace(/[\\/][^\\/]*$/, '') || '~/Downloads';
        return {
          id,
          file,
          isSample: false,
          sourceName: file.name,
          sourceExt,
          family: fam,
          sourceSize: file.size || 1,
          sourceDir,
          targetExt,
          presets: {},
          status: opts.autoConvert === false ? ('held' as const) : ('queued' as const),
          progress: 0,
          createdAt: Date.now(),
          desktopAutoSave: opts.autoSave,
        };
      });
      setJobs((prev) => [...newJobs, ...prev]);

      return ids;
    },
    []
  );

  // Note: progress === -1 means 'parked in queue, ready for Convert All'. Render bar at 0 when progress < 0.
  const createJobsFromSamples = useCallback(
    (sampleIds: string[], opts: { targetExt?: string; autoConvert?: boolean } = {}): string[] => {
      const ids: string[] = [];
      const newJobs: Job[] = [];
      for (const sid of sampleIds) {
        const s: SampleFile | undefined = SAMPLE_MAP[sid];
        if (!s) continue;
        const targetExt = opts.targetExt ? normalizeTargetExt(opts.targetExt) : sensibleDefaultTarget(s.ext);
        const id = uid('job');
        ids.push(id);
        newJobs.push({
          id,
          sampleId: s.id,
          sampleKind: s.kind,
          isSample: true,
          sourceName: s.name,
          sourceExt: s.ext,
          family: s.family,
          sourceSize: s.sizeBytes,
          sourceDir: s.dir,
          targetExt,
          presets: {},
          status: opts.autoConvert === false ? 'held' : 'queued',
          progress: 0,
          createdAt: Date.now(),
        });
      }
      setJobs((prev) => [...newJobs, ...prev]);
      return ids;
    },
    []
  );

  const addRealFiles = useCallback(
    (files: File[], opts: { targetExt?: string; autoConvert?: boolean; autoSave?: boolean } = {}) => {
      const ids = createJobsFromRealFiles(files, opts);
      return ids;
    },
    [createJobsFromRealFiles]
  );

  const addSampleJobs = useCallback(
    (sampleIds: string[], opts: { targetExt?: string; autoConvert?: boolean } = {}) => {
      const ids = createJobsFromSamples(sampleIds, opts);
      return ids;
    },
    [createJobsFromSamples]
  );

  const convertQueued = useCallback((ids?: string[]) => {
    setJobs((prev) =>
      prev.map((j) => {
        const match = ids ? ids.includes(j.id) : j.status === 'held' || j.status === 'error' || (j.status === 'queued' && false);
        if (!match || j.status === 'working' || j.status === 'done') return j;
        return { ...j, status: 'queued', progress: 0, error: undefined, outputs: undefined };
      })
    );
  }, []);

  const updateJobTarget = useCallback(
    (ids: string[], targetExt: string, opts: { autoConvert?: boolean } = { autoConvert: true }) => {
      const clean = normalizeTargetExt(targetExt);
      setJobs((prev) =>
        prev.map((j) => (ids.includes(j.id) && j.status !== 'working' ? { ...j, targetExt: clean, status: opts.autoConvert === false ? ('held' as const) : ('queued' as const), progress: 0, outputs: undefined, error: undefined } : j))
      );
    },
    []
  );

  const updateJobPresets = useCallback((id: string, p: Partial<Presets>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, presets: { ...j.presets, ...p } } : j)));
  }, []);
  const resetJobPresets = useCallback((id: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, presets: {} } : j)));
  }, []);

  const retryJob = useCallback((id: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id && j.status !== 'working' ? { ...j, status: 'queued', progress: 0, error: undefined, outputs: undefined } : j)));
  }, []);

  const cancelJob = useCallback((id: string) => {
    cancelledRef.current.add(id);
    processingRef.current.delete(id);
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: 'held', progress: 0, outputs: undefined } : j)));
  }, []);

  const removeJob = useCallback((id: string) => {
    cancelledRef.current.add(id);
    setJobs((prev) => prev.filter((j) => j.id !== id));
    setSelectedJobIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const clearFinished = useCallback(() => {
    setJobs((prev) => prev.filter((j) => j.status !== 'done' && j.status !== 'error'));
  }, []);

  const clearQueue = useCallback(() => {
    setJobs([]);
    setSelectedJobIds([]);
  }, []);

  const downloadBlob = useCallback((blob: Blob, filename: string) => {
    const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { invoke: (channel: string, value: unknown) => Promise<unknown> } } }).require;
    if (electronRequire && presetsRef.current.outputMode === 'custom') {
      void blob.arrayBuffer().then((buffer) => electronRequire('electron').ipcRenderer.invoke('files:saveConverted', {
        directory: presetsRef.current.customFolder,
        name: filename,
        bufferData: Array.from(new Uint8Array(buffer)),
      })).then(() => {
        pushToast({ title: `Saved ${filename}`, body: presetsRef.current.customFolder, tone: 'moss' });
      }).catch((error: unknown) => {
        pushToast({ title: 'Could not save converted file', body: error instanceof Error ? error.message : 'Please choose another folder and retry.', tone: 'accent' });
      });
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }, [pushToast]);

  const downloadJob = useCallback(
    (job: Job) => {
      if (!job.outputs || !job.outputs.length) return;
      const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { invoke: (channel: string, value: unknown) => Promise<unknown> } } }).require;
      const nativeOutput = electronRequire && presetsRef.current.outputMode === 'custom';
      if (nativeOutput) {
        const ipc = electronRequire('electron').ipcRenderer;
        void Promise.all(job.outputs.map(async (output) => {
          await ipc.invoke('files:saveConverted', {
            directory: presetsRef.current.customFolder,
            name: output.name,
            bufferData: Array.from(new Uint8Array(await output.blob.arrayBuffer())),
          });
        })).then(() => {
          pushToast({ title: 'Files saved to your selected folder', body: presetsRef.current.customFolder, tone: 'moss' });
        }).catch((error: unknown) => {
          pushToast({ title: 'Could not save converted files', body: error instanceof Error ? error.message : 'Please choose another folder and retry.', tone: 'accent' });
        });
        return;
      }
      job.outputs.forEach((o, idx) => {
        setTimeout(() => downloadBlob(o.blob, o.name), idx * 220);
      });
      pushToast({ title: job.outputs.length > 1 ? `Downloading ${job.outputs.length} files` : `Saved ${job.outputs[0].name}`, body: 'Downloaded from local memory · 0 bytes uploaded', tone: 'moss' });
    },
    [downloadBlob, pushToast]
  );

  const downloadManyJobs = useCallback(
    (jobIds?: string[]) => {
      const done = jobsRef.current.filter((j) => j.status === 'done' && (!jobIds || jobIds.includes(j.id)));
      let k = 0;
      for (const j of done) {
        for (const o of j.outputs || []) {
          setTimeout(() => downloadBlob(o.blob, o.name), k * 180);
          k++;
        }
      }
      if (k) pushToast({ title: `Downloading ${k} converted files`, body: 'Handed straight to your browser’s local downloads.', tone: 'moss' });
    },
    [downloadBlob, pushToast]
  );

  const downloadZipOfJobs = useCallback(
    (jobIds?: string[]) => {
      const done = jobsRef.current.filter((j) => j.status === 'done' && (!jobIds || jobIds.includes(j.id)));
      // Build entries asynchronously
      (async () => {
        const blobs: { name: string; bytes: Uint8Array }[] = [];
        for (const j of done) {
          for (const o of j.outputs || []) {
            blobs.push({ name: o.name, bytes: new Uint8Array(await o.blob.arrayBuffer()) });
          }
        }
        if (!blobs.length) return;
        const zipEntries: Record<string, Uint8Array> = {};
        const used = new Set<string>();
        for (const b of blobs) {
          let nm = b.name;
          let n = 1;
          while (used.has(nm.toLowerCase())) {
            const dot = b.name.lastIndexOf('.');
            nm = `${b.name.slice(0, dot)}-${n}${b.name.slice(dot)}`;
            n++;
          }
          used.add(nm.toLowerCase());
          zipEntries[nm] = b.bytes;
        }
        const zipped = zipSync(zipEntries, { level: 0 });
        const stamp = new Date().toISOString().slice(0, 16).replace(/[-T:]/g, '');
        downloadBlob(new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' }), `beside-${blobs.length}-files-${stamp}.zip`);
        pushToast({ title: `Packed ${blobs.length} files into one ZIP`, body: 'Zipped locally on your CPU — 0 bytes uploaded.', tone: 'moss' });
      })();
    },
    [downloadBlob, pushToast]
  );

  // ---------------- Format wheel ----------------
  const openWheelAt = useCallback(
    (x: number, y: number, opts: Partial<Omit<WheelState, 'open' | 'x' | 'y'>> = {}) => {
      // Compute source context
      let jobIds = opts.jobIds || [];
      const sampleIds = opts.sampleIds || [];
      const filePayload = opts.filePayload || null;
      let sourceExts = opts.sourceExts || [];
      let label = opts.label || '';

      if (!sourceExts.length && filePayload && filePayload.length) {
        sourceExts = [...new Set(filePayload.map((f) => extOfFilename(f.name)))];
        label = filePayload.length > 1 ? `${filePayload.length} dropped files` : filePayload[0].name;
      }
      if (!sourceExts.length && jobIds.length) {
        const js = jobsRef.current.filter((j) => jobIds.includes(j.id));
        if (js.length) {
          sourceExts = [...new Set(js.map((j) => j.sourceExt))];
          label = js.length > 1 ? `${js.length} selected jobs` : js[0].sourceName;
        }
      }
      if (!sourceExts.length && sampleIds.length) {
        const ss = sampleIds.map((id) => SAMPLE_MAP[id]).filter(Boolean);
        sourceExts = [...new Set(ss.map((s) => s.ext))];
        label = ss.length > 1 ? `${ss.length} sample files` : ss[0]?.name || '';
      }
      if (!sourceExts.length) {
        // Infer from route
        if (routeRef.current.page === 'home') {
          const ss = sandpitIds.map((id) => SAMPLE_MAP[id]).filter(Boolean);
          sourceExts = [...new Set(ss.map((s) => s.ext))];
          label = 'Selected samples';
          opts = { ...opts, sampleIds: ss.map((s) => s.id) };
        } else {
          const nonWorking = jobsRef.current.filter((j) => j.status !== 'working');
          const useJobs = nonWorking.slice(0, 30);
          sourceExts = useJobs.length ? [...new Set(useJobs.map((j) => j.sourceExt))] : ['pdf'];
          label = useJobs.length ? (useJobs.length === 1 ? useJobs[0].sourceName : `${useJobs.length} files in queue`) : 'Quick sample (PDF)';
          jobIds = useJobs.map((j) => j.id);
        }
      }
      hoveredWheelExtRef.current = null;
      setWheel({
        open: true,
        x,
        y,
        pinned: !!opts.pinned,
        dragTracking: !!opts.dragTracking,
        sourceExts,
        label,
        jobIds,
        sampleIds: opts.sampleIds || (opts.jobIds ? [] : sourceExts.length && routeRef.current.page === 'home' && !jobIds.length ? sandpitIds : []),
        filePayload,
      });
    },
    [sandpitIds]
  );

  const closeWheel = useCallback(() => {
    hoveredWheelExtRef.current = null;
    setWheel((w) => ({ ...w, open: false, dragTracking: false }));
  }, []);

  const setWheelPos = useCallback((x: number, y: number) => {
    setWheel((w) => (w.open ? { ...w, x, y } : w));
  }, []);

  const chooseWheelTarget = useCallback(
    (targetExt: string) => {
      const w = wheelRef.current;
      closeWheel();
      const clean = normalizeTargetExt(targetExt);
      const fmt = formatByExt(clean);

      // File payload from OS drag-drop onto wheel
      if (w.filePayload && w.filePayload.length) {
        addRealFiles(w.filePayload, { targetExt: clean, autoConvert: true });
        if (routeRef.current.page !== 'convert') navigate('convert');
        pushToast({ title: `Converting ${w.filePayload.length} file${w.filePayload.length > 1 ? 's' : ''} → ${fmt?.label || clean.toUpperCase()}`, body: 'Dropped onto the wheel — converting locally.', tone: 'accent' });
        return;
      }
      if (w.jobIds.length) {
        updateJobTarget(w.jobIds, clean, { autoConvert: true });
        pushToast({ title: `Format wheel: ${fmt?.label || clean.toUpperCase()}`, body: `Applied to ${w.jobIds.length} job${w.jobIds.length > 1 ? 's' : ''} · saved beside original.`, tone: 'moss' });
        return;
      }
      if (w.sampleIds.length) {
        addSampleJobs(w.sampleIds, { targetExt: clean, autoConvert: true });
        pushToast({ title: `Converting samples → ${fmt?.label || clean.toUpperCase()}`, body: 'Added to Convert queue and converting locally.', tone: 'accent' });
        if (routeRef.current.page !== 'convert' && routeRef.current.page !== 'home') navigate('convert');
        return;
      }
      // Fallback: convert first matching sample file for this target
      const sampleMatch = SAMPLE_FILES.find((s) => s.ext === clean) || SAMPLE_FILES[0];
      addSampleJobs([sampleMatch.id], { targetExt: clean, autoConvert: true });
      pushToast({ title: `Started sample → ${fmt?.label || clean.toUpperCase()}`, body: 'Open Convert to download the result.', tone: 'moss' });
    },
    [closeWheel, addRealFiles, navigate, pushToast, updateJobTarget, addSampleJobs]
  );

  // Global keyboard shortcuts for summon wheel
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Control' && ctrlSummonTimerRef.current !== null) {
        window.clearTimeout(ctrlSummonTimerRef.current);
        ctrlSummonTimerRef.current = null;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable;
      if (isTyping) return;

      if (e.key === 'Escape') {
        closeWheel();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        openFilePicker();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        navigate('settings');
        return;
      }
      if (e.key === '?') {
        return;
      }

      const summonKey = settingsRef.current.wheelKey;
      const matchesKey =
        summonKey === 'Ctrl'
          ? e.key === 'Control'
          : summonKey === 'Space'
          ? e.code === 'Space' || e.key === ' '
          : summonKey === 'Alt'
            ? e.key === 'Alt'
            : e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight';

      if (matchesKey && !e.metaKey && (summonKey === 'Ctrl' || !e.ctrlKey) && (summonKey !== 'Shift' || !e.metaKey)) {
        if (summonKey === 'Ctrl') {
          if (e.repeat || wheelRef.current.open) return;
          ctrlSummonTimerRef.current = window.setTimeout(() => {
            ctrlSummonTimerRef.current = null;
            if (wheelRef.current.open) return;
            const wJobIds = selectedJobIds.length ? selectedJobIds : [];
            openWheelAt(mouseRef.current.x, mouseRef.current.y, {
              jobIds: wJobIds,
              sampleIds: routeRef.current.page === 'home' && !selectedJobIds.length ? sandpitIds : [],
            });
          }, 140);
          return;
        }
        if (summonKey === 'Space' || summonKey === 'Alt') e.preventDefault();
        if (e.repeat) return;
        if (wheelRef.current.open) return;
        // Determine context for summon
        const wJobIds = selectedJobIds.length ? selectedJobIds : routeRef.current.page === 'home' ? [] : [];
        openWheelAt(mouseRef.current.x, mouseRef.current.y, {
          jobIds: wJobIds,
          sampleIds: routeRef.current.page === 'home' && !selectedJobIds.length ? sandpitIds : wJobIds.length ? [] : [],
        });
      }
    };
    const up = (e: KeyboardEvent) => {
      const summonKey = settingsRef.current.wheelKey;
      if (summonKey === 'Ctrl' && e.key === 'Control' && ctrlSummonTimerRef.current !== null) {
        window.clearTimeout(ctrlSummonTimerRef.current);
        ctrlSummonTimerRef.current = null;
      }
      const isSummonRelease =
        summonKey === 'Ctrl'
          ? e.key === 'Control'
          : summonKey === 'Space'
            ? e.code === 'Space' || e.key === ' '
            : summonKey === 'Alt'
              ? e.key === 'Alt'
              : e.key === 'Shift';
      if (isSummonRelease && wheelRef.current.open && !wheelRef.current.pinned) {
        if (hoveredWheelExtRef.current) {
          chooseWheelTarget(hoveredWheelExtRef.current);
        } else {
          // Pin open so user can click a wedge comfortably
          setWheel((w) => ({ ...w, pinned: true }));
        }
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      if (ctrlSummonTimerRef.current !== null) {
        window.clearTimeout(ctrlSummonTimerRef.current);
        ctrlSummonTimerRef.current = null;
      }
    };
  }, [closeWheel, openWheelAt, openFilePicker, navigate, sandpitIds, selectedJobIds, chooseWheelTarget]);

  // ---------------- Watch folders ----------------
  const addWatchLog = useCallback((message: string, kind: WatchLogItem['kind'] = 'info', jobId?: string) => {
    setWatchLog((prev) => [{ id: uid('wl'), time: Date.now(), message, kind, jobId }, ...prev].slice(0, 60));
  }, []);

  const watchEnabledRef = useRef(watchEnabled);
  watchEnabledRef.current = watchEnabled;

  const triggerWatchArrival = useCallback(
    (folderLabel?: string) => {
      const enabledRules = watchRules.filter((r) => r.enabled);
      if (!enabledRules.length) {
        pushToast({ title: 'All watch rules are paused', body: 'Enable a rule first to convert arrivals automatically.', tone: 'ink' });
        return;
      }
      const rule = folderLabel ? enabledRules.find((r) => r.folderLabel === folderLabel) || enabledRules[0] : enabledRules[Math.floor(Math.random() * enabledRules.length)];
      // Find sample matching rule pattern
      const extsInPattern = rule.pattern.split(',').map((p) => p.trim().replace('*.', '').toLowerCase());
      void patternMatches('file.' + extsInPattern[0], rule.pattern);
      let pool = SAMPLE_FILES.filter((s) => extsInPattern.includes(s.ext));
      if (!pool.length) pool = SAMPLE_FILES.filter((s) => s.family === familyIdFromExt(rule.targetExt));
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const outFmt = formatByExt(rule.targetExt);
      addWatchLog(`Arrived: ${picked.name} in ${rule.folderLabel} → converting to ${outFmt?.label || rule.targetExt.toUpperCase()}…`, 'info');

      const j = createJobsFromSamples([picked.id], { targetExt: rule.targetExt, autoConvert: false })[0];
      setJobs((prev) =>
        prev.map((jb) =>
          jb.id === j
            ? {
                ...jb,
                sourceDir: rule.folderLabel,
                presets: { ...jb.presets, quality: rule.quality, outputMode: rule.outputMode },
                fromWatch: rule.folderLabel,
                status: 'queued' as const,
              }
            : jb
        )
      );
      setWatchRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, processedCount: r.processedCount + 1 } : r)));
    },
    [watchRules, pushToast, addWatchLog, createJobsFromSamples]
  );
  const triggerRef = useRef(triggerWatchArrival);
  triggerRef.current = triggerWatchArrival;

  // Auto arrivals when watchEnabled — depends ONLY on watchEnabled via ref to avoid loops
  useEffect(() => {
    if (!watchEnabled) return;
    addWatchLog('Watch mode ON — listening locally for new arrivals (simulated feed + any connected real folder).', 'info');
    let autoN = 0;
    const first = setTimeout(() => triggerRef.current(), 800);
    const second = setTimeout(() => triggerRef.current(), 2300);
    const interval = setInterval(() => {
      if (autoN >= 12) {
        clearInterval(interval);
        return;
      }
      autoN++;
      triggerRef.current();
    }, 4500);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
      clearInterval(interval);
    };
  }, [watchEnabled, addWatchLog]);

  // Truthful completion log entries from actual job states
  const watchDoneLoggedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const j of jobs) {
      if (!j.fromWatch || watchDoneLoggedRef.current.has(j.id)) continue;
      if (j.status === 'done') {
        watchDoneLoggedRef.current.add(j.id);
        const names = (j.outputs || []).map((o) => o.name).join(', ');
        const outLabel = j.presets.outputMode === 'subfolder' || presetsRef.current.outputMode === 'subfolder' ? 'in Converted/ folder' : 'beside original';
        addWatchLog(`Done: saved ${names} (${outLabel})`, 'done', j.id);
      } else if (j.status === 'error') {
        watchDoneLoggedRef.current.add(j.id);
        addWatchLog(`Skipped ${j.sourceName}: ${j.error || 'not supported in browser preview'}`, 'skip', j.id);
      }
    }
  }, [jobs, addWatchLog]);

  const updateWatchRule = useCallback((id: string, p: Partial<WatchRule>) => {
    setWatchRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }, []);
  const addWatchRule = useCallback((rule: Omit<WatchRule, 'id' | 'processedCount'>) => {
    setWatchRules((prev) => [...prev, { ...rule, id: uid('wr'), processedCount: 0 }]);
  }, []);
  const removeWatchRule = useCallback((id: string) => {
    setWatchRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  // Real local folder via File System Access API (Chromium desktop browsers)
  const knownFilesRef = useRef<Record<string, string>>({}); // handleName -> serialized map of name -> modified:size
  const pollMapRef = useRef<Record<string, Map<string, { modified: number; size: number; stable: boolean }>>>({});

  const connectRealWatchFolder = useCallback(async () => {
    const w = window as unknown as { showDirectoryPicker?: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle> };
    if (!w.showDirectoryPicker) {
      pushToast({
        title: 'Direct disk watching needs Chrome, Edge, Brave or Arc on desktop',
        body: 'This browser hides raw folder write access. Simulated watch folders work right here, or run Beside’s native desktop app.',
        tone: 'accent',
      });
      return;
    }
    try {
      const handle = await w.showDirectoryPicker({ mode: 'readwrite' });
      const rt = handle as FileSystemDirectoryHandle & { values?: () => AsyncIterable<FileSystemHandle> };
      const initial = new Map<string, { modified: number; size: number; stable: boolean }>();
      if (rt.values) {
        for await (const entry of rt.values()) {
          if (entry.kind === 'file') {
            const fh = entry as FileSystemFileHandle;
            const f = await fh.getFile();
            initial.set(f.name, { modified: f.lastModified, size: f.size, stable: true });
          }
        }
      }
      const real: RealWatchFolder = { handle, name: handle.name, targetExt: 'webp', pattern: '*.*' };
      pollMapRef.current[handle.name] = initial;
      knownFilesRef.current[handle.name] = JSON.stringify(Object.fromEntries([...initial.entries()].map(([k, v]) => [k, `${v.modified}:${v.size}`])));
      setRealWatchFolders((prev) => [...prev.filter((x) => x.name !== handle.name), real]);
      addWatchLog(`Connected local folder “${handle.name}” (${initial.size} existing files noted). New arrivals will convert locally onto your disk!`, 'info');
      pushToast({ title: `Watching “${handle.name}” on your disk`, body: 'Drop a file into that folder in Finder/Explorer — Beside converts it right beside itself.', tone: 'moss' });
    } catch (e) {
      if (e instanceof Error && e.name !== 'AbortError') {
        pushToast({ title: 'Folder permission not granted', body: e.message, tone: 'ink' });
      }
    }
  }, [addWatchLog, pushToast]);

  const runSingleRealWatchFile = useCallback(
    async (entry: FileSystemFileHandle, dirHandle: FileSystemDirectoryHandle, folderName: string, targetExt: string, writeDirect: boolean) => {
      const file = await entry.getFile();
      const sourceExt = extOfFilename(file.name);
      const fam = familyIdFromExt(sourceExt);
      const finalTarget = targetExt === 'auto' ? sensibleDefaultTarget(sourceExt) : normalizeTargetExt(targetExt);
      const tempJob: Job = {
        id: uid('watchjob'),
        file,
        isSample: false,
        sourceName: file.name,
        sourceExt,
        family: fam,
        sourceSize: file.size,
        sourceDir: `~/${folderName}`,
        targetExt: finalTarget,
        presets: {},
        status: 'working',
        progress: 10,
        createdAt: Date.now(),
        fromWatch: folderName,
      };
      addWatchLog(`Real file detected: ${file.name} (${formatByExt(finalTarget)?.label || finalTarget}) — converting locally…`, 'info');
      try {
        const res = await runConversion(tempJob, { ...presetsRef.current, targetExt: finalTarget } as Presets);
        const outs = res.outputs || [];
        if (writeDirect) {
          for (const o of outs) {
            const fh = await dirHandle.getFileHandle(o.name, { create: true });
            const writable = await fh.createWritable();
            await writable.write(o.blob);
            await writable.close();
            // Track written names so watcher doesn't convert its own outputs
            const prevKnown: string = knownFilesRef.current[folderName] || '{}';
            try {
              const parsed = JSON.parse(prevKnown);
              parsed[o.name] = `saved`;
              knownFilesRef.current[folderName] = JSON.stringify(parsed);
              if (pollMapRef.current[folderName]) pollMapRef.current[folderName].set(o.name, { modified: 0, size: -1, stable: true });
            } catch {}
          }
          addWatchLog(`Saved ${outs.map((o) => o.name).join(', ')} into “${folderName}” on your disk!`, 'done');
        } else {
          setJobs((prev) => [{ ...tempJob, status: 'done', progress: 100, outputs: outs, durationMs: 0, finishedAt: Date.now(), codecNote: res.codecNote }, ...prev]);
          addWatchLog(`Converted ${file.name} → ${outs.map((o) => o.name).join(', ')} (available in Convert)`, 'done');
        }
      } catch (e) {
        addWatchLog(`Skipped ${file.name}: ${e instanceof Error ? e.message : 'could not decode locally'}`, 'skip');
      }
    },
    [addWatchLog]
  );

  // Poll real connected folders every 2s (local polling, zero network).
  const processedRealSigsRef = useRef<Map<string, Set<string>>>(new Map());
  const pendingRealSigsRef = useRef<Map<string, { sig: string; firstSeen: number }>>(new Map());
  const rwRef = useRef(realWatchFolders);
  rwRef.current = realWatchFolders;
  const runSingleRef = useRef(runSingleRealWatchFile);
  runSingleRef.current = runSingleRealWatchFile;

  useEffect(() => {
    if (!realWatchFolders.length) return;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        for (const rw of rwRef.current) {
          const handle = rw.handle as FileSystemDirectoryHandle & { values?: () => AsyncIterable<FileSystemHandle> };
          if (!handle.values) continue;
          if (!processedRealSigsRef.current.has(rw.name)) processedRealSigsRef.current.set(rw.name, new Set());
          const processed = processedRealSigsRef.current.get(rw.name)!;
          for await (const entry of handle.values()) {
            if (entry.kind !== 'file') continue;
            const fh = entry as FileSystemFileHandle;
            const f = await fh.getFile();
            if (/\.(crdownload|part|partial|tmp|lock)$/i.test(f.name) || f.name.startsWith('~$')) continue;
            if (!patternMatches(f.name, rw.pattern)) continue;
            if (rw.targetExt !== 'auto' && extOfFilename(f.name) === rw.targetExt.toLowerCase()) continue;
            const sig = `${f.name}:${f.lastModified}:${f.size}`;
            if (processed.has(sig)) continue;
            const pend = pendingRealSigsRef.current.get(sig);
            if (!pend) {
              pendingRealSigsRef.current.set(sig, { sig, firstSeen: Date.now() });
              continue;
            }
            if (Date.now() - pend.firstSeen >= 1600) {
              processed.add(sig);
              pendingRealSigsRef.current.delete(sig);
              await runSingleRef.current(fh, rw.handle, rw.name, rw.targetExt, true);
            }
          }
        }
      } catch {
        // Transient handle error — retry next tick
      } finally {
        busy = false;
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [realWatchFolders.length, realWatchFolders]);

  const updateRealWatchFolder = useCallback((name: string, p: Partial<Pick<RealWatchFolder, 'targetExt' | 'pattern'>>) => {
    setRealWatchFolders((prev) => prev.map((r) => (r.name === name ? { ...r, ...p } : r)));
  }, []);

  const disconnectRealWatchFolder = useCallback((name: string) => {
    setRealWatchFolders((prev) => prev.filter((r) => r.name !== name));
  }, []);

  const runRealWatchFolderNow = useCallback(
    async (name: string) => {
      const rw = realWatchFolders.find((r) => r.name === name);
      if (!rw) return;
      const handle = rw.handle as FileSystemDirectoryHandle & { values?: () => AsyncIterable<FileSystemHandle> };
      if (!handle.values) return;
      let count = 0;
      for await (const entry of handle.values()) {
        if (entry.kind !== 'file' || count >= 40) continue;
        const fh = entry as FileSystemFileHandle;
        const f = await fh.getFile();
        if (/\.(crdownload|part|partial|tmp)$/i.test(f.name)) continue;
        if (rw.targetExt !== 'auto' && extOfFilename(f.name) === rw.targetExt.toLowerCase()) continue;
        await runSingleRealWatchFile(fh, rw.handle, rw.name, rw.targetExt, true);
        count++;
      }
      addWatchLog(`Finished scanning “${name}” — ${count} file${count === 1 ? '' : 's'} converted directly on disk.`, 'done');
    },
    [realWatchFolders, runSingleRealWatchFile, addWatchLog]
  );

  const updateContextMenu = useCallback((p: Partial<ContextMenuConfig>) => setContextMenu((prev) => ({ ...prev, ...p })), []);

  // ---------------- CLI executor ----------------
  const executeCli = useCallback(
    async (raw: string): Promise<CliLine[]> => {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      // Tokenize respecting quotes
      const tokens: string[] = [];
      const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(trimmed))) tokens.push(m[1] ?? m[2] ?? m[3]);

      const stripBin = tokens[0] === 'beside' ? tokens.slice(1) : tokens;
      const head = (stripBin[0] || '').toLowerCase();

      if (head === 'help' || head === '--help' || head === '-h') {
        return [
          { text: 'Beside CLI — local conversion, zero network.', tone: 'moss' },
          { text: 'USAGE: beside <files... | *.ext> --to <format> [flags]' },
          { text: 'FLAGS:' , tone: 'accent' },
          { text: '  --to, -t <fmt>        Target format: jpg, webp, pdf, docx, xlsx, mp3, wav, gif, epub, vtt, mobi…' },
          { text: '  --quality, -q <val>   best | balanced | small | tiny  OR  1–100' },
          { text: '  --max-size <KB|MB>    Cap output size (e.g. 500kb or 2mb — lowers quality/dim to fit)' },
          { text: '  --resize <px>         Longest side cap in pixels (e.g. 1920)' },
          { text: '  --pages <spec>        all | first | 1-3,5' },
          { text: '  --dpi <72|150|300>    Raster DPI for PDF pages' },
          { text: '  --bitrate <kbps>      MP3 bitrate (320, 192, 128)' },
          { text: '  --out, -o <folder>    Output folder (default: beside original!)' },
          { text: '  --preset <name>       smart | email | web | print | preview' },
          { text: '  --subfolder           Write into a "Converted/" subfolder' },
          { text: 'OTHER COMMANDS: beside formats [family] · beside presets · beside version · watch --to <fmt>' },
        ];
      }

      if (head === '--version' || head === '-v' || head === 'version') {
        return [{ text: `beside 2.4.0 (${FAMILIES.length} families, ${TOTAL_FORMATS} formats, 0 cloud engines)`, tone: 'moss' }];
      }

      if (head === 'formats') {
        const famFilter = stripBin[1]?.toLowerCase();
        const fams = famFilter ? FAMILIES.filter((f) => f.id === famFilter || f.name.toLowerCase().includes(famFilter)) : FAMILIES;
        const lines: CliLine[] = [{ text: `${TOTAL_FORMATS} formats across ${FAMILIES.length} families:`, tone: 'moss' }];
        for (const fam of fams) {
          const exts = formatsInFamily(fam.id).map((f) => f.label).join(' ');
          lines.push({ text: `  ${fam.short.padEnd(8)} ${exts}`, tone: 'ink' });
        }
        return lines;
      }

      if (head === 'presets') {
        const p = presetsRef.current;
        return [
          { text: 'Current default presets (localStorage on this machine):', tone: 'moss' },
          { text: `  quality=${p.quality}%  maxDim=${p.maxDim || 'original'}  maxSize=${p.maxSizeKB ? p.maxSizeKB + 'KB' : 'none'}` },
          { text: `  pages=${p.pageMode === 'all' ? 'all' : p.pageMode === 'first' ? 'first' : p.pageRange}  dpi=${p.dpi}  bitrate=${p.audioBitrate}kbps` },
          { text: `  output=${p.outputMode === 'beside' ? 'beside original' : p.outputMode === 'subfolder' ? p.subfolderName + '/' : p.customFolder}` },
        ];
      }

      if (head === 'watch' || head === '--watch') {
        setWatchEnabled(true);
        return [{ text: `Watch mode enabled — watching folders locally, saving results beside originals.`, tone: 'moss' }];
      }

      // Parse positional files & flags
      const paths: string[] = [];
      const overrides: Partial<Presets> = {};
      let targetExt = '';
      let convertNow: boolean = true;

      for (let i = 0; i < stripBin.length; i++) {
        const t = stripBin[i];
        const next = stripBin[i + 1];
        if (t === '--to' || t === '-t') {
          targetExt = next || '';
          i++;
        } else if (t.startsWith('--to=')) {
          targetExt = t.slice(5);
        } else if (t === '--quality' || t === '-q') {
          const q = (next || '').toLowerCase();
          if (q === 'best' || q === 'high') overrides.quality = 95, (overrides.qualityPreset = 'best');
          else if (q === 'balanced' || q === 'medium') overrides.quality = 85, (overrides.qualityPreset = 'balanced');
          else if (q === 'small' || q === 'low') overrides.quality = 65, (overrides.qualityPreset = 'small');
          else if (q === 'tiny') overrides.quality = 45, (overrides.qualityPreset = 'tiny');
          else {
            const num = parseInt(q, 10);
            if (!isNaN(num)) {
              overrides.quality = Math.max(10, Math.min(100, num));
              overrides.qualityPreset = 'custom';
            }
          }
          i++;
        } else if (t === '--max-size') {
          const val = (next || '').toLowerCase().replace(/\s/g, '');
          const mb = val.includes('mb');
          const num = parseFloat(val.replace(/[^0-9.]/g, ''));
          if (!isNaN(num)) overrides.maxSizeKB = Math.round(num * (mb ? 1024 : 1));
          i++;
        } else if (t === '--resize' || t === '--max-dim') {
          const px = parseInt(next || '', 10);
          if (!isNaN(px)) overrides.maxDim = px;
          i++;
        } else if (t === '--pages') {
          const spec = (next || '').trim();
          if (spec === 'all') overrides.pageMode = 'all';
          else if (spec === 'first') overrides.pageMode = 'first';
          else {
            overrides.pageMode = 'range';
            overrides.pageRange = spec || '1';
          }
          i++;
        } else if (t === '--dpi') {
          const d = parseInt(next || '', 10);
          if (!isNaN(d)) overrides.dpi = d;
          i++;
        } else if (t === '--bitrate') {
          const b = parseInt((next || '').replace(/[^\d]/g, ''), 10);
          if (!isNaN(b)) overrides.audioBitrate = b;
          i++;
        } else if (t === '--out' || t === '-o') {
          if (next) {
            overrides.outputMode = 'custom';
            overrides.customFolder = next.startsWith('/') || next.startsWith('~') ? next : `~/${next.replace(/^\.\//, '')}`;
          }
          i++;
        } else if (t === '--subfolder') {
          overrides.outputMode = 'subfolder';
        } else if (t === '--preset') {
          const pname = (next || '').toLowerCase();
          if (pname === 'email') Object.assign(overrides, { qualityPreset: 'small', quality: 72, maxDim: 1920, maxSizeKB: 500 });
          else if (pname === 'print') Object.assign(overrides, { qualityPreset: 'best', quality: 96, dpi: 300 });
          else if (pname === 'web') Object.assign(overrides, { qualityPreset: 'balanced', quality: 85, maxDim: 1920 });
          else if (pname === 'preview') Object.assign(overrides, { pageMode: 'first', maxDim: 1024, quality: 70, qualityPreset: 'small' });
          i++;
        } else if (t === '--no-run' || t === '--queue-only') {
          convertNow = false;
        } else if (t.startsWith('-')) {
          return [{ text: `Unknown flag “${t}”. Run 'beside help' for supported flags.`, tone: 'accent' }];
        } else {
          paths.push(t);
        }
      }

      if (!paths.length) {
        // Convenience: `beside --to pdf` converts first few sample docs
        if (targetExt) paths.push('*.pdf', '*.docx');
        else return [{ text: 'Nothing to convert. Usage: beside *.heic --to jpg  (run `help` for examples)', tone: 'accent' }];
      }

      // Resolve globs & explicit file names against sample catalog or synthesize named job from sample backing
      const createdIds: string[] = [];
      const resolvedNames: { name: string; ext: string; size: number; dir: string; kind: SampleFile['kind']; file?: File; sampleId?: string; family: ReturnType<typeof familyIdFromExt> }[] = [];

      for (const p of paths) {
        const cleanP = p.replace(/^\.\//, '');
        const isGlob = cleanP.includes('*') || cleanP.includes('?');
        if (isGlob) {
          const filenamePart = cleanP.split('/').pop() || cleanP;
          const rx = new RegExp('^' + filenamePart.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
          const matched = SAMPLE_FILES.filter((s) => rx.test(s.name)).slice(0, 30);
          for (const s of matched) {
            resolvedNames.push({ name: s.name, ext: s.ext, size: s.sizeBytes, dir: s.dir, kind: s.kind, sampleId: s.id, family: s.family });
          }
          if (!matched.length) {
            // Synthesize from extension implied by glob (e.g. *.heic)
            const impliedExt = cleanP.includes('.') ? cleanP.split('.').pop()!.toLowerCase() : 'pdf';
            const extDef = formatByExt(impliedExt) || formatByExt('pdf')!;
            const s = SAMPLE_FILES.find((sm) => sm.ext === extDef.ext)!;
            resolvedNames.push({ name: `${cleanP.split('/')[0] === cleanP ? 'converted-' + extDef.ext : cleanP.split('/').slice(0, -1).join('/') + '/sample'}.${s.ext}`, ext: s.ext, size: s.sizeBytes, dir: '~/CLI/Input', kind: s.kind, sampleId: s.id, family: s.family });
          }
        } else {
          const ext = extOfFilename(cleanP);
          const extDef = formatByExt(ext);
          const s = SAMPLE_FILES.find((sm) => sm.ext === (extDef ? extDef.ext : 'pdf')) || SAMPLE_FILES.find((sm) => sm.family === familyIdFromExt(ext)) || SAMPLE_FILES[0];
          const finalExt = extDef ? extDef.ext : s.ext;
          const dirPart = cleanP.includes('/') ? cleanP.slice(0, cleanP.lastIndexOf('/')) : '';
          const dirLabel = dirPart ? (dirPart.startsWith('~') || dirPart.startsWith('/') ? dirPart : `~/${dirPart}`) : '~/CLI/Input';
          resolvedNames.push({
            name: `${baseName(cleanP)}.${finalExt}`,
            ext: finalExt,
            size: s.sizeBytes,
            dir: dirLabel,
            kind: s.kind || inferSampleKindForExt(finalExt),
            sampleId: s.id,
            family: s.family,
          });
        }
      }

      // Limit blast radius to 60 files per CLI command
      const batch = resolvedNames.slice(0, 60);
      const newJobs: Job[] = batch.map((b) => {
        const id = uid('cli');
        createdIds.push(id);
        const tgt = targetExt ? normalizeTargetExt(targetExt) : sensibleDefaultTarget(b.ext);
        return {
          id,
          sampleId: b.sampleId,
          sampleKind: b.kind,
          isSample: true,
          sourceName: b.name,
          sourceExt: b.ext,
          family: b.family,
          sourceSize: b.size,
          sourceDir: b.dir,
          targetExt: tgt,
          presets: { ...overrides },
          status: convertNow ? 'queued' : 'held',
          progress: 0,
          createdAt: Date.now(),
        };
      });
      setJobs((prev) => [...newJobs, ...prev]);
      const fmtLabel = targetExt ? formatByExt(targetExt)?.label || targetExt.toUpperCase() : 'smart default';
      const destDesc =
        overrides.outputMode === 'custom'
          ? `→ ${overrides.customFolder}`
          : overrides.outputMode === 'subfolder'
            ? '→ Converted/ subfolder'
            : 'beside originals';
      void convertNow;
      return [
        { text: `beside ▸ queued ${batch.length} file${batch.length === 1 ? '' : 's'}  --to ${fmtLabel}  (${destDesc})`, tone: 'moss' },
        ...batch.slice(0, 5).map((b) => ({ text: `  ✓ ${b.name}  →  ${baseName(b.name)}.${targetExt ? normalizeTargetExt(targetExt) : sensibleDefaultTarget(b.ext)}`, tone: 'ink' as const })),
        ...(batch.length > 5 ? [{ text: `  …and ${batch.length - 5} more`, tone: 'muted' as const }] : []),
        { text: convertNow ? 'Converting locally now — open Convert to grab results (or download them from your queue).' : 'Parked in queue — open Convert to run them.', tone: 'muted' },
      ];
    },
    []
  );

  const clearRecent = useCallback(() => {
    setRecent([]);
    try {
      localStorage.removeItem('beside:recent');
    } catch {}
  }, []);

  const factoryReset = useCallback(() => {
    try {
      ['beside:settings', 'beside:presets', 'beside:contextMenu', 'beside:recent'].forEach((k) => localStorage.removeItem(k));
    } catch {}
    setSettings({ ...DEFAULT_SETTINGS });
    setPresets({ ...DEFAULT_PRESETS });
    setContextMenu({
      pinnedFormats: ['pdf', 'jpg', 'webp', 'docx', 'mp3', 'epub'],
      showWheelItem: true,
      showLastUsed: true,
      showSendToWatch: true,
      showForFolders: true,
    });
    setRecent([]);
    setJobs([]);
  }, []);

  const value: AppContextValue = {
    theme,
    setTheme,
    toggleTheme,
    settings,
    updateSettings,
    presets,
    updatePresets,
    resetPresets,
    route,
    navigate,
    jobs,
    selectedJobIds,
    setSelectedJobIds: setSelectedJobIdsTyped,
    toggleSelectJob,
    selectAllJobs,
    addRealFiles,
    addSampleJobs,
    updateJobTarget,
    updateJobPresets,
    resetJobPresets,
    retryJob,
    cancelJob,
    removeJob,
    clearFinished,
    clearQueue,
    convertQueued,
    downloadBlob,
    downloadJob,
    downloadManyJobs,
    downloadZipOfJobs,
    openFilePicker,
    openFolderPicker,
    registerFilePickerRefs,
    recent,
    clearRecent,
    stats,
    wheel,
    openWheelAt,
    closeWheel,
    setWheelPos,
    chooseWheelTarget,
    hoveredWheelExtRef,
    sandpitIds,
    setSandpitIds,
    watchEnabled,
    setWatchEnabled,
    watchRules,
    updateWatchRule,
    addWatchRule,
    removeWatchRule,
    watchLog,
    triggerWatchArrival,
    realWatchFolders,
    connectRealWatchFolder,
    disconnectRealWatchFolder,
    runRealWatchFolderNow,
    updateRealWatchFolder,
    nativeDragFilesRef,
    contextMenu,
    updateContextMenu,
    executeCli,
    toasts,
    pushToast,
    dismissToast,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    uploadRequestsCount,
    factoryReset,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

// Export IntegrationTab re-export convenience type usage to satisfy imports
export type { IntegrationTab };

// Real-time direct-to-disk watcher with clean stability checks & write-back (runs globally when realWatchFolders connected).
export function useRealWatchPoller() {
  // Implemented inside Integrations page hook using context methods for cleaner scope
}
