import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TOTAL_FORMATS, TOTAL_FAMILIES, sensibleDefaultTarget, formatByExt } from '../data/formats';
import { SAMPLE_MAP } from '../data/presets';
import { stillLifeUrl, swatchesUrl } from '../lib/media';
import { formatBytes, timeAgo } from '../utils/format';
import { ExtBadge, PaperButton, StatusPill } from '../components/ui';
import { PaletteBand } from '../components/PaletteBand';
import { Download, Disc, Eye, FolderInput, Zap, MonitorDown, Lock, ArrowUpRight, MousePointerClick } from 'lucide-react';
import { localized, translate } from '../i18n';

const SANDPIT_CHOICES = ['sample-1', 'sample-10', 'sample-16', 'sample-58', 'sample-32', 'sample-53'];

export const Home: React.FC = () => {
  const {
    openFilePicker,
    openFolderPicker,
    addRealFiles,
    addSampleJobs,
    openWheelAt,
    sandpitIds,
    setSandpitIds,
    jobs,
    downloadJob,
    recent,
    navigate,
    stats,
    isOnline,
    simulatedOffline,
    pushToast,
    settings,
  } = useApp();
  const language = settings.language;
  const t = (english: string, arabic: string) => localized(language, english, arabic);

  const [selectedSand, setSelectedSand] = useState<string[]>(['sample-1', 'sample-10', 'sample-16']);
  const [stageDrag, setStageDrag] = useState(false);
  const [quickTargets] = useState(['pdf', 'docx', 'jpg', 'png', 'webp', 'epub']);

  useEffect(() => {
    setSandpitIds(selectedSand);
  }, [selectedSand, setSandpitIds]);

  const toggleSand = (id: string) => {
    setSelectedSand((prev) => {
      if (prev.includes(id)) return prev.length === 1 ? prev : prev.filter((x) => x !== id);
      return [...prev, id];
    });
  };

  const summonForSamples = (pinned: boolean) => {
    const ids = selectedSand.length ? selectedSand : sandpitIds;
    const sx = window.innerWidth * 0.62;
    const sy = Math.min(window.innerHeight * 0.62, 560);
    openWheelAt(sx, sy, { sampleIds: ids, label: ids.length === 1 ? SAMPLE_MAP[ids[0]]?.name || 'sample' : `${ids.length} sample files`, pinned });
  };

  const sessionJobs = jobs.slice(0, 4);
  const isOfflineNow = !isOnline || simulatedOffline;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      {/* Top eyebrow */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="mono-label text-muted">{translate(language, 'brandSubtitle')}</div>
        <div className={`flex items-center gap-2 font-mono text-[11px] ${isOfflineNow ? 'text-moss' : 'text-moss'}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-moss" />
          {isOfflineNow ? translate(language, 'offlineWorking') : translate(language, 'localReady')}
        </div>
      </div>

      {/* Oversized editorial headline */}
      <div className="mt-8 grid grid-cols-1 items-end gap-6 lg:mt-10 lg:grid-cols-12">
        <h1 className="lg:col-span-8 font-display text-[52px] font-semibold leading-[0.96] tracking-[-0.035em] text-ink sm:text-[76px] xl:text-[94px]">
          {translate(language, 'headlineFormat')}
          <br />
          <em className="font-normal italic text-accent">{translate(language, 'headlineKeep')}</em>
        </h1>
        <div className="lg:col-span-4 space-y-5 pb-1">
          <p className="text-[15px] leading-relaxed text-muted">
            {translate(language, 'homeIntro')}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <PaperButton variant="primary" size="lg" onClick={openFilePicker}>
              <FolderInput className="h-4 w-4" /> {translate(language, 'chooseFiles')}
            </PaperButton>
            <PaperButton variant="outline" size="lg" onClick={() => navigate('convert')}>
              {translate(language, 'openConvert')} <ArrowUpRight className="h-4 w-4" />
            </PaperButton>
          </div>
        </div>
      </div>

      {/* TWO-PANE DROP STAGE */}
      <div className="mt-10 overflow-hidden rounded-xl border border-line-strong bg-card shadow-[0_20px_50px_-40px_var(--paper-shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-sand/60 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted sm:px-5">
          <span>01 — {translate(language, 'dropStage')}</span>
          <span>{TOTAL_FORMATS} {t('formats', 'صيغة')} · {TOTAL_FAMILIES} {t('families', 'عائلة')} · {t('Saves beside original', 'الحفظ بجوار الأصل')}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT PANE: Drop stage */}
          <div
            className={`relative flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-line p-5 transition sm:p-7 lg:col-span-7 ${stageDrag ? 'bg-accent-soft/40' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setStageDrag(true);
            }}
            onDragLeave={() => setStageDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setStageDrag(false);
              const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
              if (files.length) {
                addRealFiles(files, { autoConvert: true });
                pushToast({ title: `${files.length} file${files.length > 1 ? 's' : ''} on the bench`, body: 'Converting locally below on this page — or open Convert for details.', tone: 'moss' });
              }
            }}
          >
            <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
              <div className="sm:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 font-mono text-[10px] text-muted">
                  <Zap className="h-3 w-3 text-accent" /> {t('Drop straight from Finder / Explorer', 'اسحب الملفات مباشرة من مستكشف الملفات')}
                </div>
                <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
                  {translate(language, 'setItDown')}
                  <br />
                  {translate(language, 'handleRest')}
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  {translate(language, 'dropFiles')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <PaperButton variant="primary" onClick={openFilePicker}>
                    {translate(language, 'dropChoose')}
                  </PaperButton>
                  <PaperButton variant="outline" onClick={openFolderPicker}>
                    {translate(language, 'chooseFolder')}
                  </PaperButton>
                </div>

                <div className="pt-1">
                  <div className="mono-label mb-2 text-[10px] text-muted">{t('One-click sample conversions (real local files):', 'تحويلات تجريبية بنقرة واحدة:')}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'HEIC → JPG', sample: 'sample-1', to: 'jpg' },
                      { label: 'PDF → DOCX', sample: 'sample-10', to: 'docx' },
                      { label: 'DOCX → PDF', sample: 'sample-16', to: 'pdf' },
                      { label: 'EPUB → MOBI', sample: 'sample-53', to: 'mobi' },
                      { label: 'SRT → VTT', sample: 'sample-58', to: 'vtt' },
                    ].map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => addSampleJobs([c.sample], { targetExt: c.to, autoConvert: true })}
                        className="btn-tactile rounded-md border border-line-strong bg-card px-2 py-1 font-mono text-[11px] font-medium text-ink hover:border-accent hover:text-accent"
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Still life collage */}
              <div className="relative sm:col-span-5 h-[240px] select-none sm:h-[290px]">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="relative h-[210px] w-[185px] -rotate-6 overflow-hidden rounded-lg border border-line-strong bg-[#f7f2e7] shadow-[0_20px_40px_-20px_rgba(35,25,10,0.4)] sm:h-[250px] sm:w-[220px]">
                    <img src={stillLifeUrl} alt="Still life of paper, moss notebook and orange ceramics" className="h-full w-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 bg-card/95 px-3 py-2 font-mono text-[10px] text-ink">
                      <div className="font-semibold">studio-still-life.jpg</div>
                      <div className="text-muted">{t('Original · untouched', 'الأصل · دون تغيير')}</div>
                    </div>
                  </div>
                </div>
                {/* Sibling card */}
                <div className="absolute right-1 top-6 w-[150px] rotate-6 rounded-lg border border-line-strong bg-card p-3 shadow-lg sm:right-0 sm:w-[172px]">
                  <div className="flex items-center justify-between">
                    <ExtBadge ext="webp" size="sm" />
                    <span className="font-mono text-[9px] font-bold text-moss">{t('SAME FOLDER', 'المجلد نفسه')}</span>
                  </div>
                  <div className="mt-2 truncate font-mono text-[11px] font-semibold text-ink">studio-still-life.webp</div>
                  <div className="mt-1 font-mono text-[10px] text-moss">{t('Saved beside ✓', 'حُفظ بجوار الأصل ✓')}</div>
                </div>
                <div className="absolute -bottom-2 left-0 rotate-3 rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-[10px] text-muted shadow-sm">
                  <span className="text-accent font-semibold">0 B</span> {t('uploaded', 'تم رفعها')}
                </div>
              </div>
            </div>

            {/* Status row */}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 font-mono text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5 text-moss">
                <Lock className="h-3 w-3" /> {t('Saved beside original by default', 'الحفظ بجوار الملف الأصلي افتراضيًا')}
              </span>
              <span>{t('Quality 85% · Balanced', 'الجودة 85% · متوازنة')}</span>
              <span>{t('Never overwrite originals', 'لن يتم استبدال الملفات الأصلية')}</span>
            </div>
          </div>

          {/* RIGHT PANE: Cursor wheel sandpit */}
          <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-5 bg-paper/50">
            <div>
              <div className="flex items-center justify-between">
                <span className="mono-label text-accent">02 — {t('Wheel at your cursor', 'دائرة الصيغ عند المؤشر')}</span>
                <span className="font-mono text-[10px] text-muted">{t('Hold & release or click', 'اضغط مطولًا ثم أفلت أو انقر')}</span>
              </div>
              <h3 className="mt-3 font-display text-2xl font-semibold leading-tight text-ink sm:text-3xl">
                {t('Pick files below. Hold', 'اختر الملفات أدناه. اضغط مطولًا على')} <span className="whitespace-nowrap rounded border border-line-strong bg-card px-2 font-mono text-xl align-middle">{settings.wheelKey}</span>{t(', drop on a format.', 'ثم أفلت فوق الصيغة.')}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {t('Select sample files here, or drag one chip onto a quick format. Press', 'حدد ملفات تجريبية هنا أو اسحب ملفًا إلى صيغة سريعة. اضغط')} {settings.wheelKey} {t('anywhere — the wheel blooms right where your cursor is.', 'من أي مكان لتظهر الدائرة عند المؤشر.')}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {SANDPIT_CHOICES.map((sid) => {
                  const s = SAMPLE_MAP[sid];
                  const selected = selectedSand.includes(sid);
                  return (
                    <button
                      key={sid}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/beside-sample', sid);
                        e.dataTransfer.setData('text/plain', s.name);
                        e.dataTransfer.effectAllowed = 'copy';
                        // Ensure this sample is selected for wheel context too
                        setSelectedSand((prev) => (prev.includes(sid) ? prev : [...prev, sid]));
                        pushToast({
                          title: `Dragging ${s.name}`,
                          body: `${t('Hold', 'اضغط مطولًا على')} ${settings.wheelKey} ${t('for the wheel, or drop on a target chip to the left.', 'لإظهار الدائرة أو أسقط على صيغة التحويل يسارًا.')}`,
                          tone: 'ink',
                        });
                      }}
                      onClick={() => toggleSand(sid)}
                      className={`group flex cursor-grab items-center gap-2 rounded-md border p-2 text-left transition active:cursor-grabbing ${
                        selected ? 'border-ink bg-card ring-1 ring-ink' : 'border-line bg-card/70 hover:border-line-strong'
                      }`}
                      title={t('Click to select for the format wheel · Drag chip onto a format', 'انقر للتحديد للدائرة · اسحب الملف إلى صيغة')}
                    >
                      <ExtBadge ext={s.ext} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-semibold text-ink">{s.name}</div>
                        <div className="truncate font-mono text-[9px] text-muted">{formatBytes(s.sizeBytes)}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick target chips — also accept dropped sample chips */}
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-muted">
                  <span>{t('QUICK DROP TARGETS', 'صيغ التحويل السريع')}</span>
                  <span>{t('Drag sample chips onto these', 'اسحب الملفات التجريبية إليها')}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickTargets.map((ext) => (
                    <QuickTargetChip key={ext} ext={ext} defaultSample={selectedSand} />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <PaperButton variant="primary" className="flex-1" onClick={() => summonForSamples(false)}>
                <Disc className="h-4 w-4" /> {t('Summon wheel now', 'إظهار الدائرة الآن')}
              </PaperButton>
              <PaperButton variant="outline" onClick={() => summonForSamples(true)} title="Pin the wheel open until you click a format">
                <MousePointerClick className="h-4 w-4" /> {t('Pin it', 'تثبيت الدائرة')}
              </PaperButton>
            </div>
          </div>
        </div>
      </div>

      {/* Live session mini-queue — so conversions from Home immediately show real downloadable results! */}
      {sessionJobs.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-xl border border-line-strong bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-sand/50 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
              Fresh on the bench ({jobs.length} total this session)
            </div>
            <button type="button" onClick={() => navigate('convert')} className="font-mono text-[11px] font-semibold text-accent hover:underline">
              Open full queue &amp; batch download →
            </button>
          </div>
          <div className="divide-y divide-line">
            {sessionJobs.map((j) => (
              <div key={j.id} className={`flex flex-wrap items-center gap-3 px-4 py-2.5 ${j.status === 'done' ? 'bg-moss-soft/15' : ''}`}>
                <ExtBadge ext={j.sourceExt} size="sm" />
                <div className="min-w-[140px] flex-1">
                  <div className="truncate text-xs font-medium text-ink">{j.sourceName}</div>
                  <div className="font-mono text-[10px] text-muted">
                    {j.status === 'done' && j.outputs
                      ? `Saved ${j.outputs.map((o) => o.name).join(', ')} · ${formatBytes(j.outputs.reduce((a, b) => a + b.size, 0))}`
                      : j.status === 'error'
                        ? j.error
                        : `Converting to .${j.targetExt} locally…`}
                  </div>
                </div>
                <StatusPill status={j.status} progress={j.progress} />
                {j.status === 'done' && (
                  <PaperButton size="sm" variant="moss" onClick={() => downloadJob(j)}>
                    <Download className="h-3.5 w-3.5" /> Save
                  </PaperButton>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Palette-crossing band */}
      <div className="mt-14">
        <PaletteBand />
      </div>

      {/* Recent conversions + Recents sidebar layout */}
      <section className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
            <div>
              <span className="mono-label text-muted">{t('Local history · stored on this device only', 'سجل محلي · محفوظ على هذا الجهاز فقط')}</span>
              <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{translate(language, 'recentConversions')}</h2>
            </div>
            <button type="button" onClick={() => navigate('convert')} className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-accent hover:underline">
              Convert more <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="rounded-b-xl border-b border-line bg-card p-10 text-center text-sm text-muted">
              History is clear. Convert a file and it will show up here — filenames only, never file contents.
            </div>
          ) : (
            <div className="divide-y divide-line rounded-b-xl border-b border-line bg-card">
              {recent.slice(0, 8).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => navigate('convert', { preselectTarget: r.targetExt })}
                  className="group flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition hover:bg-sand/40 sm:flex-nowrap"
                >
                  <ExtBadge ext={r.sourceExt} size="sm" />
                  <div className="min-w-[160px] flex-1">
                    <div className="truncate text-[13px] font-medium text-ink group-hover:text-accent">{r.sourceName}</div>
                    <div className="truncate font-mono text-[10px] text-muted">{r.outputPath}</div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted">
                    <ArrowUpRight className="h-3 w-3 -rotate-135 text-line-strong" />
                    <ExtBadge ext={r.targetExt} size="sm" />
                  </div>
                  <div className="hidden w-32 text-right font-mono text-[10px] text-muted sm:block">
                    {formatBytes(r.outputSize)}
                    <br />
                    <span className="text-faint">{timeAgo(r.timestamp)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right sidebar — engines & platforms */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-line-strong bg-card p-5">
            <div className="flex items-center justify-between">
              <span className="mono-label text-moss">Local engine status</span>
              <span className="rounded bg-moss-soft px-2 py-0.5 font-mono text-[10px] font-bold text-moss">READY</span>
            </div>
            <div className="mt-4 space-y-2.5 font-mono text-[11px]">
              {[
                ['Raster & codecs', 'On-canvas · BMP/TIFF/GIF/ICO'],
                ['PDF engine', 'Local render · 72–300 DPI'],
                ['Docs & sheets', 'OOXML / ODF / SheetJS'],
                ['Ebooks & MOBI', 'PalmDOC + OCF ZIP'],
                ['Audio & video', 'Web Audio + lamejs MP3'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-line pb-2 last:border-b-0 last:pb-0">
                  <span className="text-muted">{k}</span>
                  <span className="text-right text-[10px] text-ink">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md bg-sand/70 p-3 font-mono text-[10px] leading-relaxed text-muted">
              Session so far: <strong className="text-ink">{stats.jobsCompleted}</strong> conversions ·{' '}
              <strong className="text-ink">{formatBytes(stats.bytesConverted)}</strong> produced locally.
            </div>
          </div>

          <div className="rounded-xl border border-line-strong bg-card p-5">
            <span className="mono-label text-muted">Built for three desks</span>
            <div className="mt-3 space-y-3">
              {[
                { os: 'macOS 12+', detail: 'Apple Silicon & Intel · Finder menu' },
                { os: 'Windows 10 / 11', detail: 'x64 & ARM64 · Explorer right-click' },
                { os: 'Linux', detail: 'AppImage, .deb, Flatpak · Nautilus menu' },
              ].map((p) => (
                <button
                  key={p.os}
                  type="button"
                  onClick={() => navigate('integrations', { integrationTab: 'cli' })}
                  className="group flex w-full items-center justify-between rounded-md border border-line bg-paper px-3 py-2.5 text-left hover:border-line-strong"
                >
                  <div>
                    <div className="text-xs font-semibold text-ink">{p.os}</div>
                    <div className="font-mono text-[10px] text-muted">{p.detail}</div>
                  </div>
                  <MonitorDown className="h-4 w-4 text-muted group-hover:text-accent" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Integrations teaser cards */}
      <section className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            tab: 'watch' as const,
            kicker: 'Watch folder',
            title: 'Leave a folder on guard duty.',
            body: 'Drop scans into one folder, voice notes into another — Beside converts new arrivals locally and saves beside them.',
            img: swatchesUrl,
          },
          {
            tab: 'menu' as const,
            kicker: 'Right-click menu',
            title: 'Already where you click.',
            body: 'Select files in Finder, Explorer or Files, right-click, and convert to your favourite formats without opening a window.',
            img: stillLifeUrl,
          },
          {
            tab: 'cli' as const,
            kicker: 'Command line',
            title: 'beside *.heic --to jpg',
            body: 'Script it, pipe it, cron it. Deterministic flags for quality, size, pages and output paths — with a live terminal to try.',
            img: swatchesUrl,
          },
        ].map((c) => (
          <button
            key={c.tab}
            type="button"
            onClick={() => navigate('integrations', { integrationTab: c.tab })}
            className="group overflow-hidden rounded-xl border border-line-strong bg-card text-left transition hover:border-ink"
          >
            <div className="relative h-32 overflow-hidden">
              <img src={c.img} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <span className="absolute left-3 top-3 rounded bg-card/95 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink">{c.kicker}</span>
            </div>
            <div className="p-5">
              <h3 className="font-display text-2xl font-semibold tracking-tight text-ink group-hover:text-accent">{c.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">{c.body}</p>
              <div className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-accent">
                Set up in Integrations <ArrowUpRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </button>
        ))}
      </section>

      {/* Subtle helper row */}
      <div className="mt-10 flex flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card/60 py-3 font-mono text-[11px] text-muted">
        <Eye className="h-3.5 w-3.5 text-accent" />
        Tip: press <kbd className="kbd">?</kbd> for keyboard shortcuts, or try the bench with a 24-file sample batch in Convert.
      </div>
    </div>
  );
};

const QuickTargetChip: React.FC<{ ext: string; defaultSample: string[] }> = ({ ext, defaultSample }) => {
  const { addSampleJobs, addRealFiles } = useApp();
  const [over, setOver] = useState(false);
  const label = formatByExt(ext)?.label || ext.toUpperCase();
  return (
    <button
      type="button"
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const sid = e.dataTransfer.getData('application/beside-sample');
        if (sid) {
          addSampleJobs([sid], { targetExt: ext, autoConvert: true });
          return;
        }
        const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
        if (files.length) addRealFiles(files, { targetExt: ext, autoConvert: true });
      }}
      onClick={() => {
        // Convert selected sandpit sample(s) to this target — fall back to first sample of matching nature
        const chosen = defaultSample.length ? defaultSample : ['sample-1'];
        addSampleJobs(chosen.slice(0, 3), { targetExt: ext, autoConvert: true });
        void sensibleDefaultTarget;
      }}
      title={`Convert selected samples to .${ext} — or drop a chip/file here`}
      className={`btn-tactile rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
        over ? 'scale-105 border-accent bg-accent text-[#fff8ee]' : 'border-line-strong bg-card text-ink hover:border-accent hover:text-accent'
      }`}
    >
      → {label}
    </button>
  );
};
