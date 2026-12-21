import React from 'react';
import type { Presets } from '../types';
import { QUALITY_PRESETS, SIZE_OPTIONS, MAX_SIZE_OPTIONS } from '../data/presets';
import { formatByExt } from '../data/formats';
import { FolderOpen, FileCheck2, RotateCcw } from 'lucide-react';

const SelectWrap: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="flex flex-col gap-1.5">
    <span className="mono-label text-muted">{label}</span>
    {children}
  </label>
);

export const selectCls =
  'h-9 rounded-md border border-line-strong bg-card px-2.5 text-[13px] text-ink outline-none transition focus:border-accent';

export const inputCls =
  'h-9 rounded-md border border-line-strong bg-card px-2.5 text-[13px] text-ink outline-none transition focus:border-accent font-mono';

export const PresetSummaryChips: React.FC<{ p: Presets; targetExt?: string }> = ({ p, targetExt }) => {
  const dims = SIZE_OPTIONS.find((s) => s.maxDim === p.maxDim)?.label || (p.maxDim ? `${p.maxDim}px` : 'Original');
  const pages = p.pageMode === 'all' ? 'All pages' : p.pageMode === 'first' ? 'First page' : `Pages ${p.pageRange || '1'}`;
  const out = p.outputMode === 'beside' ? 'Beside original' : p.outputMode === 'subfolder' ? `${p.subfolderName || 'Converted'}/ folder` : p.customFolder || 'Custom folder';
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className="rounded border border-line bg-card px-2 py-0.5 font-mono text-ink">Q {p.quality}%</span>
      <span className="rounded border border-line bg-card px-2 py-0.5 font-mono text-ink">{dims}</span>
      <span className="rounded border border-line bg-card px-2 py-0.5 font-mono text-ink">{pages}</span>
      {p.maxSizeKB > 0 && <span className="rounded border border-accent/40 bg-accent-soft px-2 py-0.5 font-mono text-accent-deep">≤ {p.maxSizeKB} KB</span>}
      <span className="rounded border border-moss/30 bg-moss-soft px-2 py-0.5 font-mono text-moss">{out}{targetExt ? ` · .${formatByExt(targetExt)?.ext || targetExt}` : ''}</span>
    </div>
  );
};

const PresetsPanel: React.FC<{
  values: Presets;
  onChange: (p: Partial<Presets>) => void;
  onReset?: () => void;
  previewName?: string;
  previewDir?: string;
  previewTargetExt?: string;
}> = ({ values, onChange, onReset, previewName = 'Field-Notes-Moss.pdf', previewDir = '~/Documents/Fieldwork', previewTargetExt = 'docx' }) => {
  const targetDef = formatByExt(previewTargetExt);
  const tExt = targetDef?.ext || previewTargetExt;
  const srcBase = previewName.replace(/\.[^.]+$/, '');

  let outFolder = previewDir;
  if (values.outputMode === 'subfolder') outFolder = `${previewDir}/${values.subfolderName || 'Converted'}`;
  if (values.outputMode === 'custom') outFolder = values.customFolder || '~/Beside Outbox';

  let outBase = srcBase;
  if (values.nameTemplate === 'dash') outBase = `${srcBase}${values.nameSuffix || '-beside'}`;
  if (values.nameTemplate === 'tag') outBase = `${srcBase} [${values.nameSuffix || 'Beside'}]`;

  const outPath = `${outFolder}/${outBase}.${tExt}`;

  return (
    <div className="space-y-0">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-0">
        {/* Quality */}
        <div className="border-b md:border-r border-line p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="mono-label text-muted">01 · Quality</span>
            <span className="font-mono text-xs font-semibold text-ink">{values.quality}%</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {QUALITY_PRESETS.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onChange({ qualityPreset: q.id, quality: q.quality })}
                title={q.hint}
                className={`rounded-md border py-1.5 text-xs font-medium transition ${
                  values.qualityPreset === q.id
                    ? 'border-accent bg-accent text-[#fff8ee]'
                    : 'border-line bg-card text-ink hover:border-line-strong'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={values.quality}
            onChange={(e) => onChange({ qualityPreset: 'custom', quality: Number(e.target.value) })}
            className="w-full"
            aria-label="Custom quality percentage"
          />
          <p className="text-[11px] leading-relaxed text-muted">
            {QUALITY_PRESETS.find((q) => q.id === values.qualityPreset)?.hint || 'Custom quality — set to taste for JPEG, WebP & PDF.'}
          </p>
        </div>

        {/* Size */}
        <div className="border-b xl:border-r border-line p-4 space-y-2.5">
          <span className="mono-label text-muted">02 · Size & pixels</span>
          <SelectWrap label="Max dimension">
            <select value={values.maxDim} onChange={(e) => onChange({ maxDim: Number(e.target.value) })} className={selectCls}>
              {SIZE_OPTIONS.map((s) => (
                <option key={s.maxDim} value={s.maxDim}>
                  {s.label}
                </option>
              ))}
            </select>
          </SelectWrap>
          <SelectWrap label="Max file size cap">
            <select value={values.maxSizeKB} onChange={(e) => onChange({ maxSizeKB: Number(e.target.value) })} className={selectCls}>
              {MAX_SIZE_OPTIONS.map((s) => (
                <option key={s.kb} value={s.kb}>
                  {s.label}
                </option>
              ))}
            </select>
          </SelectWrap>
        </div>

        {/* Pages */}
        <div className="border-b md:border-r border-line p-4 space-y-2.5">
          <span className="mono-label text-muted">03 · Pages & sheets</span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['all', 'All'],
                ['first', 'First'],
                ['range', 'Range'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ pageMode: id })}
                className={`rounded-md border py-1.5 text-xs font-medium transition ${
                  values.pageMode === id ? 'border-accent bg-accent text-[#fff8ee]' : 'border-line bg-card text-ink hover:border-line-strong'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {values.pageMode === 'range' ? (
              <input
                value={values.pageRange}
                onChange={(e) => onChange({ pageRange: e.target.value })}
                placeholder="1-3, 5"
                className={`${inputCls} w-24`}
                aria-label="Page range e.g. 1-3, 5"
              />
            ) : (
              <span className="font-mono text-xs text-muted">{values.pageMode === 'all' ? 'Every page' : 'Page 1 only'}</span>
            )}
            <select
              value={values.dpi}
              onChange={(e) => onChange({ dpi: Number(e.target.value) })}
              className={`${selectCls} flex-1`}
              title="DPI for rasterizing PDF pages"
            >
              <option value={72}>72 DPI (web)</option>
              <option value={150}>150 DPI (print)</option>
              <option value={300}>300 DPI (press)</option>
            </select>
          </div>
          <div className="flex gap-1 pt-0.5">
            <button
              type="button"
              onClick={() => onChange({ sheetMode: 'all' })}
              className={`flex-1 rounded border px-1.5 py-1 font-mono text-[10px] ${values.sheetMode === 'all' ? 'border-ink bg-sand text-ink' : 'border-line text-muted'}`}
            >
              All sheets
            </button>
            <button
              type="button"
              onClick={() => onChange({ sheetMode: 'first' })}
              className={`flex-1 rounded border px-1.5 py-1 font-mono text-[10px] ${values.sheetMode === 'first' ? 'border-ink bg-sand text-ink' : 'border-line text-muted'}`}
            >
              First sheet
            </button>
          </div>
        </div>

        {/* Audio / subs / archive */}
        <div className="border-b border-line p-4 space-y-2.5">
          <span className="mono-label text-muted">04 · Media & packs</span>
          <div className="grid grid-cols-2 gap-2">
            <SelectWrap label="MP3 rate">
              <select value={values.audioBitrate} onChange={(e) => onChange({ audioBitrate: Number(e.target.value) })} className={selectCls}>
                <option value={128}>128 kbps</option>
                <option value={192}>192 kbps</option>
                <option value={256}>256 kbps</option>
                <option value={320}>320 kbps</option>
              </select>
            </SelectWrap>
            <SelectWrap label="Sample rate">
              <select value={values.sampleRate} onChange={(e) => onChange({ sampleRate: Number(e.target.value) })} className={selectCls}>
                <option value={22050}>22.05 kHz</option>
                <option value={44100}>44.1 kHz</option>
                <option value={48000}>48 kHz</option>
              </select>
            </SelectWrap>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Sub shift (ms)</span>
              <input
                type="number"
                step={100}
                value={values.subShiftMs}
                onChange={(e) => onChange({ subShiftMs: Number(e.target.value) || 0 })}
                className={inputCls}
              />
            </label>
            <SelectWrap label="ZIP level">
              <select
                value={values.archiveLevel}
                onChange={(e) => onChange({ archiveLevel: Number(e.target.value) })}
                className={selectCls}
              >
                <option value={0}>0 · Store</option>
                <option value={6}>6 · Balanced</option>
                <option value={9}>9 · Max</option>
              </select>
            </SelectWrap>
          </div>
        </div>
      </div>

      {/* Save destination & naming */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-line">
        <div className="lg:col-span-7 p-4 space-y-3 lg:border-r border-line">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="mono-label text-muted flex items-center gap-1.5">
              <FolderOpen className="h-3.5 w-3.5" /> Where results land
            </span>
            {onReset && (
              <button type="button" onClick={onReset} className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink">
                <RotateCcw className="h-3 w-3" /> Reset presets
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'beside', title: 'Beside original', sub: 'Same folder as source' },
                { id: 'subfolder', title: 'Subfolder', sub: 'Inside a Converted/' },
                { id: 'custom', title: 'Custom folder', sub: 'Pick your own path' },
              ] as const
            ).map((o) => {
              const active = values.outputMode === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ outputMode: o.id })}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    active ? 'border-moss bg-moss-soft/70 ring-1 ring-moss/40' : 'border-line bg-card hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">{o.title}</span>
                    <span className={`h-2.5 w-2.5 rounded-full ${active ? 'bg-moss' : 'border border-line-strong'}`} />
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted">{o.sub}</div>
                </button>
              );
            })}
          </div>

          {values.outputMode === 'subfolder' && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted">Folder name:</span>
              <input value={values.subfolderName} onChange={(e) => onChange({ subfolderName: e.target.value })} className={`${inputCls} w-40`} />
            </div>
          )}
          {values.outputMode === 'custom' && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted">Path:</span>
              <input
                value={values.customFolder}
                onChange={(e) => onChange({ customFolder: e.target.value })}
                placeholder="~/Desktop/Outbox"
                className={`${inputCls} flex-1`}
              />
            </div>
          )}

          <div className="rounded-md border border-line bg-sand/50 px-3 py-2 font-mono text-[11px] leading-relaxed">
            <div className="flex items-center gap-1.5 text-moss">
              <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{outPath}</span>
            </div>
            <div className="mt-0.5 text-[10px] text-muted">Original {previewName} stays untouched · desktop writes straight to folder, browser downloads to disk.</div>
          </div>
        </div>

        <div className="lg:col-span-5 p-4 space-y-3">
          <span className="mono-label text-muted">Names, collisions & tags</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <SelectWrap label="File naming">
              <select value={values.nameTemplate} onChange={(e) => onChange({ nameTemplate: e.target.value as Presets['nameTemplate'] })} className={selectCls}>
                <option value="clean">Same name, new ext</option>
                <option value="dash">Add suffix</option>
                <option value="tag">Tag in brackets</option>
              </select>
            </SelectWrap>
            <SelectWrap label="If name exists">
              <select value={values.collision} onChange={(e) => onChange({ collision: e.target.value as Presets['collision'] })} className={selectCls}>
                <option value="rename">Keep both — add (1)</option>
                <option value="overwrite">Replace existing</option>
              </select>
            </SelectWrap>
          </div>
          {values.nameTemplate !== 'clean' && (
            <input
              value={values.nameSuffix}
              onChange={(e) => onChange({ nameSuffix: e.target.value })}
              placeholder={values.nameTemplate === 'dash' ? '-beside' : 'Beside'}
              className={`${inputCls} w-full`}
            />
          )}
          <label className="flex cursor-pointer items-center justify-between rounded-md border border-line bg-card px-3 py-2">
            <div>
              <div className="text-xs font-medium text-ink">Strip EXIF & GPS location</div>
              <div className="font-mono text-[10px] text-muted">Applies automatically on image re-encodes</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values.stripMetadata}
              onClick={() => onChange({ stripMetadata: !values.stripMetadata })}
              className={`relative h-5 w-9 rounded-full transition ${values.stripMetadata ? 'bg-moss' : 'bg-line-strong'}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${values.stripMetadata ? 'left-4.5' : 'left-0.5'}`}
              />
            </button>
          </label>
        </div>
      </div>
    </div>
  );
};

export default PresetsPanel;
