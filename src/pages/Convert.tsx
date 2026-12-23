import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { BATCH_24_IDS, PRESET_PROFILES, SAMPLE_FILES } from '../data/presets';
import { wheelTargetsFor } from '../data/formats';
import type { Job } from '../types';
import PresetsPanel, { PresetSummaryChips, inputCls } from '../components/PresetsPanel';
import { JobRow } from '../components/JobRow';
import { ExtBadge, PaperButton } from '../components/ui';
import { formatBytes } from '../utils/format';
import { localized } from '../i18n';
import {
  UploadCloud,
  FolderOpen,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Archive,
  Download,
  Trash2,
  Play,
  Terminal,
  Disc,
  CheckSquare,
  Square,
  Layers,
} from 'lucide-react';

export const Convert: React.FC = () => {
  const {
    jobs,
    selectedJobIds,
    setSelectedJobIds,
    addRealFiles,
    addSampleJobs,
    openFilePicker,
    openFolderPicker,
    presets,
    updatePresets,
    resetPresets,
    settings,
    updateSettings,
    convertQueued,
    updateJobTarget,
    clearFinished,
    clearQueue,
    downloadManyJobs,
    downloadZipOfJobs,
    openWheelAt,
    route,
    executeCli,
    pushToast,
  } = useApp();
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);

  const [presetsOpen, setPresetsOpen] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'error'>('all');
  const [stickyTarget, setStickyTarget] = useState<string | null>(route.preselectTarget || null);
  const [cliInput, setCliInput] = useState('');
  const [cliOpen, setCliOpen] = useState(false);
  const [cliNote, setCliNote] = useState<string | null>(null);
  const [localDrag, setLocalDrag] = useState(false);

  useEffect(() => {
    if (route.preselectTarget) {
      setStickyTarget(route.preselectTarget);
    }
  }, [route.preselectTarget]);

  const doneJobs = useMemo(() => jobs.filter((j) => j.status === 'done'), [jobs]);
  const workingJobs = useMemo(() => jobs.filter((j) => j.status === 'working'), [jobs]);
  const queuedJobs = useMemo(() => jobs.filter((j) => j.status === 'queued' || j.status === 'held'), [jobs]);
  const errJobs = useMemo(() => jobs.filter((j) => j.status === 'error'), [jobs]);

  const totalDoneBytes = doneJobs.reduce((a, j) => a + (j.outputs?.reduce((s, o) => s + o.size, 0) || 0), 0);
  const overallPct = jobs.length ? Math.round((doneJobs.length / jobs.length) * 100) : 0;

  const filtered = useMemo(() => {
    if (filter === 'active') return jobs.filter((j) => j.status === 'working' || j.status === 'queued' || j.status === 'held');
    if (filter === 'done') return jobs.filter((j) => j.status === 'done');
    if (filter === 'error') return jobs.filter((j) => j.status === 'error');
    return jobs;
  }, [jobs, filter]);

  const onDropLocal = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setLocalDrag(false);
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (!files.length) return;
    addRealFiles(files, { targetExt: stickyTarget || undefined, autoConvert: settings.autoConvertOnDrop });
    if (!settings.autoConvertOnDrop) {
      pushToast({ title: `Parked ${files.length} files in queue`, body: 'Auto-convert is off — press “Convert all” when presets are set.', tone: 'ink' });
    }
  };

  const SAMPLE_FOR_TARGET: Record<string, string> = {
    jpg: 'sample-3', png: 'sample-2', webp: 'sample-2', pdf: 'sample-16', docx: 'sample-10',
    xlsx: 'sample-29', pptx: 'sample-19', mp3: 'sample-38', epub: 'sample-16', mobi: 'sample-53',
    vtt: 'sample-58', zip: 'sample-3',
  };
  const runTargetOnSelected = (ext: string) => {
    if (selectedJobIds.length) {
      updateJobTarget(selectedJobIds, ext, { autoConvert: true });
      pushToast({ title: `Converting ${selectedJobIds.length} selected → ${ext.toUpperCase()}`, body: 'Originals stay untouched.', tone: 'accent' });
      return;
    }
    const heldIds = jobs.filter((j) => j.status === 'held').map((j) => j.id);
    if (heldIds.length) {
      updateJobTarget(heldIds, ext, { autoConvert: true });
      pushToast({ title: `Converting ${heldIds.length} ready jobs → ${ext.toUpperCase()}`, body: 'Using global presets.', tone: 'accent' });
      return;
    }
    const sid = SAMPLE_FOR_TARGET[ext] || 'sample-10';
    addSampleJobs([sid], { targetExt: ext, autoConvert: true });
    pushToast({ title: `Sample converting to ${ext.toUpperCase()}`, body: 'Select any queue rows first to apply a target to them.', tone: 'moss' });
  };

  const runMiniCli = async (raw: string) => {
    if (!raw.trim()) return;
    const lines = await executeCli(raw);
    const summary = lines.map((l) => l.text).slice(-2).join(' ');
    setCliNote(summary);
    setCliInput('');
  };

  const primarySampleTargetFor = (ext: string) => wheelTargetsFor(ext).slice(0, 6);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <span className="mono-label text-accent">02 · {t('The conversion bench', 'مساحة تحويل الملفات')}</span>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{t('Convert lots at once.', 'حوّل ملفات كثيرة دفعة واحدة.')}</h1>
          <p className="mt-2 text-sm text-muted">
            {t('Presets cover quality, dimensions, size caps, page ranges and save folders — and any row can override its own.', 'تتحكم الإعدادات المسبقة في الجودة والأبعاد وحجم الملف والصفحات ومجلد الحفظ، ويمكن تخصيص كل ملف على حدة.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PaperButton variant="outline" onClick={openFolderPicker}>
            <FolderOpen className="h-4 w-4" /> {t('Folder', 'مجلد')}
          </PaperButton>
          <PaperButton variant="primary" onClick={openFilePicker}>
            <UploadCloud className="h-4 w-4" /> Choose files
          </PaperButton>
        </div>
      </div>

      {/* Drop strip + quick targets */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setLocalDrag(true);
          }}
          onDragLeave={() => setLocalDrag(false)}
          onDrop={onDropLocal}
          className={`rounded-xl border-2 border-dashed p-5 transition lg:col-span-5 ${
            localDrag ? 'border-accent bg-accent-soft/50' : 'border-line-strong bg-card hover:border-accent'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-display text-2xl font-semibold text-ink">{t('Drop files here', 'أسقط الملفات هنا')}</div>
              <p className="mt-1 text-xs text-muted">
                {t('Or hold', 'أو اضغط مطولًا على')} <kbd className="kbd mx-0.5">{settings.wheelKey}</kbd> {t('while dropping to use the wheel. Everything stays on this device.', 'أثناء السحب لاستخدام الدائرة. تظل ملفاتك على هذا الجهاز.')}
              </p>
            </div>
            <div className="rounded-lg bg-sand p-2.5 text-accent">
              <UploadCloud className="h-6 w-6" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addSampleJobs(BATCH_24_IDS, { autoConvert: true })}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-xs font-semibold text-paper hover:opacity-90"
            >
              <Layers className="h-3.5 w-3.5 text-accent" /> {t('Load 24-file sample batch', 'تحميل 24 ملفًا تجريبيًا')}
            </button>
            <button
              type="button"
              onClick={() => addSampleJobs(SAMPLE_FILES.slice(0, 12).map((s) => s.id), { autoConvert: true })}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-paper px-2.5 py-2 text-xs font-medium text-ink hover:border-ink"
            >
              <Sparkles className="h-3.5 w-3.5 text-accent" /> {t('12 samples', '12 ملفًا تجريبيًا')}
            </button>
          </div>

          <label className="mt-4 flex cursor-pointer items-center justify-between rounded-md bg-paper px-3 py-2 text-xs">
            <span className="font-medium text-ink">{t('Auto-convert on drop', 'التحويل تلقائيًا عند الإسقاط')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoConvertOnDrop}
              onClick={(e) => {
                e.stopPropagation();
                updateSettings({ autoConvertOnDrop: !settings.autoConvertOnDrop });
              }}
              className={`relative h-5 w-9 rounded-full transition ${settings.autoConvertOnDrop ? 'bg-moss' : 'bg-line-strong'}`}
            >
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${settings.autoConvertOnDrop ? 'left-4.5' : 'left-0.5'}`} />
            </button>
          </label>
        </div>

        {/* Quick target + format family shortcuts */}
        <div className="rounded-xl border border-line-strong bg-card p-5 lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="mono-label text-muted">{t('Direct files to a target', 'اختيار صيغة الإخراج')}</span>
            <span className="font-mono text-[10px] text-muted">
              {t('Click to convert', 'انقر للتحويل')} {selectedJobIds.length ? `${selectedJobIds.length} ${t('selected', 'محدد')}` : t('a sample', 'ملف تجريبي')}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['pdf', 'docx', 'jpg', 'png', 'webp', 'xlsx', 'pptx', 'mp3', 'epub', 'mobi', 'vtt', 'zip'].map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => runTargetOnSelected(ext)}
                title={`Convert selected jobs (or a sample) to .${ext.toUpperCase()}`}
                className="btn-tactile rounded-md border border-line-strong bg-paper px-2.5 py-1.5 font-mono text-xs font-semibold text-ink hover:border-accent hover:text-accent"
              >
                .{ext}
              </button>
            ))}
            <button
              type="button"
              onClick={(e) => {
                const sel = selectedJobIds.length ? selectedJobIds : jobs.slice(0, 12).map((j) => j.id);
                openWheelAt(e.clientX, e.clientY, { jobIds: sel, sampleIds: [] });
              }}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1.5 font-mono text-xs font-semibold text-[#fff8ee]"
            >
              <Disc className="h-3.5 w-3.5" /> Wheel…
            </button>
          </div>

          {/* Family quick-starts with wheel targets */}
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
            {[
              { label: 'Images', sampleExt: 'heic' },
              { label: 'PDFs & Word', sampleExt: 'pdf' },
              { label: 'Subtitles & eBooks', sampleExt: 'srt' },
            ].map((g) => {
              const sampleForExt = SAMPLE_FILES.find((s) => s.ext === g.sampleExt)!;
              const targets = primarySampleTargetFor(g.sampleExt).slice(0, 4);
              return (
                <div key={g.label} className="rounded-md border border-line bg-paper p-2.5">
                  <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">{g.label}</div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => addSampleJobs([sampleForExt.id], { autoConvert: true })}
                      className="rounded border border-line bg-card px-1.5 py-0.5 font-mono text-[10px] text-ink hover:border-ink"
                      title={`Add a sample ${g.sampleExt.toUpperCase()} and convert with defaults`}
                    >
                      +{g.sampleExt}
                    </button>
                    {targets.map((t) => (
                      <button
                        key={t.ext}
                        type="button"
                        onClick={() => addSampleJobs([sampleForExt.id], { targetExt: t.ext, autoConvert: true })}
                        className="rounded border border-line bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent-deep hover:bg-accent hover:text-[#fff8ee]"
                        title={`Convert sample ${sampleForExt.name} → ${t.label}`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Presets block */}
      <div className="mt-6 overflow-hidden rounded-xl border border-line-strong bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-sand/40 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setPresetsOpen((s) => !s)} className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
              {presetsOpen ? <ChevronUp className="h-4 w-4 text-accent" /> : <ChevronDown className="h-4 w-4 text-accent" />}
              Presets &amp; save location
            </button>
            {!presetsOpen && <PresetSummaryChips p={presets} />}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mono-label mr-1 hidden text-muted sm:inline">{t('Recipes:', 'إعدادات جاهزة:')}</span>
            {PRESET_PROFILES.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => {
                  updatePresets(pr.apply);
                  pushToast({ title: `Preset: ${pr.name}`, body: pr.tagline, tone: 'ink' });
                }}
                title={pr.tagline}
                className="btn-tactile rounded-md border border-line bg-card px-2 py-1 text-[11px] font-medium text-ink hover:border-accent hover:text-accent"
              >
                {pr.name}
              </button>
            ))}
          </div>
        </div>
        {presetsOpen && <PresetsPanel values={presets} onChange={updatePresets} onReset={resetPresets} previewTargetExt={jobs[0]?.targetExt || 'docx'} />}
      </div>

      {/* Mini CLI bar */}
      <div className="mt-4 rounded-xl border border-line bg-card">
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
          <button type="button" onClick={() => setCliOpen((s) => !s)} className="flex items-center gap-2 font-mono text-xs font-semibold text-ink hover:text-accent">
            <Terminal className="h-3.5 w-3.5 text-accent" /> {t('Quick command line', 'سطر أوامر سريع')}
            <span className="text-muted">{cliOpen ? '▲' : '▼'}</span>
          </button>
          <div className="ml-auto flex flex-wrap gap-2 font-mono text-[10px]">
            <button type="button" onClick={() => runMiniCli('beside *.heic --to jpg --preset email')} className="rounded bg-sand px-2 py-1 text-ink hover:bg-accent-soft">
              beside *.heic --to jpg
            </button>
            <button type="button" onClick={() => runMiniCli('beside *.pdf --to docx --pages 1-2')} className="rounded bg-sand px-2 py-1 text-ink hover:bg-accent-soft">
              PDF → DOCX (pages 1–2)
            </button>
          </div>
        </div>
        {cliOpen && (
          <div className="border-t border-line p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runMiniCli(cliInput);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="font-mono text-xs font-bold text-moss">beside $</span>
              <input
                value={cliInput}
                onChange={(e) => setCliInput(e.target.value)}
                placeholder={t('*.flac --to mp3 --bitrate 320 (or type help)', '*.flac --to mp3 --bitrate 320 (أو اكتب help)')}
                className={`${inputCls} min-w-[220px] flex-1`}
              />
              <PaperButton type="submit" variant="primary" size="sm">
                {t('Run', 'تشغيل')}
              </PaperButton>
            </form>
            {cliNote && <p className="mt-2 font-mono text-[11px] text-moss">{cliNote}</p>}
          </div>
        )}
      </div>

      {/* Queue */}
      <div className="mt-6 overflow-hidden rounded-xl border border-line-strong bg-card">
        {/* Batch bar */}
        <div className="border-b border-line bg-sand/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl font-semibold text-ink">{t('Queue', 'قائمة الانتظار')}</h2>
              <span className="font-mono text-xs text-muted">
                {doneJobs.length} {t('done', 'تم')} · {workingJobs.length} {t('working', 'جارٍ')} · {queuedJobs.length} {t('ready', 'جاهز')}{errJobs.length ? ` · ${errJobs.length} ${t('error', 'خطأ')}` : ''}
              </span>
              {totalDoneBytes > 0 && <span className="font-mono text-xs font-semibold text-moss">{formatBytes(totalDoneBytes)} {t('ready', 'جاهز')}</span>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PaperButton
                variant="primary"
                size="sm"
                disabled={!jobs.length}
                onClick={() => {
                  const ids = selectedJobIds.length ? selectedJobIds.filter((id) => jobs.find((j) => j.id === id)?.status !== 'done') : undefined;
                  convertQueued(ids);
                }}
              >
                <Play className="h-3.5 w-3.5" /> {t('Convert all', 'تحويل الكل')}
              </PaperButton>
              <PaperButton variant="moss" size="sm" disabled={!doneJobs.length} onClick={() => downloadZipOfJobs()}>
                <Archive className="h-3.5 w-3.5" /> {t('Download all ZIP', 'تنزيل الكل ZIP')}
              </PaperButton>
              <PaperButton variant="outline" size="sm" disabled={!doneJobs.length} onClick={() => downloadManyJobs()}>
                <Download className="h-3.5 w-3.5" /> {t('Files', 'الملفات')}
              </PaperButton>
            </div>
          </div>

          {jobs.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['all', `${t('All', 'الكل')} (${jobs.length})`],
                    ['active', `${t('In progress', 'قيد التنفيذ')} (${workingJobs.length + queuedJobs.length})`],
                    ['done', `${t('Done', 'مكتمل')} (${doneJobs.length})`],
                    ['error', `${t('Errors', 'أخطاء')} (${errJobs.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      filter === id ? 'bg-ink text-paper' : 'text-muted hover:bg-sand hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => (selectedJobIds.length ? setSelectedJobIds([]) : setSelectedJobIds(jobs.map((j) => j.id)))}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
                >
                  {selectedJobIds.length ? <CheckSquare className="h-3.5 w-3.5 text-accent" /> : <Square className="h-3.5 w-3.5" />}
                  {selectedJobIds.length ? `${selectedJobIds.length} ${t('selected', 'محدد')}` : t('Select', 'تحديد')}
                </button>
                {selectedJobIds.length > 0 && (
                  <button type="button" onClick={() => convertQueued(selectedJobIds)} className="font-mono text-[11px] text-accent hover:underline">
                    {t('Run selected', 'تحويل المحدد')}
                  </button>
                )}
                <button type="button" onClick={clearFinished} className="font-mono text-[11px] text-muted hover:text-ink">
                  {t('Clear done', 'مسح المكتمل')}
                </button>
                <button type="button" onClick={clearQueue} className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-accent">
                  <Trash2 className="h-3 w-3" /> {t('Clear', 'مسح')}
                </button>
              </div>
            </div>
          )}

          {jobs.length > 0 && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/60">
              <div className="h-full bg-moss transition-all duration-300" style={{ width: `${overallPct}%` }} />
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex items-center gap-2">
              <ExtBadge ext="heic" size="lg" />
              <span className="font-mono text-accent">→</span>
              <ExtBadge ext="jpg" size="lg" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-semibold text-ink">{t('Nothing on the bench yet.', 'لا توجد ملفات للتحويل بعد.')}</h3>
            <p className="mt-2 max-w-md text-sm text-muted">
              {t('Drop files from your computer above, choose a folder, or load our 24-file sample batch.', 'اسحب ملفاتك إلى الأعلى، أو اختر مجلدًا، أو حمّل مجموعة الملفات التجريبية المكوّنة من 24 ملفًا.')}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <PaperButton variant="primary" onClick={openFilePicker}>
                {t('Choose files', 'اختر الملفات')}
              </PaperButton>
              <PaperButton variant="outline" onClick={() => addSampleJobs(BATCH_24_IDS, { autoConvert: true })}>
                {t('Load 24-file sample batch', 'تحميل 24 ملفًا تجريبيًا')}
              </PaperButton>
            </div>
          </div>
        ) : (
          <div>{filtered.map((j: Job) => <JobRow key={j.id} job={j} />)}</div>
        )}
      </div>

      <p className="mt-4 px-1 font-mono text-[11px] leading-relaxed text-muted">
        {t(
          'Note on paths: Beside’s macOS, Windows and Linux apps write outputs directly next to each source file (or your chosen folder). In this browser-based preview, files download straight to your browser’s local download folder — unless a real folder is connected via Watch folder. Zero bytes are uploaded either way.',
          'ملاحظة حول مكان الحفظ: تحفظ تطبيقات Beside على macOS وWindows وLinux النتائج بجوار الملف الأصلي أو في المجلد الذي اخترته. في نسخة المتصفح، تُنزّل الملفات إلى مجلد التنزيلات ما لم تربط مجلدًا من تبويب مراقبة المجلدات. لا يتم رفع أي بيانات في الحالتين.',
        )}
      </p>
    </div>
  );
};
