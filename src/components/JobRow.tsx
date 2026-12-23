import React, { useState } from 'react';
import type { Job, Presets } from '../types';
import { useApp } from '../context/AppContext';
import { formatByExt, sensibleDefaultTarget } from '../data/formats';
import { SAMPLE_FILES } from '../data/presets';
import { localized } from '../i18n';
import { buildOutputPath } from '../lib/converters';
import { formatBytes, formatDuration } from '../utils/format';
import { ExtBadge, StatusPill, PaperButton } from './ui';
import { Download, Disc, SlidersHorizontal, X, RotateCcw, Check, Lock, Archive, Sparkles } from 'lucide-react';

const MiniJobPresets: React.FC<{ job: Job }> = ({ job }) => {
  const { presets, updateJobPresets, updateJobTarget, settings } = useApp();
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const merged: Presets = { ...presets, ...job.presets };
  const sel = 'h-8 rounded border border-line-strong bg-card px-2 text-xs text-ink outline-none focus:border-accent';
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <label className="flex flex-col gap-1">
        <span className="font-mono text-[10px] text-muted">{t('Quality', 'الجودة')} ({merged.quality}%)</span>
        <input
          type="range"
          min={10}
          max={100}
          value={merged.quality}
          onChange={(e) => updateJobPresets(job.id, { quality: Number(e.target.value), qualityPreset: 'custom' })}
          className="mt-2"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-mono text-[10px] text-muted">{t('Max dimension', 'أقصى أبعاد')}</span>
        <select value={merged.maxDim} onChange={(e) => updateJobPresets(job.id, { maxDim: Number(e.target.value) })} className={sel}>
          <option value={0}>{t('Original', 'الأصلية')}</option>
          <option value={3840}>3840px (4K)</option>
          <option value={1920}>1920px (HD)</option>
          <option value={1280}>1280px</option>
          <option value={1024}>1024px</option>
          <option value={800}>800px</option>
          <option value={400}>400px {t('thumbnail', 'مصغرة')}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-mono text-[10px] text-muted">{t('Pages', 'الصفحات')}</span>
        <select
          value={merged.pageMode}
          onChange={(e) => updateJobPresets(job.id, { pageMode: e.target.value as Presets['pageMode'] })}
          className={sel}
        >
          <option value="all">{t('All pages', 'كل الصفحات')}</option>
          <option value="first">{t('First page', 'الصفحة الأولى')}</option>
          <option value="range">{t('Range…', 'نطاق…')}</option>
        </select>
      </label>
      {merged.pageMode === 'range' ? (
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] text-muted">{t('Range (1-3, 5)', 'النطاق (1-3، 5)')}</span>
          <input value={merged.pageRange} onChange={(e) => updateJobPresets(job.id, { pageRange: e.target.value })} className={`${sel} font-mono`} />
        </label>
      ) : (
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] text-muted">{t('DPI (for PDF)', 'دقة PDF')}</span>
          <select value={merged.dpi} onChange={(e) => updateJobPresets(job.id, { dpi: Number(e.target.value) })} className={sel}>
            <option value={72}>72 DPI</option>
            <option value={150}>150 DPI</option>
            <option value={300}>300 DPI</option>
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-mono text-[10px] text-muted">{t('Output folder', 'مجلد الإخراج')}</span>
        <select
          value={merged.outputMode}
          onChange={(e) => updateJobPresets(job.id, { outputMode: e.target.value as Presets['outputMode'] })}
          className={sel}
        >
          <option value="beside">{t('Beside original', 'بجوار الملف الأصلي')}</option>
          <option value="subfolder">{t('Subfolder', 'مجلد فرعي')}</option>
          <option value="custom">{t('Custom path', 'مسار مخصص')}</option>
        </select>
      </label>
      <div className="flex items-end">
        <button
          type="button"
          onClick={() => updateJobTarget([job.id], job.targetExt, { autoConvert: true })}
          className="btn-tactile inline-flex h-8 w-full items-center justify-center gap-1.5 rounded bg-[#466e3f] px-2 text-xs font-semibold text-[#fff8ee]"
        >
          <Check className="h-3.5 w-3.5" /> {t('Convert', 'تحويل')}
        </button>
      </div>
    </div>
  );
};

const JobRowInner: React.FC<{ job: Job }> = ({ job }) => {
  const {
    presets,
    updateJobTarget,
    retryJob,
    cancelJob,
    removeJob,
    downloadJob,
    downloadZipOfJobs,
    openWheelAt,
    addSampleJobs,
    resetJobPresets,
    settings,
  } = useApp();
  const errorHint = localized(
    settings.language,
    'Check that the source file is readable and that the target format is supported. You can change the target or retry.',
    'تأكد من إمكانية قراءة الملف ومن دعم صيغة التحويل. يمكنك تغيير الصيغة أو إعادة المحاولة.'
  );
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const [expanded, setExpanded] = useState(false);

  const merged = { ...presets, ...job.presets };
  const hasOverrides = Object.keys(job.presets).length > 0;
  const targetLabel = formatByExt(job.targetExt)?.label || job.targetExt.toUpperCase();
  const outSize = job.outputs?.reduce((a, b) => a + b.size, 0) || 0;
  const ratio = outSize > 0 && job.sourceSize > 0 ? Math.min(99, Math.round(((job.sourceSize - outSize) / job.sourceSize) * 100)) : null;
  const expectedName = `${job.sourceName.replace(/\.[^.]+$/, '')}.${job.targetExt}`;

  const openRowWheel = (e: React.MouseEvent) => {
    e.stopPropagation();
    openWheelAt(e.clientX, e.clientY, { jobIds: [job.id], sampleIds: [] });
  };

  const body = (
    <div>
      <div className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:flex-nowrap sm:px-4">
        <ExtBadge ext={job.sourceExt} />

        <div className="min-w-[180px] flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate font-medium text-[13px] text-ink" title={job.sourceName}>
              {job.sourceName}
            </span>
            {job.isSample && (
              <span className="rounded bg-sand px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted">{t('sample', 'تجريبي')}</span>
            )}
            {job.fromWatch && (
              <span className="rounded bg-moss-soft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-moss">{t('watch', 'مراقبة')}</span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[10px] text-muted">
            <span className="truncate">{job.sourceDir}</span>
            <span>·</span>
            <span>{formatBytes(job.sourceSize)}</span>
            {job.status === 'done' && job.outputs?.[0] && (
              <>
                <span className="text-line-strong">→</span>
                <span className="font-semibold text-moss">
                  {job.outputs.length > 1 ? `${job.outputs.length} files (${formatBytes(outSize)})` : job.outputs[0].name}
                </span>
                {ratio !== null && ratio > 0 && (
                  <span className="rounded bg-moss-soft px-1 text-[9px] font-bold text-moss">−{ratio}%</span>
                )}
              </>
            )}
            {job.status === 'done' && job.durationMs != null && <span>· {formatDuration(job.durationMs)}</span>}
          </div>
        </div>

        <button
          type="button"
          onClick={openRowWheel}
          disabled={job.status === 'working'}
          title={t('Click to summon the format wheel at your cursor', 'انقر لإظهار دائرة الصيغ عند المؤشر')}
          className="btn-tactile group flex items-center gap-1.5 rounded-md border border-line-strong bg-paper px-2 py-1.5 font-mono text-xs font-semibold text-ink hover:border-accent disabled:opacity-50"
        >
          <Disc className="h-3.5 w-3.5 text-accent transition group-hover:rotate-90" />
          {targetLabel}
          <span className="text-[9px] font-normal text-muted">▾</span>
        </button>

        <div className="hidden w-[92px] justify-center md:flex">
          <StatusPill status={job.status} progress={job.progress} />
        </div>

        <div className="flex items-center gap-1">
          {job.status === 'done' ? (
            <>
              <PaperButton variant="moss" size="sm" onClick={() => downloadJob(job)}>
                <Download className="h-3.5 w-3.5" />
                <span>{t('Save', 'حفظ')}{job.outputs && job.outputs.length > 1 ? ` (${job.outputs.length})` : ''}</span>
              </PaperButton>
              {job.outputs && job.outputs.length > 1 && (
                <PaperButton variant="outline" size="sm" onClick={() => downloadZipOfJobs([job.id])} title="Download this job's outputs as one ZIP">
                  <Archive className="h-3.5 w-3.5" />
                </PaperButton>
              )}
            </>
          ) : job.status === 'working' ? (
            <button type="button" onClick={() => cancelJob(job.id)} className="rounded p-1.5 text-muted hover:bg-sand hover:text-ink" title="Park job back in queue">
              <X className="h-4 w-4" />
            </button>
          ) : job.status === 'error' ? (
            <PaperButton variant="primary" size="sm" onClick={() => retryJob(job.id)}>
              <RotateCcw className="h-3.5 w-3.5" /> {t('Retry', 'إعادة المحاولة')}
            </PaperButton>
          ) : (
            <PaperButton variant="outline" size="sm" onClick={() => updateJobTarget([job.id], job.targetExt, { autoConvert: true })}>
              {t('Convert', 'تحويل')}
            </PaperButton>
          )}

          <button
            type="button"
            onClick={() => setExpanded((s) => !s)}
            className={`relative rounded p-1.5 transition ${expanded || hasOverrides ? 'bg-sand text-ink' : 'text-muted hover:bg-sand/70 hover:text-ink'}`}
            title={t('Per-file presets (quality, size, pages, folder)', 'إعدادات هذا الملف (الجودة والحجم والصفحات والمجلد)')}
            aria-label={t('Toggle per-file presets', 'تبديل إعدادات الملف')}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {hasOverrides && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent" />}
          </button>
          <button
            type="button"
            onClick={() => removeJob(job.id)}
            className="rounded p-1.5 text-muted hover:bg-sand hover:text-ink"
            title={t('Remove from queue', 'إزالة من قائمة الانتظار')}
            aria-label={t('Remove job', 'إزالة المهمة')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {job.status === 'working' && (
        <div className="-mt-1 px-4 pb-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand">
            <div className="progress-stripes h-full bg-accent transition-all duration-150" style={{ width: `${Math.max(2, job.progress)}%` }} />
          </div>
        </div>
      )}

      {job.status === 'done' && job.codecNote && !expanded && (
        <div className="-mt-1 px-4 pb-2.5 pl-16 font-mono text-[10px] text-muted">{job.codecNote}</div>
      )}

      {job.status === 'error' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3 text-xs text-accent-deep sm:pl-16">
          <div className="max-w-2xl">
            <span>{job.error}</span>
            <p className="mt-1 text-[10px] text-muted">
              {errorHint}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const s = SAMPLE_FILES.find((x) => x.family === job.family) || SAMPLE_FILES[0];
              addSampleJobs([s.id], { targetExt: sensibleDefaultTarget(s.ext), autoConvert: true });
            }}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-accent underline hover:no-underline"
          >
            <Sparkles className="h-3 w-3" /> Try this family on a sample
          </button>
        </div>
      )}

      {expanded && (
        <div className="space-y-3 border-t border-line bg-paper p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="mono-label text-muted">{t('Presets for just this file', 'إعدادات هذا الملف')}</span>
            <div className="flex items-center gap-3">
              {hasOverrides && (
                <button type="button" onClick={() => resetJobPresets(job.id)} className="font-mono text-[11px] text-accent hover:underline">
                  {t('Reset overrides', 'إعادة ضبط التخصيصات')}
                </button>
              )}
            </div>
          </div>
          <MiniJobPresets job={job} />
          <div className="rounded-md border border-line bg-card px-3 py-2 font-mono text-[11px] text-muted">
            <div className="flex items-center gap-1.5 text-moss">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">{buildOutputPath(job, job.outputs?.[0]?.name || expectedName, merged)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (job.status === 'done') {
    return (
      <div className="flip-reveal-stage border-b border-line last:border-b-0">
        <div key={job.finishedAt || job.id} className="done-face-flip relative overflow-hidden bg-moss-soft/15">
          <div className="moss-sheen pointer-events-none absolute inset-0 z-10" />
          {body}
        </div>
      </div>
    );
  }
  return <div className={`border-b border-line last:border-b-0 ${expanded ? 'bg-card' : ''}`}>{body}</div>;
};

export const JobRow = React.memo(JobRowInner);
