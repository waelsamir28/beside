import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { TOTAL_FORMATS, FAMILIES } from '../data/formats';
import { formatBytes } from '../utils/format';
import { localized } from '../i18n';
import { ExtBadge, PaperButton, StatusPill } from '../components/ui';
import { Lock, Wifi, WifiOff, ShieldCheck, Trash2, Download, Check, Cpu, FolderCheck, CloudOff } from 'lucide-react';

export const Privacy: React.FC = () => {
  const {
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    uploadRequestsCount,
    addSampleJobs,
    jobs,
    downloadJob,
    clearRecent,
    factoryReset,
    settings,
    presets,
  } = useApp();
  const language = settings.language;
  const t = (english: string, arabic: string) => localized(language, english, arabic);

  const [confirmWipe, setConfirmWipe] = useState(false);
  const [proofJobId, setProofJobId] = useState<string | null>(null);

  const offlineVisual = !isOnline || simulatedOffline;
  const proofJob = jobs.find((j) => j.id === proofJobId);

  const runOfflineProof = () => {
    setSimulatedOffline(true);
    const ids = addSampleJobs(['sample-3', 'sample-16'], { targetExt: 'pdf', autoConvert: true });
    if (ids[0]) setProofJobId(ids[0]);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-8 sm:px-6 lg:px-8">
      {/* Statement */}
      <div className="grid grid-cols-1 items-end gap-8 border-b border-line pb-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="mono-label text-moss flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" /> {t('Privacy — architectural, not a promise in fine print', 'الخصوصية — جزء من تصميم البرنامج وليست مجرد وعد')}
          </div>
          <h1 className="mt-3 font-display text-5xl font-semibold leading-[0.98] tracking-tight text-ink sm:text-7xl">
            {t('Your files', 'ملفاتك')}
            <br />
            <em className="font-normal italic text-accent">{t('never leave the room.', 'لا تغادر جهازك أبدًا.')}</em>
          </h1>
        </div>
        <div className="lg:col-span-4">
          <p className="text-sm leading-relaxed text-muted">
            {t('Most online converters copy your files to someone else’s computers. Beside works the other way: conversion runs on your device and results stay on your disk.', 'معظم أدوات التحويل عبر الإنترنت تنسخ ملفاتك إلى أجهزة أخرى. يعمل Beside بالعكس: التحويل يتم على جهازك وتبقى النتائج على قرصك.')}
          </p>
        </div>
      </div>

      {/* Live proof panel */}
      <div className="mt-8 overflow-hidden rounded-xl border-2 border-ink bg-card">
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 ${offlineVisual ? 'bg-moss text-[#fff8ee]' : 'bg-ink text-paper'}`}>
          <div className="flex items-center gap-3">
            {offlineVisual ? <WifiOff className="h-5 w-5" /> : <Wifi className="h-5 w-5 text-moss" />}
            <span className="font-display text-2xl font-semibold tracking-tight">
              {offlineVisual ? t('OFFLINE', 'غير متصل') : t('ONLINE — STILL 0 UPLOADS', 'متصل — لم يتم رفع أي ملف')}
            </span>
          </div>
          <div className="font-mono text-xs opacity-90">
            {t('Browser navigator.onLine:', 'حالة اتصال المتصفح:')} <strong>{String(isOnline)}</strong> · {t('Simulated unplug:', 'محاكاة فصل الاتصال:')} <strong>{String(simulatedOffline)}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <div className="p-5 space-y-2">
            <span className="mono-label text-muted">{t('Upload requests containing payloads', 'طلبات رفع الملفات')}</span>
            <div className="font-display text-5xl font-semibold text-moss">{uploadRequestsCount}</div>
            <p className="font-mono text-[11px] text-muted">{t('Audited live via fetch() hooks on this page — zero POST bodies, ever.', 'تتم مراقبة الطلبات في هذه الصفحة — لا تُرسل محتويات الملفات مطلقًا.')}</p>
          </div>
          <div className="p-5 space-y-2">
            <span className="mono-label text-muted">{t('Where your bytes go', 'أين تُعالج بياناتك')}</span>
            <div className="font-display text-5xl font-semibold text-ink">{t('RAM → Disk', 'الذاكرة → القرص')}</div>
            <p className="font-mono text-[11px] text-muted">{t('ArrayBuffer to local encoders. Memory released when the job clears.', 'تُرسل البيانات إلى أدوات ترميز محلية وتُحرر الذاكرة بعد اكتمال المهمة.')}</p>
          </div>
          <div className="flex flex-col justify-center gap-2.5 bg-sand/40 p-5">
            <PaperButton variant="primary" onClick={runOfflineProof}>
              <Cpu className="h-4 w-4" /> {t('Run conversion in OFFLINE mode', 'جرّب التحويل دون اتصال')}
            </PaperButton>
            <PaperButton variant="outline" onClick={() => setSimulatedOffline(!simulatedOffline)}>
              {simulatedOffline ? t('Restore network indicator', 'استعادة مؤشر الاتصال') : t('Simulate pulling Wi-Fi plug', 'محاكاة فصل شبكة Wi-Fi')}
            </PaperButton>
            <p className="font-mono text-[10px] text-muted">{t('You can also disconnect real Wi-Fi on your computer and try it.', 'يمكنك أيضًا فصل Wi-Fi من جهازك وتجربة التحويل.')}</p>
          </div>
        </div>

        {/* Proof result */}
        {proofJob && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line bg-moss-soft/25 px-5 py-4">
            <div className="flex items-center gap-3">
              <ExtBadge ext={proofJob.sourceExt} />
              <span className="text-muted">→</span>
              <ExtBadge ext={proofJob.targetExt} />
              <div>
                <div className="text-xs font-semibold text-ink">
                  {proofJob.status === 'done' ? `Proved locally: ${proofJob.outputs?.[0]?.name}` : 'Converting right now while OFFLINE…'}
                </div>
                <div className="font-mono text-[10px] text-muted">
                  {proofJob.status === 'done' && proofJob.outputs
                    ? `Real file (${formatBytes(proofJob.outputs[0].size)}) produced with 0 network bytes — download it to be sure.`
                    : `${proofJob.progress}% · local PDF engine running in memory`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill status={proofJob.status} progress={proofJob.progress} />
              {proofJob.status === 'done' && (
                <PaperButton variant="moss" size="sm" onClick={() => downloadJob(proofJob)}>
                  <Download className="h-3.5 w-3.5" /> Save result
                </PaperButton>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Architecture diagram */}
      <div className="mt-10 rounded-xl border border-line-strong bg-card p-6 sm:p-8">
        <span className="mono-label text-muted">Circuit diagram — where data flows</span>
        <div className="mt-5 grid grid-cols-1 items-center gap-4 md:grid-cols-5">
          <div className="rounded-lg border border-line-strong bg-paper p-4 text-center">
            <FolderCheck className="mx-auto h-6 w-6 text-ink" />
            <div className="mt-2 font-mono text-xs font-semibold text-ink">{t('YOUR FOLDER', 'مجلدك')}</div>
            <div className="mt-1 font-mono text-[10px] text-muted">~/Documents/Paper<br />~/Pictures/Spring</div>
          </div>

          <div className="flex flex-col items-center justify-center font-mono text-xs text-moss">
            <span className="text-xl">→</span>
            <span className="mt-1 text-[10px]">{t('reads locally', 'قراءة محلية')}</span>
          </div>

          <div className="rounded-lg border-2 border-ink bg-ink p-4 text-center text-paper">
            <Cpu className="mx-auto h-6 w-6 text-accent" />
            <div className="mt-2 font-mono text-xs font-bold">{t('BESIDE LOCAL ENGINES', 'محركات Beside المحلية')}</div>
            <div className="mt-1 font-mono text-[10px] opacity-75">Codecs · Layout · PDF · Audio</div>
          </div>

          <div className="flex flex-col items-center justify-center font-mono text-xs text-moss">
            <span className="text-xl">→</span>
            <span className="mt-1 text-[10px]">{t('writes beside', 'حفظ بجوار الأصل')}</span>
          </div>

          <div className="rounded-lg border-2 border-moss bg-moss-soft/40 p-4 text-center">
            <Check className="mx-auto h-6 w-6 text-moss" />
            <div className="mt-2 font-mono text-xs font-semibold text-moss">{t('SAME FOLDER', 'المجلد نفسه')}</div>
            <div className="mt-1 font-mono text-[10px] text-muted">report.docx<br />photo.webp</div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong py-3 font-mono text-xs text-muted">
          <CloudOff className="h-4 w-4 text-accent" />
          <span>{t('The cloud is not in the circuit — no account, no token, no server endpoint.', 'لا يعتمد البرنامج على السحابة — لا حساب ولا رمز دخول ولا خادم.')}</span>
        </div>
      </div>

      {/* Four pillars */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            icon: <Lock className="h-5 w-5 text-accent" />,
            title: 'Saved beside the original, originals untouched.',
            body: 'Outputs are written as sibling files (report.pdf → report.docx) and never overwrite the source unless you explicitly ask them to. Rename and collision rules handle duplicates cleanly.',
          },
          {
            icon: <ShieldCheck className="h-5 w-5 text-accent" />,
            title: 'EXIF and GPS stripped on re-encode.',
            body: `Location data hidden in phone photos (EXIF GPS coordinates) is stripped by default when our raster encoders write fresh pixels. Currently ${presets.stripMetadata ? 'ON' : 'OFF'} in your presets.`,
          },
          {
            icon: <Cpu className="h-5 w-5 text-accent" />,
            title: 'Cross-platform engines bundled offline.',
            body: `On macOS, Windows and Linux, ${TOTAL_FORMATS} formats across ${FAMILIES.length} families come from native libraries shipped inside the installer — so you can convert on a plane or behind a closed corporate network.`,
          },
          {
            icon: <Lock className="h-5 w-5 text-accent" />,
            title: 'Only tiny settings stay in localStorage.',
            body: 'Theme, presets, wheel preferences and recent filenames (never file bytes or thumbnails) live in your own browser’s localStorage — and you can wipe them below in one click.',
          },
        ].map((p) => (
          <div key={p.title} className="rounded-xl border border-line bg-card p-5">
            <div className="flex items-center gap-2.5">
              {p.icon}
              <h3 className="font-display text-xl font-semibold text-ink">{p.title}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{p.body}</p>
          </div>
        ))}
      </div>

      {/* Cross-platform matrix */}
      <div className="mt-10 overflow-hidden rounded-xl border border-line-strong bg-card">
        <div className="border-b border-line bg-sand/40 px-5 py-3">
          <h3 className="font-display text-2xl font-semibold text-ink">{t('Cross-platform local engines', 'محركات محلية متعددة الأنظمة')}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3">{t('Family', 'العائلة')}</th>
                <th className="px-4 py-3">{t('Desktop app (macOS / Windows / Linux)', 'تطبيق سطح المكتب (macOS / Windows / Linux)')}</th>
                <th className="px-4 py-3">{t('This browser preview', 'معاينة المتصفح')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[
                ['Images', 'libvips + ImageIO / WIC native codecs (HEIC, RAW)', 'Canvas 2D + BMP/TIFF/GIF/ICO encoders'],
                ['PDF & Print', 'Local PDFium render + MuPDF/DjVuLibre', 'pdfjs-dist local worker + jsPDF writer'],
                ['Word & Sheets', 'Local LibreOffice-kit + OOXML/ODF', 'OOXML/ODF zip writers + SheetJS'],
                ['Presentations', 'Local Impress-kit + Keynote unpacker', 'pptxgenjs + local canvas slide renderer'],
                ['Audio & Video', 'Bundled FFmpeg with local codecs', 'Web Audio decode + lamejs MP3 + MediaRecorder'],
                ['Ebooks & Special', 'Bundled Calibre-style MOBI/EPUB + iWork unpacker', 'OCF EPUB + PalmDOC MOBI + FB2 + XML zip'],
              ].map(([fam, desk, prev]) => (
                <tr key={fam} className="hover:bg-sand/25">
                  <td className="px-5 py-3 font-semibold text-ink">{fam}</td>
                  <td className="px-4 py-3 text-muted">{desk}</td>
                  <td className="px-4 py-3 text-ink font-mono text-[11px]">{prev}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Local storage wipe */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-sand/40 p-5">
        <div>
          <div className="text-sm font-semibold text-ink">{t('Your local data on this browser', 'بياناتك المحلية في هذا المتصفح')}</div>
          <p className="mt-0.5 text-xs text-muted">
            {t(`Saved right now: theme (${settings.theme}), presets, wheel key (${settings.wheelKey}) and recent conversion history (filenames & sizes only).`, `المحفوظ حاليًا: المظهر (${settings.theme}) والإعدادات ومفتاح الدائرة (${settings.wheelKey}) وسجل التحويلات (الأسماء والأحجام فقط).`)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PaperButton
            variant="outline"
            onClick={() => {
              clearRecent();
            }}
          >
            {t('Clear history only', 'مسح السجل فقط')}
          </PaperButton>
          {confirmWipe ? (
            <PaperButton
              variant="primary"
              onClick={() => {
                factoryReset();
                setConfirmWipe(false);
              }}
            >
              {t('Confirm — wipe all local settings & history', 'تأكيد — مسح كل الإعدادات والسجل')}
            </PaperButton>
          ) : (
            <PaperButton variant="outline" onClick={() => setConfirmWipe(true)}>
              <Trash2 className="h-3.5 w-3.5 text-accent" /> {t('Wipe local data…', 'مسح البيانات المحلية…')}
            </PaperButton>
          )}
        </div>
      </div>
    </div>
  );
};
