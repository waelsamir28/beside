import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { IntegrationTab, CliLine } from '../context/AppContext';
import { formatByExt } from '../data/formats';
import { ExtBadge, PaperButton } from '../components/ui';
import { localized } from '../i18n';

import {
  Eye,
  MousePointerClick,
  Terminal,
  Play,
  Plus,
  Trash2,
  FolderSearch,
  HardDrive,
  Check,
  Copy,
  Download,
  Disc,
  FolderDown,
} from 'lucide-react';

const TABS: { id: IntegrationTab; label: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'watch', label: 'Watch folder', sub: 'Automatic on arrival', icon: <Eye className="h-4 w-4" /> },
  { id: 'menu', label: 'Right-click menu', sub: 'Inside your file manager', icon: <MousePointerClick className="h-4 w-4" /> },
  { id: 'cli', label: 'Command line', sub: 'For scripts and power users', icon: <Terminal className="h-4 w-4" /> },
];

export const Integrations: React.FC = () => {
  const { route, navigate, settings } = useApp();
  const tr = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const [tab, setTab] = useState<IntegrationTab>(route.integrationTab || 'watch');

  useEffect(() => {
    if (route.integrationTab) setTab(route.integrationTab);
  }, [route.integrationTab]);

  return (
    <div className="mx-auto max-w-[1400px] px-4 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <span className="mono-label text-accent">04 · {tr('Integrations', 'التكامل')}</span>
          <h1 className="mt-1 font-display text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-6xl">
            {tr('Watch it. Right-click it.', 'راقب المجلدات. واستخدم الزر الأيمن.')}
            <br />
            <em className="font-normal italic text-accent">{tr('Script it.', 'أو شغّل الأوامر.')}</em>
          </h1>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          {tr('Three ways to use Beside without rearranging your day — all connected to the same local conversion engine.', 'ثلاث طرق لاستخدام Beside بسهولة، وكلها متصلة بمحرك التحويل المحلي نفسه.')}
        </p>
      </div>

      {/* Segmented tab bar */}
      <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                navigate('integrations', { integrationTab: t.id });
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                active ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-card text-ink hover:border-ink'
              }`}
            >
              <div className={`rounded-md p-2 ${active ? 'bg-accent text-[#fff8ee]' : 'bg-sand text-accent'}`}>{t.icon}</div>
              <div>
                <div className="text-sm font-semibold">
                  {t.id === 'watch' ? tr('Watch folder', 'مراقبة المجلدات') : t.id === 'menu' ? tr('Right-click menu', 'قائمة الزر الأيمن') : tr('Command line', 'سطر الأوامر')}
                </div>
                <div className={`font-mono text-[10px] ${active ? 'opacity-75' : 'text-muted'}`}>
                  {t.id === 'watch' ? tr('Automatic on arrival', 'تحويل تلقائي عند وصول الملفات') : t.id === 'menu' ? tr('Inside your file manager', 'من مستكشف الملفات') : tr('For scripts and power users', 'للسكربتات والمستخدمين المتقدمين')}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === 'watch' && <WatchPane />}
        {tab === 'menu' && <ContextMenuPane />}
        {tab === 'cli' && <CliPane />}
      </div>
    </div>
  );
};

// -------------------- 1. WATCH FOLDER --------------------
const WatchPane: React.FC = () => {
  const {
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
    jobs,
    downloadJob,
    addRealFiles,
    settings,
  } = useApp();
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const [logFilter, setLogFilter] = useState<'all' | 'done'>('all');

  const watchJobs = jobs.filter((j) => j.fromWatch);
  const shownLogs = watchLog.filter((l) => (logFilter === 'done' ? l.kind !== 'info' : true));

  const commonTargets = ['webp', 'jpg', 'png', 'pdf', 'docx', 'txt', 'xlsx', 'csv', 'mp3', 'wav', 'epub', 'mobi'];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7 space-y-5">
        {/* Master switch */}
        <div className="rounded-xl border border-line-strong bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${watchEnabled ? 'bg-moss animate-ping' : 'bg-line-strong'}`} />
                <span className="font-display text-2xl font-semibold text-ink">
                  {watchEnabled ? t('Watching folders locally', 'مراقبة المجلدات محليًا') : t('Watch mode is paused', 'المراقبة متوقفة')}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {t('Desktop uses OS file events (FSEvents / ReadDirectoryChangesW / inotify). New matching files convert automatically.', 'يستخدم تطبيق سطح المكتب أحداث نظام التشغيل لمراقبة الملفات الجديدة المطابقة وتحويلها تلقائيًا.')}
              </p>
            </div>
            <PaperButton variant={watchEnabled ? 'outline' : 'moss'} onClick={() => setWatchEnabled(!watchEnabled)}>
              {watchEnabled ? t('Pause watch', 'إيقاف المراقبة') : t('Turn watch mode ON', 'تشغيل المراقبة')}
            </PaperButton>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <PaperButton variant="outline" size="sm" onClick={() => triggerWatchArrival()}>
              <Plus className="h-3.5 w-3.5 text-accent" /> {t('Simulate a file arriving now', 'محاكاة وصول ملف الآن')}
            </PaperButton>
            <span className="font-mono text-[11px] text-muted">{t('Conversions from watch rules run with real local codecs — download them on the right.', 'تُحوّل الملفات محليًا حسب القواعد، ويمكن تنزيل النتائج من اليمين.')}</span>
          </div>
        </div>

        {/* Rules */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="mono-label text-muted">{t('Folder rules', 'قواعد المجلدات')} ({watchRules.filter((r) => r.enabled).length} {t('active', 'نشطة')})</span>
            <button
              type="button"
              onClick={() =>
                addWatchRule({
                  label: 'My custom rule',
                  folderLabel: '~/Desktop/Watch Me',
                  pattern: '*.png, *.pdf',
                  targetExt: 'jpg',
                  quality: 85,
                  outputMode: 'beside',
                  enabled: true,
                })
              }
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-accent hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> {t('Add rule', 'إضافة قاعدة')}
            </button>
          </div>

          {watchRules.map((rule) => (
            <div
              key={rule.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
                if (!files.length) return;
                addRealFiles(files, { targetExt: rule.targetExt, autoConvert: true });
              }}
              className={`rounded-xl border p-4 transition ${rule.enabled ? 'border-line-strong bg-card' : 'border-line bg-card/60 opacity-75'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateWatchRule(rule.id, { enabled: !rule.enabled })}
                    className={`h-5 w-5 rounded border flex items-center justify-center ${rule.enabled ? 'border-moss bg-moss text-white' : 'border-line-strong'}`}
                    aria-label={`${t('Enable', 'تفعيل')} ${rule.label}`}
                  >
                    {rule.enabled && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <input
                    value={rule.label}
                    onChange={(e) => updateWatchRule(rule.id, { label: e.target.value })}
                    className="bg-transparent text-sm font-semibold text-ink outline-none focus:underline"
                    aria-label={t('Rule name', 'اسم القاعدة')}
                  />
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] text-muted">
                  <span className="rounded bg-sand px-2 py-0.5">{rule.processedCount} {t('converted', 'تم تحويلها')}</span>
                  <button type="button" onClick={() => removeWatchRule(rule.id)} className="text-muted hover:text-accent" title={t('Delete rule', 'حذف القاعدة')}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-muted">{t('Folder', 'المجلد')}</span>
                  <input
                    value={rule.folderLabel}
                    onChange={(e) => updateWatchRule(rule.id, { folderLabel: e.target.value })}
                    className="h-8 rounded border border-line bg-paper px-2 font-mono text-xs text-ink outline-none focus:border-accent"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-muted">{t('Matches', 'أنماط الملفات')}</span>
                  <input
                    value={rule.pattern}
                    onChange={(e) => updateWatchRule(rule.id, { pattern: e.target.value })}
                    className="h-8 rounded border border-line bg-paper px-2 font-mono text-xs text-ink outline-none focus:border-accent"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-muted">{t('Convert to', 'التحويل إلى')}</span>
                  <select
                    value={rule.targetExt}
                    onChange={(e) => updateWatchRule(rule.id, { targetExt: e.target.value })}
                    className="h-8 rounded border border-line bg-paper px-2 font-mono text-xs font-semibold text-ink outline-none focus:border-accent"
                  >
                    {commonTargets.map((t) => (
                      <option key={t} value={t}>
                        {t.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-muted">{t('Save where', 'مكان الحفظ')}</span>
                  <select
                    value={rule.outputMode}
                    onChange={(e) => updateWatchRule(rule.id, { outputMode: e.target.value as 'beside' | 'subfolder' })}
                    className="h-8 rounded border border-line bg-paper px-2 text-xs text-ink outline-none focus:border-accent"
                  >
                    <option value="beside">{t('Beside original', 'بجوار الملف الأصلي')}</option>
                    <option value="subfolder">{t('Converted/ subfolder', 'مجلد Converted/')}</option>
                  </select>
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <span className="font-mono text-[10px] text-muted">{t('Drop real files on this card to convert via this rule', 'أسقط ملفاتك على هذه البطاقة لتحويلها بهذه القاعدة')}</span>
                <PaperButton variant="outline" size="sm" onClick={() => triggerWatchArrival(rule.folderLabel)}>
                  <Play className="h-3 w-3 text-accent" /> {t('Test rule now', 'اختبار القاعدة')}
                </PaperButton>
              </div>
            </div>
          ))}
        </div>

        {/* Real local folder via File System Access */}
        <div className="rounded-xl border-2 border-ink bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-lg">
              <div className="flex items-center gap-2 font-display text-xl font-semibold text-ink">
                <HardDrive className="h-5 w-5 text-accent" /> {t('Watch a real folder on this computer', 'مراقبة مجلد حقيقي على هذا الجهاز')}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {t('Connect a real local folder (Chrome, Edge, Brave or Arc on desktop). Beside checks locally for new files, converts them on your CPU, and writes the finished files straight into that folder beside the originals.', 'اربط مجلدًا محليًا من متصفح سطح المكتب. سيتحقق Beside من الملفات الجديدة ويحوّلها على جهازك ويحفظ النتائج بجوار الملفات الأصلية.')}
              </p>
            </div>
            <PaperButton variant="primary" onClick={connectRealWatchFolder}>
              <FolderSearch className="h-4 w-4" /> {t('Connect local folder', 'ربط مجلد محلي')}
            </PaperButton>
          </div>

          {realWatchFolders.length > 0 && (
            <div className="mt-4 space-y-2">
              {realWatchFolders.map((rw) => (
                <div key={rw.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-moss/40 bg-moss-soft/30 px-3 py-2.5">
                  <div>
                    <div className="font-mono text-xs font-bold text-moss">● {rw.name}</div>
                    <div className="font-mono text-[10px] text-muted">{t('Polling locally every 2s · writing beside originals', 'تحقق محلي كل ثانيتين · الحفظ بجوار الأصل')}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={rw.targetExt}
                      onChange={(e) => updateRealWatchFolder(rw.name, { targetExt: e.target.value })}
                      className="h-8 rounded border border-line-strong bg-card px-2 font-mono text-xs text-ink"
                    >
                      <option value="auto">{t('Smart default', 'اختيار تلقائي مناسب')}</option>
                      {commonTargets.map((t) => (
                        <option key={t} value={t}>
                          {settings.language === 'ar' ? `إلى .${t}` : `To .${t}`}
                        </option>
                      ))}
                    </select>
                    <PaperButton size="sm" variant="outline" onClick={() => runRealWatchFolderNow(rw.name)}>
                      {t('Convert existing', 'تحويل الملفات الموجودة')}
                    </PaperButton>
                    <button type="button" onClick={() => disconnectRealWatchFolder(rw.name)} className="font-mono text-[11px] text-muted hover:text-accent">
                      {t('Disconnect', 'قطع الاتصال')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right column: log + outputs */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-line-strong bg-[#1B1915] text-[#F3EDE2] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 font-mono text-[11px]">
            <span className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${watchEnabled ? 'bg-[#8DB37C]' : 'bg-[#6D6456]'}`} /> {t('Watch activity log', 'سجل نشاط المراقبة')}
            </span>
            <button type="button" onClick={() => setLogFilter(logFilter === 'all' ? 'done' : 'all')} className="text-[#E05226] hover:underline">
              {logFilter === 'all' ? t('All events', 'كل الأحداث') : t('Saves & skips', 'الحفظ والتخطي')}
            </button>
          </div>
          <div className="h-[420px] space-y-2.5 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed">
            {shownLogs.map((l) => (
              <div key={l.id} className="flex items-start gap-2">
                <span className="shrink-0 text-[#8D8372]">{new Date(l.time).toTimeString().slice(0, 8)}</span>
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${l.kind === 'done' ? 'bg-[#8DB37C]' : l.kind === 'skip' ? 'bg-[#E05226]' : 'bg-[#6D6456]'}`} />
                <span className={l.kind === 'done' ? 'text-[#B4D4A3]' : ''}>{l.message}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-line-strong bg-card p-4">
          <div className="mono-label text-muted mb-3">{t('Watch conversions ready to save', 'تحويلات المراقبة الجاهزة للحفظ')}</div>
          {watchJobs.length === 0 ? (
            <p className="text-xs text-muted">{t('Turn on watch mode or click “Test rule now” — watch results will appear here for download.', 'شغّل وضع المراقبة أو اختبر قاعدة؛ ستظهر النتائج هنا للتنزيل.')}</p>
          ) : (
            <div className="space-y-2">
              {watchJobs.slice(0, 5).map((j) => (
                <div key={j.id} className="flex items-center justify-between gap-2 rounded-md border border-line bg-paper px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ExtBadge ext={j.targetExt} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-ink">
                        {j.status === 'done' ? j.outputs?.[0]?.name || j.sourceName : j.sourceName}
                      </div>
                      <div className="truncate font-mono text-[10px] text-muted">{j.fromWatch}</div>
                    </div>
                  </div>
                  {j.status === 'done' && (
                    <PaperButton size="sm" variant="moss" onClick={() => downloadJob(j)}>
                      {t('Save', 'حفظ')}
                    </PaperButton>
                  )}
                  {j.status === 'working' && <span className="font-mono text-[10px] text-accent">{j.progress}%</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// -------------------- 2. RIGHT-CLICK MENU --------------------
const CM_CHOICES = ['pdf', 'docx', 'odt', 'ott', 'jpg', 'png', 'webp', 'avif', 'gif', 'tiff', 'txt', 'md', 'html', 'epub', 'mobi', 'xlsx', 'ods', 'ots', 'csv', 'pptx', 'odp', 'otp', 'mp3', 'wav', 'mp4', 'zip', 'vtt', 'fb2'];

const ContextMenuPane: React.FC = () => {
  const { contextMenu, updateContextMenu, pushToast, openWheelAt, addSampleJobs, downloadBlob, settings } = useApp();
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const [os, setOs] = useState<'mac' | 'win' | 'linux'>('mac');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const [subOpen, setSubOpen] = useState(false);
  const [deskFiles] = useState([
    { name: 'Field-Notes.pdf', ext: 'pdf', sampleId: 'sample-10' },
    { name: 'Studio-Shot.HEIC', ext: 'heic', sampleId: 'sample-1' },
    { name: 'Essay.docx', ext: 'docx', sampleId: 'sample-16' },
  ]);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [lastUsedLabel, setLastUsedLabel] = useState('PDF');
  const [lastUsedExt, setLastUsedExt] = useState('pdf');
  const padRef = useRef<HTMLDivElement | null>(null);

  const selectedFile = deskFiles[activeFileIdx] || deskFiles[0];

  const togglePinned = (ext: string) => {
    if (contextMenu.pinnedFormats.includes(ext)) {
      updateContextMenu({ pinnedFormats: contextMenu.pinnedFormats.filter((x) => x !== ext) });
    } else {
      if (contextMenu.pinnedFormats.length >= 8) {
        pushToast({ title: 'Up to 8 pinned formats', body: 'Keep the menu crisp — uncheck one first.', tone: 'ink' });
        return;
      }
      updateContextMenu({ pinnedFormats: [...contextMenu.pinnedFormats, ext] });
    }
  };

  const runMenuTarget = (targetExt: string) => {
    setMenuOpen(false);
    setSubOpen(false);
    const label = formatByExt(targetExt)?.label || targetExt.toUpperCase();
    setLastUsedLabel(label);
    setLastUsedExt(targetExt);
    // Pick best sample representing selected mock file
    const sId = selectedFile.sampleId;
    addSampleJobs([sId], { targetExt, autoConvert: true });
    const out = `${selectedFile.name.replace(/\.[^.]+$/, '')}.${targetExt}`;
    pushToast({ title: `${selectedFile.name} → ${label}`, body: `Saving ${out} beside original (run locally in Convert queue).`, tone: 'moss' });
    setTimeout(() => {}, 0);
      };

  const openMenuAt = (x: number, y: number) => {
    setMenuPos({ x: Math.min(window.innerWidth - 270, Math.max(12, x)), y: Math.min(window.innerHeight - 250, Math.max(12, y)) });
    setSubOpen(false);
    setMenuOpen(true);
  };

  const buildWindowsReg = () => {
    const lines = [
      'Windows Registry Editor Version 5.00',
      '',
      '; Beside — Offline right-click menu (saves beside originals, never uploads)',
      '; Generated locally by Beside. Double-click on Windows 10/11 to install.',
      '',
    ];
    contextMenu.pinnedFormats.forEach((ext, idx) => {
      const def = formatByExt(ext);
      const label = def?.label || ext.toUpperCase();
      const key = `HKEY_CURRENT_USER\\Software\\Classes\\*\\shell\\Beside\\shell\\0${idx}_${label}`;
      lines.push(`[${key}]`);
      lines.push(`"MUIVerb"="To ${label}"`);
      lines.push('');
      lines.push(`[${key}\\command]`);
      lines.push(`@="\\"C:\\\\Program Files\\\\Beside\\\\beside.exe\\" \\"%1\\" --to ${ext}"`);
      lines.push('');
    });
    lines.push(`[HKEY_CURRENT_USER\\Software\\Classes\\*\\shell\\Beside]`);
    lines.push(`"MUIVerb"="Convert with Beside"`);
    lines.push(`"SubCommands"=""`);
    lines.push('');
    lines.push(`[HKEY_CURRENT_USER\\Software\\Classes\\Directory\\shell\\Beside]`);
    lines.push(`"MUIVerb"="Convert folder with Beside"`);
    lines.push(`"Icon"="C:\\\\Program Files\\\\Beside\\\\Beside.exe,0"`);
    lines.push('');
    return lines.join('\r\n');
  };

  const linuxScript = `#!/usr/bin/env bash
# Beside for Linux (Nautilus / Nemo Scripts menu)
# Place in ~/.local/share/nautilus/scripts/Beside-Convert
mkdir -p "$HOME/.local/share/nautilus/scripts"
for f in "$@"; do
  beside "$f" --to pdf --out beside
done`;

  const macScript = `# macOS Quick Action (Automator: Files and Folders -> Run Shell Script)
# Pass input: "as arguments" in the shell script field:
for f in "$@"; do
  "/Applications/Beside.app/Contents/MacOS/beside" "$f" --to pdf
done`;

  const menuBoxStyle =
    os === 'mac'
      ? 'rounded-xl bg-[#F7F3EA]/95 shadow-[0_24px_50px_-20px_rgba(0,0,0,0.4)] backdrop-blur'
      : os === 'win'
        ? 'rounded-lg bg-[#FCF9F3] shadow-[0_20px_45px_-22px_rgba(0,0,0,0.45)] ring-1 ring-[#B9AD97]'
        : 'rounded-md bg-[#F8F3E8] shadow-[0_16px_36px_-20px_rgba(0,0,0,0.4)] ring-1 ring-[#A99C86]';

  const MenuMarkup = (
    <div className={`w-[248px] p-1.5 font-sans text-[12px] text-[#1E1C18] ${menuBoxStyle}`}>
      <div className="px-2.5 py-1.5 text-[11px] text-[#6D6456] truncate font-mono border-b border-[#E6DECF] mb-1">
        {selectedFile.name}
      </div>
      <div className="rounded px-2.5 py-1.5 text-[#6D6456]">{t('Open', 'فتح')}</div>
      <div className="rounded px-2.5 py-1.5 text-[#6D6456]">{t('Reveal in folder', 'إظهار في المجلد')}</div>
      <div className="my-1 border-t border-[#E2D8C6]" />

      {contextMenu.showLastUsed && (
        <button
          type="button"
          onClick={() => runMenuTarget(lastUsedExt)}
          className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left hover:bg-[#E05226] hover:text-white"
        >
          <span>{t('Convert to last used', 'التحويل إلى آخر صيغة')} · {lastUsedLabel}</span>
          <span className="font-mono text-[9px] opacity-60">{t('fast', 'سريع')}</span>
        </button>
      )}
      {contextMenu.showWheelItem && (
        <button
          type="button"
          onClick={() => {
            const mp = menuPos;
            setMenuOpen(false);
            openWheelAt(mp.x + 140, mp.y + 60, { sampleIds: [selectedFile.sampleId], label: selectedFile.name, pinned: true });
          }}
          className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left font-medium hover:bg-[#E05226] hover:text-white group"
        >
          <span className="flex items-center gap-1.5">
            <Disc className="h-3.5 w-3.5 text-[#E05226] group-hover:text-white" /> {t('Convert with wheel…', 'التحويل بالدائرة…')}
          </span>
          <span className="font-mono text-[10px] opacity-75">{settings.wheelKey}</span>
        </button>
      )}

      {/* Cascading submenu */}
      <div
        className="relative"
        onMouseEnter={() => setSubOpen(true)}
        onMouseLeave={() => setSubOpen(false)}
      >
        <button
          type="button"
          onClick={() => setSubOpen((s) => !s)}
          className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-left font-semibold ${subOpen ? 'bg-[#E8DFCF]' : ''}`}
        >
          <span>{t('Convert with Beside', 'التحويل باستخدام Beside')}</span>
          <span>▸</span>
        </button>

        {subOpen && (
          <div className="absolute left-full top-0 ml-1 w-[170px] rounded-xl border border-[#CFC4B0] bg-[#FCF9F3] p-1.5 shadow-xl">
            {contextMenu.pinnedFormats.map((ext) => {
              const f = formatByExt(ext);
              return (
                <button
                  key={ext}
                  type="button"
                  onClick={() => runMenuTarget(ext)}
                  className="flex w-full items-center justify-between rounded px-2.5 py-1 text-left font-mono text-xs hover:bg-[#E05226] hover:text-white"
                >
                  <span>.{ext}</span>
                  <span className="text-[10px] opacity-70">{f?.label}</span>
                </button>
              );
            })}
            <div className="mt-1 border-t border-[#E6DECF] px-2.5 pt-1.5 font-mono text-[9px] text-[#6D6456]">{t('Saves beside original', 'الحفظ بجوار الأصل')}</div>
          </div>
        )}
      </div>

      {contextMenu.showSendToWatch && (
        <button type="button" onClick={() => { setMenuOpen(false); pushToast({ title: 'Sent to Watch inbox', body: 'Added to your local watch flow.', tone: 'moss' }); }} className="w-full rounded px-2.5 py-1.5 text-left hover:bg-[#E8DFCF]">
          {t('Send to Watch folder', 'الإرسال إلى مجلد المراقبة')}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Config */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-line-strong bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold text-ink">{t('Customize your menu', 'تخصيص القائمة')}</h2>
              <div className="flex rounded-md border border-line-strong bg-paper p-0.5 text-xs">
                {(
                  [
                    ['mac', 'macOS'],
                    ['win', 'Windows'],
                    ['linux', 'Linux'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setOs(id)}
                    className={`rounded px-2.5 py-1 font-medium ${os === id ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <div className="mono-label mb-2 text-muted">{t('Pinned formats inside “Convert with Beside” (max 8)', 'الصيغ المثبتة في «التحويل باستخدام Beside» (8 كحد أقصى)')}</div>
              <div className="flex flex-wrap gap-1.5">
                {CM_CHOICES.map((ext) => {
                  const on = contextMenu.pinnedFormats.includes(ext);
                  return (
                    <button
                      key={ext}
                      type="button"
                      onClick={() => togglePinned(ext)}
                      className={`btn-tactile rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
                        on ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-muted hover:text-ink'
                      }`}
                    >
                      .{ext}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-line pt-4">
              {(
                [
                  ['showWheelItem', t('Show “Convert with wheel…” (opens wheel at cursor)', 'إظهار «التحويل بالدائرة…» عند المؤشر'), contextMenu.showWheelItem],
                  ['showLastUsed', t('Show one-click “Convert to last used” at top', 'إظهار «التحويل إلى آخر صيغة» أعلى القائمة'), contextMenu.showLastUsed],
                  ['showSendToWatch', t('Show “Send to Watch folder”', 'إظهار «الإرسال إلى مجلد المراقبة»'), contextMenu.showSendToWatch],
                  ['showForFolders', t('Show when right-clicking folders too', 'إظهار الخيار عند النقر بالزر الأيمن على المجلدات'), contextMenu.showForFolders],
                ] as const
              ).map(([key, label, val]) => (
                <label key={key} className="flex cursor-pointer items-center justify-between rounded-md border border-line bg-paper px-3 py-2 text-xs">
                  <span className="text-ink">{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={val}
                    onClick={() => updateContextMenu({ [key]: !val })}
                    className={`relative h-5 w-9 rounded-full transition ${val ? 'bg-moss' : 'bg-line-strong'}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${val ? 'left-4.5' : 'left-0.5'}`} />
                  </button>
                </label>
              ))}
            </div>
          </div>

          {/* Real downloadable scripts */}
          <div className="rounded-xl border border-line-strong bg-card p-5 space-y-3">
            <h3 className="font-display text-xl font-semibold text-ink">{t('Install scripts for your OS', 'تنزيل ملفات التكامل لنظامك')}</h3>
            <p className="text-xs text-muted">
              {t('Download real integration templates that register Beside’s `Convert with Beside` cascade in Explorer or shell scripts for Finder Quick Actions & Nautilus.', 'نزّل قوالب تكامل تضيف قائمة Beside إلى مستكشف ويندوز أو سكربتات لاختصارات Finder وNautilus.')}
            </p>
            <div className="flex flex-wrap gap-2">
              <PaperButton
                variant="outline"
                size="sm"
                onClick={() => downloadBlob(new Blob([buildWindowsReg()], { type: 'text/plain' }), 'beside-context-menu-windows.reg')}
              >
                <Download className="h-3.5 w-3.5 text-accent" /> Windows .reg
              </PaperButton>
              <PaperButton
                variant="outline"
                size="sm"
                onClick={() => downloadBlob(new Blob([linuxScript], { type: 'text/x-shellscript' }), 'beside-nautilus-script.sh')}
              >
                <Download className="h-3.5 w-3.5 text-accent" /> Linux script.sh
              </PaperButton>
              <PaperButton
                variant="outline"
                size="sm"
                onClick={() => downloadBlob(new Blob([macScript], { type: 'text/plain' }), 'beside-macos-quick-action.txt')}
              >
                <Download className="h-3.5 w-3.5 text-accent" /> macOS Quick Action
              </PaperButton>
            </div>
          </div>
        </div>

        {/* Interactive right-click pad */}
        <div className="lg:col-span-6">
          <div
            ref={padRef}
            onContextMenu={(e) => {
              e.preventDefault();
              openMenuAt(e.clientX, e.clientY);
            }}
            onClick={() => setMenuOpen(false)}
            className="relative flex min-h-[520px] flex-col justify-between overflow-hidden rounded-xl border border-line-strong bg-sand/70 p-6 select-none"
          >
            <div className="flex items-center justify-between font-mono text-[11px] text-muted">
              <span>{os === 'mac' ? 'Desktop — Finder' : os === 'win' ? 'Desktop — Explorer' : 'Desktop — Files'}</span>
              <span>{t('Right-click inside this pad!', 'انقر بالزر الأيمن داخل هذه المنطقة!')}</span>
            </div>

            {/* Mock files on desk */}
            <div className="my-10 grid grid-cols-3 gap-4">
              {deskFiles.map((f, i) => {
                const active = activeFileIdx === i;
                return (
                  <button
                    key={f.name}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveFileIdx(i);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setActiveFileIdx(i);
                      openMenuAt(e.clientX, e.clientY);
                    }}
                    className={`flex flex-col items-center rounded-xl border p-4 transition ${
                      active ? 'border-accent bg-card ring-2 ring-accent/30' : 'border-line bg-card/85 hover:bg-card'
                    }`}
                  >
                    <ExtBadge ext={f.ext} size="lg" />
                    <span className="mt-3 text-center font-mono text-[11px] font-semibold text-ink">{f.name}</span>
                    <span className="mt-0.5 font-mono text-[9px] text-muted">{active ? t('Selected', 'محدد') : t('Click to select', 'انقر للتحديد')}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = padRef.current?.getBoundingClientRect();
                  openMenuAt(rect ? rect.left + rect.width * 0.35 : window.innerWidth / 2, rect ? rect.top + 210 : 300);
                }}
                className="btn-tactile inline-flex items-center gap-2 rounded-lg border border-line-strong bg-card px-3 py-2 text-xs font-semibold text-ink"
              >
                <MousePointerClick className="h-4 w-4 text-accent" /> {t('Simulate right-click', 'محاكاة النقر بالزر الأيمن')}
              </button>
              <span className="font-mono text-[10px] text-muted">{t('Pinned formats:', 'الصيغ المثبتة:')} {contextMenu.pinnedFormats.length} / 8</span>
            </div>
          </div>
        </div>
      </div>

      {/* Portal-like fixed context menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-[125]" onClick={() => setMenuOpen(false)} onContextMenu={(e) => { e.preventDefault(); setMenuOpen(false); }}>
          <div className="fixed" style={{ left: menuPos.x, top: menuPos.y }} onClick={(e) => e.stopPropagation()}>
            {MenuMarkup}
          </div>
        </div>
      )}
    </div>
  );
};


// -------------------- 3. COMMAND LINE --------------------
const PRESETS_HELP_TEXT = `--to <fmt> · -q best|85 · --max-size 500kb · --resize 1920 · --pages 1-3,5 · --dpi 300 · --bitrate 320 · --out ./Folder · --subfolder · --preset email|web|print|preview`;

const CliPane: React.FC = () => {
  const { executeCli, navigate, settings } = useApp();
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const [lines, setLines] = useState<{ id: string; cmd?: string; out: CliLine[] }[]>([
    {
      id: 'seed',
      out: [
        { text: t('Beside 2.4 — local command line (interactive)', 'Beside 2.4 — سطر أوامر محلي (تفاعلي)'), tone: 'moss' },
        { text: t('Type help to see flags, or click an example below. Commands here add real jobs to Convert.', 'اكتب help لعرض الخيارات أو انقر مثالًا أدناه. تضيف الأوامر مهامًا إلى صفحة التحويل.') },
      ],
    },
  ]);
  const [cmd, setCmd] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const termRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    termRef.current?.scrollTo({ top: termRef.current.scrollHeight, behavior: 'smooth' });
  }, [lines]);

  const runCmd = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || busy) return;
    setCmdHistory((h) => [trimmed, ...h].slice(0, 40));
    setHistIdx(-1);
    setBusy(true);
    if (trimmed === 'clear') {
      setLines([]);
      setBusy(false);
      return;
    }
    const res = await executeCli(trimmed);
    setLines((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, cmd: trimmed, out: res }]);
    setBusy(false);
  };

  const examples = [
    'beside *.heic --to jpg --preset email',
    'beside *.pdf --to docx --pages 1-3',
    'beside report.txt --to epub --out ./Ebooks',
    'beside *.wav --to mp3 --bitrate 320',
    'beside *.mobi --to epub',
    'beside *.srt --to vtt',
    'beside formats',
    'beside presets',
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-8 space-y-4">
        <div className="overflow-hidden rounded-xl border-2 border-ink bg-[#1B1915] text-[#F3EDE2] shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#24221D] px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono text-xs text-[#F3EDE2]">
              <Terminal className="h-4 w-4 text-[#E05226]" /> beside — zsh — local shell
            </div>
            <button type="button" onClick={() => setLines([])} className="font-mono text-[10px] text-[#A99C86] hover:text-[#F3EDE2]">
              {t('Clear screen', 'مسح الشاشة')}
            </button>
          </div>

          <div ref={termRef} onClick={() => inputRef.current?.focus()} className="h-[440px] cursor-text overflow-y-auto p-4 font-mono text-xs leading-relaxed sm:text-[13px]">
            {lines.map((entry) => (
              <div key={entry.id} className="mb-3">
                {entry.cmd !== undefined && (
                  <div className="mb-1">
                    <span className="font-bold text-[#8DB37C]">beside ~ </span>
                    <span className="text-[#F3EDE2]">{entry.cmd}</span>
                  </div>
                )}
                {entry.out.map((l, i) => (
                  <div
                    key={i}
                    className={
                      l.tone === 'moss'
                        ? 'text-[#9BC88A]'
                        : l.tone === 'accent'
                          ? 'text-[#F27A50]'
                          : l.tone === 'muted'
                            ? 'text-[#9B907E]'
                            : 'text-[#F3EDE2]'
                    }
                  >
                    {l.text}
                  </div>
                ))}
              </div>
            ))}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runCmd(cmd);
                setCmd('');
              }}
              className="flex items-center gap-2"
            >
              <span className="shrink-0 font-bold text-[#8DB37C]">beside ~ </span>
              <input
                ref={inputRef}
                value={cmd}
                onChange={(e) => setCmd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (cmdHistory.length) {
                      const next = histIdx + 1 < cmdHistory.length ? histIdx + 1 : histIdx;
                      setHistIdx(Math.min(next, cmdHistory.length - 1));
                      setCmd(cmdHistory[Math.min(next, cmdHistory.length - 1)]);
                    }
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (histIdx > 0) {
                      setHistIdx(histIdx - 1);
                      setCmd(cmdHistory[histIdx - 1]);
                    } else {
                      setHistIdx(-1);
                      setCmd('');
                    }
                  }
                }}
                placeholder={busy ? t('Working…', 'جارٍ التنفيذ…') : t('Type “help” or beside *.png --to webp', 'اكتب help أو beside *.png --to webp')}
                className="flex-1 bg-transparent text-[#F3EDE2] placeholder:text-[#6D6456] outline-none"
                spellCheck={false}
                autoComplete="off"
              />
            </form>
          </div>
        </div>

        <div>
          <div className="mono-label mb-2 text-muted">{t('Click an example — it runs against real local sample data', 'انقر مثالًا لتشغيله على ملفات محلية تجريبية')}</div>
          <div className="flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => void runCmd(ex)}
                className="btn-tactile rounded-md border border-line-strong bg-card px-2.5 py-1.5 font-mono text-xs text-ink hover:border-accent hover:text-accent"
              >
                {ex}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => navigate('convert')} className="mt-3 inline-flex items-center gap-1 font-mono text-xs font-semibold text-accent hover:underline">
            <FolderDown className="h-3.5 w-3.5" /> {t('Open Convert to download CLI results →', 'افتح صفحة التحويل لتنزيل النتائج →')}
          </button>
        </div>
      </div>

      {/* Install & flags */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-line-strong bg-card p-5 space-y-3">
          <h3 className="font-display text-2xl font-semibold text-ink">{t('Install on desktop', 'التثبيت على سطح المكتب')}</h3>
          <p className="text-xs text-muted">
            {t('Package commands for native Beside builds with bundled offline codecs. (Live conversions above run locally in this browser right now.)', 'أوامر تثبيت نسخة Beside المكتبية بمحركات تحويل محلية. تعمل التحويلات التجريبية أعلاه محليًا في المتصفح.')}
          </p>
          {[
            ['macOS · Homebrew', 'brew install --cask beside'],
            ['Windows · winget', 'winget install Beside.Beside'],
            ['Linux · Flatpak', 'flatpak install flathub studio.beside.Beside'],
          ].map(([label, cmdText]) => (
            <CopyLine key={label} label={label} value={cmdText} />
          ))}
        </div>

        <div className="rounded-xl border border-line-strong bg-card p-5">
          <h3 className="font-display text-xl font-semibold text-ink">{t('Flags cheat sheet', 'مرجع خيارات الأوامر')}</h3>
          <p className="mt-2 font-mono text-[11px] leading-relaxed text-muted">{settings.language === 'ar' ? `الخيارات: ${PRESETS_HELP_TEXT}` : `Flags: ${PRESETS_HELP_TEXT}`}</p>
          <div className="mt-4 space-y-2 border-t border-line pt-3 font-mono text-[11px]">
            {[
              ['--to, -t', t('Target extension (62 supported)', 'امتداد الإخراج (62 صيغة)')],
              ['-q / --quality', t('best, balanced, small, tiny, or 1–100', 'أفضل أو متوازن أو صغير أو 1–100')],
              ['--max-size', t('Cap file size (500kb, 2mb)', 'الحد الأقصى لحجم الملف (500kb، 2mb)')],
              ['--pages', t('all, first, or 1-3,5', 'كل الصفحات أو الأولى أو 1-3،5')],
              ['--out, -o', t('Output folder (default beside file!)', 'مجلد الإخراج (بجوار الملف افتراضيًا)')],
              ['--preset', t('email, web, print, preview', 'بريد إلكتروني أو ويب أو طباعة أو معاينة')],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-2">
                <span className="font-semibold text-accent">{k}</span>
                <span className="text-right text-muted">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const CopyLine: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-lg border border-line bg-paper p-2.5">
      <div className="mono-label text-[9px] text-muted">{label}</div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <code className="truncate font-mono text-xs text-ink">{value}</code>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }).catch(() => {});
          }}
          className="shrink-0 rounded p-1 text-muted hover:bg-sand hover:text-ink"
          aria-label={`Copy ${label} command`}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-moss" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
};
