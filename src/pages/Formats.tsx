import React, { useMemo, useState } from 'react';
import { FAMILIES, FORMATS, TOTAL_FORMATS, TOTAL_FAMILIES, formatsInFamily, wheelTargetsFor, compatibleTargets, formatByExt, type FamilyId, type FormatDef } from '../data/formats';
import { SAMPLE_FILES } from '../data/presets';
import { useApp } from '../context/AppContext';
import { localized } from '../i18n';
import { ExtBadge, PaperButton } from '../components/ui';
import { Search, X, LayoutGrid, Table2, ArrowRight, FolderInput, Info } from 'lucide-react';

export const Formats: React.FC = () => {
  const { addSampleJobs, navigate, openFilePicker, settings } = useApp();
  const language = settings.language;
  const t = (english: string, arabic: string) => localized(language, english, arabic);
  const familyNames: Record<FamilyId, string> = {
    images: t('Images', 'الصور'),
    pdf: t('PDF & Print', 'PDF والطباعة'),
    docs: t('Word & Text', 'المستندات والنصوص'),
    sheets: t('Excel & Data', 'الجداول والبيانات'),
    slides: t('Slides', 'العروض التقديمية'),
    audio: t('Audio', 'الصوت'),
    video: t('Video', 'الفيديو'),
    archives: t('Archives', 'الأرشيفات'),
    ebooks: t('E-books', 'الكتب الإلكترونية'),
    subtitles: t('Subtitles', 'الترجمة النصية'),
  };
  const familyDescriptions: Record<FamilyId, [string, string]> = {
    images: ['Still images, vectors and print-ready graphics.', 'الصور الثابتة والرسوم المتجهة والرسومات الجاهزة للطباعة.'],
    pdf: ['Fixed-layout documents, print sheets and scanned files.', 'المستندات ثابتة التخطيط وملفات الطباعة والمستندات الممسوحة.'],
    docs: ['Word-processing files, text, Markdown, web pages and LaTeX.', 'مستندات النصوص وMarkdown وصفحات الويب وLaTeX.'],
    sheets: ['Workbooks, spreadsheets and tabular data.', 'المصنفات وجداول البيانات والبيانات الجدولية.'],
    slides: ['Presentation decks and slide documents.', 'العروض التقديمية وملفات الشرائح.'],
    audio: ['Audio recordings, voice notes and music files.', 'التسجيلات الصوتية والمذكرات الصوتية والملفات الموسيقية.'],
    video: ['Video clips, screen recordings and camera footage.', 'مقاطع الفيديو وتسجيلات الشاشة ولقطات الكاميرا.'],
    archives: ['Compressed folders, backups and archive bundles.', 'المجلدات المضغوطة والنسخ الاحتياطية وحزم الأرشيف.'],
    ebooks: ['E-books, Kindle files and comic bundles.', 'الكتب الإلكترونية وملفات Kindle وحزم القصص المصورة.'],
    subtitles: ['Caption tracks and timed subtitle files.', 'مسارات التعليقات وملفات الترجمة المتزامنة.'],
  };
  const familyCapabilities: Record<FamilyId, [string, string]> = {
    images: ['Common images are encoded locally; HEIC reading depends on desktop codecs.', 'تُرمّز صيغ الصور الشائعة محليًا؛ وتتطلب قراءة HEIC محركات سطح المكتب.'],
    pdf: ['PDF pages are rendered locally. Output depends on the selected conversion path.', 'تُعالج صفحات PDF محليًا، وتعتمد النتيجة على مسار التحويل المحدد.'],
    docs: ['Text documents can be read locally; some office conversions use LibreOffice.', 'تُقرأ المستندات النصية محليًا؛ وقد تتطلب بعض تحويلات Office برنامج LibreOffice.'],
    sheets: ['Spreadsheet files are parsed and written locally.', 'تُقرأ ملفات الجداول وتُكتب محليًا.'],
    slides: ['Presentations can be generated locally; some formats use a compatible output.', 'يمكن إنشاء العروض التقديمية محليًا؛ وتستخدم بعض الصيغ مخرجات متوافقة.'],
    audio: ['Audio decoding and encoding depend on the input codec and local browser support.', 'يعتمد فك وترميز الصوت على برنامج الترميز ودعم المتصفح المحلي.'],
    video: ['Local video conversions depend on available codecs and supported browser APIs.', 'تعتمد تحويلات الفيديو المحلية على برامج الترميز وواجهات المتصفح المدعومة.'],
    archives: ['Supported archive formats are packed and unpacked locally.', 'تُضغط صيغ الأرشيف المدعومة وتُفك محليًا.'],
    ebooks: ['E-book files are packaged locally; not every book format supports every target.', 'تُعالج ملفات الكتب محليًا، ولا تدعم كل صيغة جميع أهداف التحويل.'],
    subtitles: ['Subtitle files are parsed and converted locally.', 'تُقرأ ملفات الترجمة وتُحوّل محليًا.'],
  };
  const [query, setQuery] = useState('');
  const [activeFam, setActiveFam] = useState<'all' | FamilyId>('all');
  const [view, setView] = useState<'grid' | 'matrix'>('grid');
  const [matrixFam, setMatrixFam] = useState<FamilyId>('images');
  const [hoverCell, setHoverCell] = useState<string | null>(null);

  const searchMatch = (f: FormatDef) => {
    const q = query.trim().toLowerCase().replace(/^\./, '');
    if (!q) return true;
    return (
      f.ext.includes(q) ||
      f.label.toLowerCase().includes(q) ||
      f.name.toLowerCase().includes(q) ||
      (f.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
      FAMILIES.find((x) => x.id === f.family)?.name.toLowerCase().includes(q)
    );
  };

  const filtered = useMemo(() => {
    return FORMATS.filter((f) => (activeFam === 'all' || f.family === activeFam) && searchMatch(f));
  }, [activeFam, query]);

  const visibleFamilies = FAMILIES.filter((fam) => (activeFam === 'all' || fam.id === activeFam) && filtered.some((f) => f.family === fam.id));

  const runPair = (inputExt: string, targetExt: string) => {
    const def = formatByExt(inputExt);
    const sample = SAMPLE_FILES.find((s) => s.ext === (def?.ext || inputExt)) || SAMPLE_FILES.find((s) => s.family === def?.family) || SAMPLE_FILES[0];
    addSampleJobs([sample.id], { targetExt, autoConvert: true });
    navigate('convert');
  };

  const matrixSources = formatsInFamily(matrixFam).slice(0, 12);
  const matrixTargetExts = wheelTargetsFor(matrixFam === 'audio' ? 'wav' : matrixFam === 'images' ? 'png' : matrixSources[0].ext, undefined, 10)
    .map((t) => t.ext)
    .slice(0, 9);
  // For matrix view ensure distinct common columns for family
  const matrixTargets = Array.from(new Set([...matrixTargetExts])).map((e) => formatByExt(e)!).filter(Boolean).slice(0, 9);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-8">
      <div className="border-b border-line pb-6">
        <span className="mono-label text-accent">03 · {t('Format reference & launchpad', 'دليل الصيغ والتحويل')}</span>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-6">
          <h1 className="font-display text-5xl font-semibold leading-[0.98] tracking-tight text-ink sm:text-6xl">
            {TOTAL_FAMILIES} {t('families', 'عائلة صيغ')}.
            <br />
            <em className="font-normal italic text-accent">{TOTAL_FORMATS} {t('formats', 'صيغة')}.</em>
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-muted">
            {t('Click any target chip on a card to convert a sample on your machine and download the result — or drop your own files into Convert.', 'اضغط على أي صيغة لتحويل ملف تجريبي على جهازك وتنزيل النتيجة، أو اسحب ملفاتك إلى صفحة التحويل.')}
          </p>
        </div>

        {/* Search & view controls */}
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search formats: try HEIC, LaTeX, SRT, FLAC, DjVu, EPUB, XPS, Pages…', 'ابحث عن صيغة مثل HEIC أو LaTeX أو SRT أو FLAC أو EPUB…')}
              className="h-12 w-full rounded-lg border border-line-strong bg-card pl-10 pr-10 text-sm text-ink placeholder:text-faint outline-none focus:border-accent"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-line-strong bg-card p-1 md:justify-start">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${view === 'grid' ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> {t('Cards', 'بطاقات')}
            </button>
            <button
              type="button"
              onClick={() => setView('matrix')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${view === 'matrix' ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}
            >
              <Table2 className="h-3.5 w-3.5" /> {t('Matrix', 'جدول')}
            </button>
          </div>
        </div>

        {/* Family filter pills */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveFam('all')}
            className={`rounded-full border px-3 py-1.5 font-mono text-xs transition ${
              activeFam === 'all' ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-card text-ink hover:border-ink'
            }`}
          >
            {t('All families', 'كل العائلات')} <span className="opacity-70">({TOTAL_FORMATS})</span>
          </button>
          {FAMILIES.map((fam) => (
            <button
              key={fam.id}
              type="button"
              onClick={() => {
                setActiveFam(fam.id);
                setMatrixFam(fam.id);
              }}
              className={`rounded-full border px-3 py-1.5 font-mono text-xs transition ${
                activeFam === fam.id ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-muted hover:text-ink hover:border-line-strong'
              }`}
            >
              {familyNames[fam.id]} <span className="opacity-60">({formatsInFamily(fam.id).length})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-card/80 px-4 py-2.5 font-mono text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-moss" /> {t('Local native = encoded/decoded exactly here', 'محلي مباشر = ترميز وفك ترميز الصيغة على هذا الجهاز')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" /> {t('Desktop codec = native engine in Mac/Win/Linux app (preview uses open sibling or sample)', 'محرك سطح المكتب = محرك أصلي في تطبيق Mac أو Windows أو Linux (قد تستخدم المعاينة صيغة بديلة أو ملفًا تجريبيًا)')}
        </span>
        <span className="ml-auto text-moss">{t('100% offline in every case', 'يعمل دون اتصال بالإنترنت')}</span>
      </div>

      {view === 'grid' ? (
        <div className="mt-8 space-y-12">
          {visibleFamilies.length === 0 && (
            <div className="rounded-xl border border-line bg-card p-12 text-center">
              <p className="font-display text-2xl font-semibold text-ink">{t(`No formats matched “${query}”.`, `لم نعثر على صيغ تطابق «${query}».`)}</p>
              <p className="mt-2 text-sm text-muted">{t('Try an extension like pdf, webp, mobi, ass or vtt.', 'جرّب امتدادًا مثل pdf أو webp أو mobi أو ass أو vtt.')}</p>
              <PaperButton className="mt-4" variant="outline" onClick={() => { setQuery(''); setActiveFam('all'); }}>
                {t('Clear search', 'مسح البحث')}
              </PaperButton>
            </div>
          )}

          {visibleFamilies.map((fam) => {
            const list = filtered.filter((f) => f.family === fam.id);
            return (
              <section key={fam.id}>
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong pb-4">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg font-mono text-sm font-bold text-white" style={{ background: fam.accent }}>
                      {String(formatsInFamily(fam.id).length).padStart(2, '0')}
                    </div>
                    <div>
                      <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">{familyNames[fam.id]}</h2>
                      <p className="mt-0.5 text-xs text-muted">{localized(language, familyDescriptions[fam.id][0], familyDescriptions[fam.id][1])}</p>
                    </div>
                  </div>
                  <div className="max-w-xl font-mono text-[11px] leading-relaxed text-muted">{localized(language, familyCapabilities[fam.id][0], familyCapabilities[fam.id][1])}</div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {list.map((f) => {
                    const sample = SAMPLE_FILES.find((s) => s.ext === f.ext)!;
                    const targets = compatibleTargets(f.ext)
                      .filter((t) => t.ext !== f.ext)
                      .slice(0, 4);
                    return (
                      <div key={f.ext} className="group flex flex-col justify-between rounded-xl border border-line-strong bg-card p-4 transition hover:border-ink hover:shadow-sm">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <ExtBadge ext={f.ext} size="md" />
                              <div>
                                <div className="text-[13px] font-semibold text-ink">{f.name}</div>
                                <div className="font-mono text-[10px] text-muted">.{f.ext}</div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[9px] uppercase tracking-wider">
                            <span
                              className={`rounded px-1.5 py-0.5 ${f.readLocal === 'native' ? 'bg-moss-soft text-moss' : 'bg-sand text-muted'}`}
                              title={f.localReason || 'Decoded locally in this browser'}
                            >
                              {f.readLocal === 'native' ? t('Reads real files', 'يقرأ الملفات الأصلية') : t('Desktop reader', 'قارئ سطح المكتب')}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 ${f.writeLocal === 'native' ? 'bg-moss-soft text-moss' : 'bg-accent-soft text-accent-deep'}`}
                              title={f.note || 'Writes exact format locally'}
                            >
                              {f.writeLocal === 'native' ? t('Writes exact', 'يكتب الصيغة نفسها') : t(`Preview saves .${f.siblingExt || 'sibling'}`, `تحفظ المعاينة بصيغة .${f.siblingExt || 'بديلة'}`)}
                            </span>
                          </div>
                          {f.note && <p className="mt-2 text-[11px] leading-snug text-muted">{f.note}</p>}
                        </div>

                        <div className="mt-4 border-t border-line pt-3">
                          <div className="mb-1.5 font-mono text-[10px] text-muted">{t(`Convert to (sample ${f.label}):`, `حوّل عينة ${f.label} إلى:`)}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {targets.map((t) => (
                              <button
                                key={t.ext}
                                type="button"
                                onClick={() => runPair(f.ext, t.ext)}
                                className="btn-tactile rounded border border-line bg-paper px-2 py-1 font-mono text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent hover:text-[#fff8ee]"
                                title={`Convert sample ${sample?.name || f.label} → ${t.label}`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Prompt to drop own files */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line-strong bg-sand/50 p-5">
            <div className="flex items-center gap-3">
              <Info className="h-5 w-5 text-accent" />
              <div>
                <div className="font-semibold text-ink">{t('Have your own file of one of these formats?', 'هل لديك ملف بإحدى هذه الصيغ؟')}</div>
                <div className="text-xs text-muted">{t('Bring it to the bench — nothing uploads, and originals stay right where they are.', 'أضفه إلى مساحة التحويل؛ لن يتم رفعه وستبقى الملفات الأصلية كما هي.')}</div>
              </div>
            </div>
            <PaperButton variant="primary" onClick={openFilePicker}>
              <FolderInput className="h-4 w-4" /> {t('Choose your files', 'اختر ملفاتك')}
            </PaperButton>
          </div>
        </div>
      ) : (
        /* MATRIX VIEW */
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {FAMILIES.map((fam) => (
              <button
                key={fam.id}
                type="button"
                onClick={() => setMatrixFam(fam.id)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${matrixFam === fam.id ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-muted hover:text-ink'}`}
              >
                {fam.short}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-line-strong bg-card">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-sand/50 font-mono text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-3">{t('From ↓ / To →', 'من ↓ / إلى →')}</th>
                  {matrixTargets.map((t) => (
                    <th key={t.ext} className="px-3 py-3 text-center">
                      <span className="text-ink font-bold">{t.label}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixSources.map((src) => {
                  const rowTargets = compatibleTargets(src.ext);
                  return (
                    <tr key={src.ext} className="border-b border-line last:border-b-0 hover:bg-sand/30">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <ExtBadge ext={src.ext} size="sm" />
                          <div>
                            <div className="text-xs font-semibold text-ink">{src.label}</div>
                            <div className="font-mono text-[10px] text-muted">{src.readLocal === 'native' ? t('Real file OK', 'يعمل مع الملف') : t('Sample works', 'يعمل مع عينة')}</div>
                          </div>
                        </div>
                      </td>
                      {matrixTargets.map((t) => {
                        const cellKey = `${src.ext}->${t.ext}`;
                        const isSupported = src.ext === t.ext || rowTargets.some((x) => x.ext === t.ext);
                        return (
                          <td key={t.ext} className="px-3 py-2.5 text-center">
                            {isSupported ? (
                              <button
                                type="button"
                                onMouseEnter={() => setHoverCell(cellKey)}
                                onMouseLeave={() => setHoverCell(null)}
                                onClick={() => runPair(src.ext, t.ext)}
                                title={`Convert sample ${src.label} → ${t.label} locally`}
                                className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md font-mono text-xs transition ${
                                  hoverCell === cellKey ? 'bg-accent text-[#fff8ee] scale-110' : 'bg-moss-soft/70 text-moss hover:bg-accent hover:text-[#fff8ee]'
                                }`}
                              >
                                {src.ext === t.ext ? '↻' : '✓'}
                              </button>
                            ) : (
                              <span className="font-mono text-xs text-line-strong">·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="flex items-center gap-2 font-mono text-xs text-muted">
            <ArrowRight className="h-3.5 w-3.5 text-accent" /> {t('Click any ✓ cell to convert a sample file with that exact pair on Convert.', 'انقر على أي علامة ✓ لتحويل عينة باستخدام زوج الصيغ المحدد.')}
          </p>
        </div>
      )}
    </div>
  );
};
