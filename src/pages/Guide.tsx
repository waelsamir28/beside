import React from 'react';
import { useApp } from '../context/AppContext';
import { PaperButton } from '../components/ui';
import { localized } from '../i18n';
import { ArrowRight, CircleHelp, Disc, FolderOpen, Settings2, ShieldCheck } from 'lucide-react';

export const Guide: React.FC = () => {
  const { settings, navigate, openFilePicker } = useApp();
  const ar = settings.language === 'ar';
  const t = (english: string, arabic: string) => localized(settings.language, english, arabic);
  const steps = [
    {
      icon: <FolderOpen className="h-5 w-5 text-accent" />,
      title: t('Add files', 'أضف الملفات'),
      body: t(
        'Choose files from the Home or Convert page, or drag them into the app. You can add several files or a whole folder.',
        'اختر الملفات من الصفحة الرئيسية أو صفحة التحويل، أو اسحبها إلى البرنامج. يمكنك إضافة ملفات متعددة أو مجلد كامل.',
      ),
    },
    {
      icon: <Disc className="h-5 w-5 text-accent" />,
      title: t('Use the format wheel', 'استخدم دائرة الصيغ'),
      body: t(
        'In the Windows desktop app, hold Ctrl and drag a file from Explorer to show the wheel. In the app, hold the configured shortcut (Ctrl by default) and release over a format. You can also click a format.',
        'في تطبيق ويندوز، اضغط Ctrl واسحب ملفًا من مستكشف الملفات لإظهار الدائرة. داخل البرنامج، اضغط مطولًا على مفتاح الاختصار (Ctrl افتراضيًا) وأفلته فوق الصيغة، أو اضغط على الصيغة مباشرة.',
      ),
    },
    {
      icon: <ArrowRight className="h-5 w-5 text-accent" />,
      title: t('Convert and find your result', 'حوّل واعثر على النتيجة'),
      body: t(
        'Choose a target format and let the local conversion finish. Desktop conversions are saved beside the original by default; browser preview downloads the result.',
        'اختر صيغة الإخراج وانتظر انتهاء التحويل المحلي. يحفظ تطبيق سطح المكتب النتيجة بجوار الملف الأصلي افتراضيًا، أما نسخة المتصفح فتنزّلها إلى جهازك.',
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-8 sm:px-6 lg:px-8">
      <header className="border-b border-line pb-6">
        <span className="mono-label text-accent">{t('BESIDE · QUICK START', 'BESIDE · دليل البدء')}</span>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
          {t('A clear guide to your file tools.', 'دليلك لاستخدام أدوات الملفات.')}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          {t(
            'Convert files on your own device, customize the app, and keep the original files unchanged.',
            'حوّل الملفات على جهازك، واضبط البرنامج كما تحب، مع الحفاظ على الملفات الأصلية دون تغيير.',
          )}
        </p>
      </header>

      <section className="mt-7 grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <article key={step.title} className="rounded-xl border border-line-strong bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft">{step.icon}</span>
              <span className="mono-label text-muted">{String(index + 1).padStart(2, '0')}</span>
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">{step.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-7 grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-accent" />
            <h2 className="font-display text-xl font-semibold text-ink">{t('Personalize Beside', 'خصّص برنامج Beside')}</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t(
              'Open Settings to change the language, light or dark mode, color theme, font, default conversion options, and the wheel shortcut, size, colors, and animation.',
              'افتح الإعدادات لتغيير اللغة والوضع الفاتح أو الداكن والألوان والخط وخيارات التحويل الافتراضية، وكذلك اختصار الدائرة وحجمها وألوانها وحركتها.',
            )}
          </p>
          <PaperButton className="mt-4" variant="outline" onClick={() => navigate('settings')}>
            {t('Open settings', 'فتح الإعدادات')} <ArrowRight className="h-4 w-4" />
          </PaperButton>
        </article>

        <article className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-moss" />
            <h2 className="font-display text-xl font-semibold text-ink">{t('Local conversion and formats', 'التحويل المحلي والصيغ')}</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t(
              'Files are processed locally. Available conversions depend on the source, target, and installed engines. LibreOffice is optional and must be installed separately for additional office-document conversions.',
              'تُعالج الملفات محليًا. تعتمد التحويلات المتاحة على صيغة المصدر والهدف ومحركات التحويل المثبتة. LibreOffice اختياري ويجب تثبيته منفصلًا لإتاحة تحويلات إضافية لمستندات المكتب.',
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <PaperButton variant="primary" onClick={openFilePicker}>
              {t('Choose files', 'اختيار ملفات')}
            </PaperButton>
            <PaperButton variant="outline" onClick={() => navigate('formats')}>
              <CircleHelp className="h-4 w-4" /> {t('Browse formats', 'استعراض الصيغ')}
            </PaperButton>
          </div>
        </article>
      </section>

      <aside className="mt-5 rounded-lg border border-accent/30 bg-accent-soft/40 p-4 text-sm leading-relaxed text-ink">
        {ar
          ? 'ملاحظة: قد تعرض بعض الصيغ أهدافًا توضيحية لا تدعم كل أنواع التحويل. راجع صفحة الصيغ، وثبّت LibreOffice لتحويلات مستندات المكتب التي تتطلبه.'
          : 'Note: Some formats show example targets that may not support every conversion. Check the Formats page, and install LibreOffice for office conversions that require it.'}
      </aside>
    </div>
  );
};
