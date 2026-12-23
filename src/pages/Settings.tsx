import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import PresetsPanel from '../components/PresetsPanel';
import { PaperButton } from '../components/ui';
import { Sun, Moon, RotateCcw, Keyboard, Sliders, Layers, Disc, Languages, Bell, FolderOpen, Rocket, MousePointerClick } from 'lucide-react';
import { translate } from '../i18n';

export const Settings: React.FC = () => {
  const { settings, updateSettings, presets, updatePresets, resetPresets, factoryReset, pushToast } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const [libreOfficePath, setLibreOfficePath] = useState<string | null | undefined>(undefined);
  const language = settings.language;

  useEffect(() => {
    const electronRequire = (window as Window & {
      require?: (id: string) => { ipcRenderer: { invoke: (channel: string) => Promise<string | null> } };
    }).require;
    if (!electronRequire) {
      setLibreOfficePath(null);
      return;
    }
    let active = true;
    electronRequire('electron').ipcRenderer.invoke('libreoffice:available')
      .then((installPath) => {
        if (active) setLibreOfficePath(installPath);
      })
      .catch((error: unknown) => {
        if (active) {
          setLibreOfficePath(null);
          pushToast({ title: 'Could not check LibreOffice', body: error instanceof Error ? error.message : 'Please try again.', tone: 'accent' });
        }
      });
    return () => {
      active = false;
    };
  }, [pushToast]);

  const chooseOutputFolder = async () => {
    const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { invoke: (channel: string) => Promise<string | null> } } }).require;
    if (!electronRequire) {
      pushToast({ title: 'Desktop app required', body: 'Choose a default output folder from the installed Beside app.', tone: 'accent' });
      return;
    }
    try {
      const folder = await electronRequire('electron').ipcRenderer.invoke('dialog:chooseOutputFolder');
      if (folder) updatePresets({ outputMode: 'custom', customFolder: folder });
    } catch (error) {
      pushToast({ title: 'Could not choose output folder', body: error instanceof Error ? error.message : 'Please try again.', tone: 'accent' });
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 pt-8 sm:px-6 lg:px-8">
      <div className="border-b border-line pb-5">
        <span className="mono-label text-accent">{language === 'ar' ? 'التفضيلات · محفوظة على هذا الجهاز' : 'Preferences · saved locally on this device'}</span>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{translate(language, 'settings')}</h1>
      </div>

      {/* Appearance */}
      <section className="mt-8 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Languages className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'اللغة' : 'Language'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{language === 'ar' ? 'غيّر لغة الواجهة واتجاهها.' : 'Switch the interface language and direction.'}</p>
        </div>
        <div className="lg:col-span-8 flex gap-3 rounded-xl border border-line-strong bg-card p-5">
          {([['en', 'English'], ['ar', 'العربية']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => updateSettings({ language: id })}
              className={`btn-tactile rounded-lg border px-5 py-2.5 text-sm font-semibold ${settings.language === id ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper text-ink hover:border-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Rocket className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'بدء التشغيل والتكامل' : 'Startup & integrations'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{language === 'ar' ? 'اختيارات اختيارية لويندوز. يمكن تغييرها أو إيقافها في أي وقت.' : 'Optional Windows features. Change or disable them at any time.'}</p>
        </div>
        <div className="lg:col-span-8 space-y-3 rounded-xl border border-line-strong bg-card p-5">
          {([
            ['startOnLogin', language === 'ar' ? 'تشغيل Beside عند تسجيل الدخول إلى ويندوز' : 'Start Beside when I sign in to Windows', <Rocket className="h-4 w-4 text-accent" />],
            ['contextMenuEnabled', language === 'ar' ? 'إضافة «التحويل باستخدام Beside» لقائمة الزر الأيمن' : 'Add “Convert with Beside” to the right-click menu', <MousePointerClick className="h-4 w-4 text-accent" />],
            ['notifyOnComplete', language === 'ar' ? 'إظهار إشعار عند اكتمال التحويل' : 'Show a desktop notification when conversions finish', <Bell className="h-4 w-4 text-accent" />],
          ] as const).map(([key, label, icon]) => (
            <div key={key} className="flex items-center justify-between gap-4 rounded-md border border-line bg-paper px-3 py-3">
              <span className="flex items-center gap-2 text-xs text-ink">{icon}{label}</span>
              <button
                type="button"
                role="switch"
                aria-label={label}
                aria-checked={settings[key]}
                onClick={() => updateSettings({ [key]: !settings[key] })}
                className={`relative h-5 w-9 shrink-0 rounded-full transition ${settings[key] ? 'bg-moss' : 'bg-line-strong'}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${settings[key] ? 'left-4.5' : 'left-0.5'}`} />
              </button>
            </div>
          ))}
          <p className="font-mono text-[10px] leading-relaxed text-muted">
            {language === 'ar' ? 'تكامل قائمة الزر الأيمن يعمل في نسخة ويندوز المثبتة، ويُسجّل لحساب المستخدم الحالي فقط.' : 'The context-menu integration is available in the installed Windows app and applies only to your user account.'}
          </p>
          <div className="rounded-md border border-line bg-paper px-3 py-3 text-xs">
            <div className="font-semibold text-ink">{language === 'ar' ? 'محرك LibreOffice' : 'LibreOffice conversion engine'}</div>
            {libreOfficePath ? (
              <p className="mt-1 break-all font-mono text-[10px] text-muted">
                {language === 'ar' ? 'تم اكتشافه — التحويل المكتبي يستخدم LibreOffice.' : 'Detected — office document conversions use LibreOffice.'}
                <br />{libreOfficePath}
              </p>
            ) : (
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                {libreOfficePath === undefined
                  ? (language === 'ar' ? 'جارٍ التحقق...' : 'Checking...')
                  : (language === 'ar' ? 'لم يتم اكتشاف LibreOffice. ثبّته لتفعيل تحويلات مستندات Office الإضافية؛ بقية المحولات المحلية تظل متاحة.' : 'LibreOffice was not detected. Install it for additional Office document conversions; other local converters remain available.')}
              </p>
            )}
            {!libreOfficePath && (
              <a
                href="https://www.libreoffice.org/download/download-libreoffice/"
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block font-semibold text-accent underline underline-offset-2"
              >
                {language === 'ar' ? 'تنزيل LibreOffice الرسمي' : 'Download LibreOffice'}
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <FolderOpen className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'مجلد الحفظ الافتراضي' : 'Default output folder'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{language === 'ar' ? 'اختر مجلدًا للحفظ. اختيار «مجلد مخصص» من إعدادات التحويل يستخدم هذا المسار.' : 'Pick a folder. Choosing “Custom folder” in conversion presets will use this location.'}</p>
        </div>
        <div className="lg:col-span-8 flex flex-wrap items-center gap-3 rounded-xl border border-line-strong bg-card p-5">
          <code className="min-w-0 flex-1 truncate rounded border border-line bg-paper px-3 py-2 text-xs text-ink">{presets.customFolder}</code>
          <PaperButton variant="outline" onClick={() => void chooseOutputFolder()}>
            <FolderOpen className="h-4 w-4" /> {language === 'ar' ? 'اختيار مجلد' : 'Choose folder'}
          </PaperButton>
          <button
            type="button"
            onClick={() => updatePresets({ outputMode: 'custom' })}
            className={`rounded-md px-3 py-2 text-xs font-semibold ${presets.outputMode === 'custom' ? 'bg-moss text-white' : 'border border-line text-ink hover:border-moss'}`}
          >
            {presets.outputMode === 'custom' ? (language === 'ar' ? 'مفعّل' : 'In use') : (language === 'ar' ? 'استخدامه للحفظ' : 'Use for output')}
          </button>
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Sun className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'المظهر' : 'Appearance'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{language === 'ar' ? 'اختر المظهر الفاتح أو الداكن لكل صفحات البرنامج.' : 'Choose a light or dark appearance for every page.'}</p>
        </div>
        <div className="lg:col-span-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(
            [
              { id: 'light' as const, title: language === 'ar' ? 'ورقي (فاتح)' : 'Paper (Light)', sub: language === 'ar' ? 'خلفية كريمية · نص داكن' : 'Cream stock · espresso ink · tangerine' },
              { id: 'dark' as const, title: language === 'ar' ? 'حبر (داكن)' : 'Ink (Dark)', sub: language === 'ar' ? 'خلفية فحمية · نص فاتح' : 'Charcoal paper · cream ink · bright moss' },
            ]
          ).map((t) => {
            const active = settings.theme === t.id;
            const isLight = t.id === 'light';
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateSettings({ theme: t.id })}
                className={`rounded-xl border-2 p-4 text-left transition ${active ? 'border-accent ring-2 ring-accent/25' : 'border-line-strong hover:border-ink'}`}
              >
                <div
                  className="overflow-hidden rounded-lg border p-3"
                  style={{
                    background: isLight ? '#F3EDE2' : '#171613',
                    borderColor: isLight ? '#D6CCB9' : '#353028',
                    color: isLight ? '#1E1C18' : '#F1EBDF',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-semibold">Beside</span>
                    <span className="rounded-full px-2 py-0.5 font-mono text-[9px]" style={{ background: isLight ? '#DFE8D6' : '#24311F', color: isLight ? '#466E3F' : '#8DB37C' }}>
                      Offline
                    </span>
                  </div>
                  <div className="mt-2 rounded border p-2 font-mono text-[10px]" style={{ background: isLight ? '#FBF7EF' : '#201E1A', borderColor: isLight ? '#D6CCB9' : '#353028' }}>
                    report.pdf → <span style={{ color: isLight ? '#E05226' : '#F26137' }}>report.docx</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-ink">{t.title}</div>
                    <div className="font-mono text-[10px] text-muted">{t.sub}</div>
                  </div>
                  {t.id === 'light' ? <Sun className={`h-4 w-4 ${active ? 'text-accent' : 'text-muted'}`} /> : <Moon className={`h-4 w-4 ${active ? 'text-accent' : 'text-muted'}`} />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Sun className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'ألوان البرنامج' : 'App color theme'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {language === 'ar' ? 'غيّر ألوان الواجهة بالكامل. يُحفظ اختيارك على هذا الجهاز.' : 'Change the accent colors across the app. Your choice is saved on this device.'}
          </p>
        </div>
        <div className="lg:col-span-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            ['paper', language === 'ar' ? 'ورقي' : 'Paper', '#e05226', '#f3ede2'],
            ['ocean', language === 'ar' ? 'محيطي' : 'Ocean', '#178b9b', '#e4f3f4'],
            ['berry', language === 'ar' ? 'توتي' : 'Berry', '#a64b91', '#f4e8f1'],
            ['forest', language === 'ar' ? 'غابة' : 'Forest', '#466e3f', '#e5ecdF'],
          ] as const).map(([id, label, accent, surface]) => (
            <button
              key={id}
              type="button"
              onClick={() => updateSettings({ appColorTheme: id })}
              aria-pressed={settings.appColorTheme === id}
              className={`rounded-xl border p-3 text-start transition ${settings.appColorTheme === id ? 'border-accent ring-2 ring-accent/25' : 'border-line-strong hover:border-ink'}`}
            >
              <span className="flex h-12 items-center justify-center gap-2 rounded-lg border border-line" style={{ background: surface }}>
                <span className="h-5 w-5 rounded-full" style={{ background: accent }} />
                <span className="h-5 w-10 rounded" style={{ background: accent, opacity: 0.35 }} />
              </span>
              <span className="mt-2 block text-center text-xs font-semibold text-ink">{label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Languages className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'خط الواجهة' : 'Interface font'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {language === 'ar' ? 'اختر نمط الخط. يستخدم البرنامج الخطوط المتاحة على جهازك ويعمل دون إنترنت.' : 'Choose a type style. The app uses fonts available on your device and stays offline.'}
          </p>
        </div>
        <div className="lg:col-span-8 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            ['system', language === 'ar' ? 'النظام' : 'System', language === 'ar' ? 'واضح ومتوازن' : 'Clear and balanced'],
            ['serif', language === 'ar' ? 'كلاسيكي' : 'Classic serif', language === 'ar' ? 'طابع تحريري' : 'Editorial feel'],
            ['rounded', language === 'ar' ? 'مستدير' : 'Rounded', language === 'ar' ? 'ودود وسهل القراءة' : 'Friendly and readable'],
            ['mono', language === 'ar' ? 'تقني' : 'Technical', language === 'ar' ? 'أحادي المسافة' : 'Monospaced'],
          ] as const).map(([id, label, description]) => (
            <button
              key={id}
              type="button"
              onClick={() => updateSettings({ fontFamily: id })}
              aria-pressed={settings.fontFamily === id}
              className={`rounded-lg border p-3 text-start transition ${settings.fontFamily === id ? 'border-accent bg-accent-soft/40' : 'border-line bg-card hover:border-line-strong'}`}
            >
              <span className={`app-font-${id} block text-base font-semibold text-ink`}>{label} — Beside 123</span>
              <span className="mt-1 block text-xs text-muted">{description}</span>
            </button>
          ))}
          <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
            {language === 'ar' ? 'ملاحظة: لا يتم تنزيل خطوط خارجية؛ قد يختلف الخط المعروض حسب الخطوط المثبتة في نظام التشغيل.' : 'No external fonts are downloaded; the rendered typeface depends on fonts installed in your operating system.'}
          </p>
        </div>
      </section>

      {/* Format wheel */}
      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Disc className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'دائرة الصيغ' : 'Format wheel'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{language === 'ar' ? 'اختر مفتاح إظهار الدائرة وحجمها وطريقة إسقاط الملفات.' : 'Choose the shortcut key, wheel size, and drop behavior.'}</p>
          <div className="mt-3 rounded-lg border border-line bg-card p-3 font-mono text-[11px] leading-relaxed text-muted">
            {language === 'ar'
              ? <>أفلت المفتاح فوق إحدى الصيغ للتحويل فورًا. أفلت فوق مركز الدائرة لإبقائها مفتوحة ثم اختر الصيغة. اضغط <kbd className="kbd">Esc</kbd> للإغلاق.</>
              : <>Release the key while hovering a wedge to convert immediately. Release on the center hub to pin the wheel open and click at your own pace. Press <kbd className="kbd">Esc</kbd> to close.</>}
          </div>
        </div>
        <div className="lg:col-span-8 space-y-5 rounded-xl border border-line-strong bg-card p-5">
          <div>
            <div className="mono-label mb-2 text-muted">{language === 'ar' ? 'مفتاح إظهار الدائرة (لا يعمل أثناء الكتابة في الحقول)' : 'Summon key (ignored while typing in inputs)'}</div>
            <div className="flex flex-wrap gap-2">
              {(['Ctrl', 'Space', 'Alt', 'Shift'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => updateSettings({ wheelKey: k })}
                  className={`btn-tactile rounded-lg border px-4 py-2 text-xs font-semibold ${
                    settings.wheelKey === k ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper text-ink hover:border-ink'
                  }`}
                >
                  {language === 'ar' ? 'اضغط مطولًا ' : 'Hold '}{k === 'Alt' ? 'Alt / Option' : k}
                </button>
              ))}
            </div>
            <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted">
              {language === 'ar'
                ? settings.wheelKey === 'Ctrl'
                  ? 'في تطبيق ويندوز، اسحب الملف مع الضغط على Ctrl لعرض الدائرة فوق النوافذ الأخرى. يظل Beside قيد التشغيل في شريط النظام.'
                  : 'عرض دائرة السحب من مستكشف ويندوز يحتاج اختيار Ctrl كمفتاح الإظهار.'
                : settings.wheelKey === 'Ctrl'
                  ? 'In the Windows app, hold Ctrl while dragging a file to show the wheel over other windows. Beside stays running in the system tray.'
                  : 'To show the wheel while dragging from Windows Explorer, choose Ctrl as the summon key.'}
            </p>
          </div>

          <div>
            <div className="mono-label mb-2 text-muted">{language === 'ar' ? 'حجم الدائرة' : 'Wheel diameter'}</div>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['compact', language === 'ar' ? 'صغير' : 'Compact', language === 'ar' ? 'للشاشات الصغيرة' : 'Small hands & small screens'],
                  ['default', language === 'ar' ? 'متوازن' : 'Balanced', language === 'ar' ? 'موصى به' : 'Recommended'],
                  ['large', language === 'ar' ? 'واسع' : 'Spacious', language === 'ar' ? 'مساحة أكبر' : 'Big trackpad sweeps'],
                ] as const
              ).map(([id, name, sub]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSettings({ wheelSize: id })}
                  className={`rounded-lg border p-3 text-left transition ${
                    settings.wheelSize === id ? 'border-accent bg-accent-soft/40' : 'border-line bg-paper hover:border-line-strong'
                  }`}
                >
                  <div className="mx-auto mb-2 flex h-12 items-center justify-center">
                    <div
                      className={`rounded-full border-2 border-accent bg-card ${id === 'compact' ? 'h-7 w-7' : id === 'default' ? 'h-9 w-9' : 'h-11 w-11'}`}
                    />
                  </div>
                  <div className="text-center text-xs font-semibold text-ink">{name}</div>
                  <div className="mt-0.5 text-center font-mono text-[9px] text-muted">{sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md border border-line bg-paper px-3 py-3">
            <div>
              <div className="text-xs font-semibold text-ink">{language === 'ar' ? 'حركة الدائرة' : 'Wheel animation'}</div>
              <p className="mt-1 text-[10px] text-muted">{language === 'ar' ? 'حركة الظهور ومؤشر التحويل الدوار' : 'Entrance motion and rotating conversion indicator'}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={language === 'ar' ? 'حركة الدائرة' : 'Wheel animation'}
              aria-checked={settings.wheelAnimation}
              onClick={() => updateSettings({ wheelAnimation: !settings.wheelAnimation })}
              className={`relative h-5 w-9 shrink-0 rounded-full transition ${settings.wheelAnimation ? 'bg-moss' : 'bg-line-strong'}`}
            >
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${settings.wheelAnimation ? 'left-4.5' : 'left-0.5'}`} />
            </button>
          </div>

          <div>
            <div className="mono-label mb-2 text-muted">{language === 'ar' ? 'ثيم الدائرة' : 'Wheel theme'}</div>
            <div className="grid grid-cols-3 gap-3">
              {([
                ['paper', language === 'ar' ? 'ورقي' : 'Paper', '#FBF7EF', '#E05226', '#1E1C18'],
                ['ocean', language === 'ar' ? 'محيطي' : 'Ocean', '#EAF6F7', '#178B9B', '#15383D'],
                ['berry', language === 'ar' ? 'توتي' : 'Berry', '#281D32', '#D875BF', '#F8EAF8'],
              ] as const).map(([id, name, surface, accent, ink]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSettings({ wheelTheme: id })}
                  aria-pressed={settings.wheelTheme === id}
                  className={`rounded-lg border p-3 text-left transition ${settings.wheelTheme === id ? 'border-accent ring-2 ring-accent/25' : 'border-line hover:border-line-strong'}`}
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2" style={{ background: surface, borderColor: ink }}>
                    <div className="h-5 w-5 rounded-full border-4" style={{ borderColor: accent }} />
                  </div>
                  <div className="mt-2 text-center text-xs font-semibold text-ink">{name}</div>
                </button>
              ))}
            </div>
            <p className="mt-2 font-mono text-[10px] text-muted">
              {language === 'ar' ? 'تظهر الدائرة بحركة انبثاق، وتدور مع مؤشر تقدم حي أثناء التحويل.' : 'The wheel blooms in, then rotates with a live progress indicator while converting.'}
            </p>
          </div>
        </div>
      </section>

      {/* Batch & engine */}
      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Layers className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'التحويلات والسجل' : 'Batch & history'}</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{language === 'ar' ? 'عدد الملفات التي تُحوّل بالتوازي وما يحتفظ به هذا الجهاز.' : 'How many files convert at once and what this device remembers.'}</p>
        </div>
        <div className="lg:col-span-8 space-y-3 rounded-xl border border-line-strong bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper px-3 py-2.5">
            <div>
                <div className="text-xs font-semibold text-ink">{language === 'ar' ? 'مهام التحويل المتوازية' : 'Parallel conversion jobs'}</div>
                <div className="font-mono text-[10px] text-muted">{language === 'ar' ? 'عمليات أكثر تسرّع التحويل على المعالجات متعددة الأنوية' : 'More workers = faster batches on multi-core CPUs'}</div>
            </div>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => updateSettings({ concurrency: n })}
                  className={`h-8 w-8 rounded font-mono text-xs font-bold ${settings.concurrency === n ? 'bg-ink text-paper' : 'bg-sand text-ink hover:bg-line'}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {(
            [
              ['autoConvertOnDrop', language === 'ar' ? 'تحويل الملفات تلقائيًا عند إسقاطها' : 'Auto-convert files the moment they land on drop zones', settings.autoConvertOnDrop],
              ['keepHistory', language === 'ar' ? 'حفظ سجل التحويلات الأخيرة (أسماء الملفات وأحجامها فقط)' : 'Keep “Recent conversions” (filenames & sizes only) in localStorage', settings.keepHistory],
            ] as const
          ).map(([key, label, val]) => (
            <div key={key} className="flex items-center justify-between rounded-md border border-line bg-paper px-3 py-2.5">
              <span className="text-xs text-ink">{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={val}
                onClick={() => updateSettings({ [key]: !val })}
                className={`relative h-5 w-9 rounded-full transition ${val ? 'bg-moss' : 'bg-line-strong'}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${val ? 'left-4.5' : 'left-0.5'}`} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Presets */}
      <section className="mt-10 border-t border-line pt-8">
        <div className="flex items-center gap-2 pb-4 text-ink">
          <Sliders className="h-4 w-4 text-accent" />
          <h2 className="font-display text-2xl font-semibold">{language === 'ar' ? 'إعدادات التحويل الافتراضية' : 'Default presets'}</h2>
        </div>
        <div className="overflow-hidden rounded-xl border border-line-strong bg-card">
          <PresetsPanel values={presets} onChange={updatePresets} onReset={resetPresets} />
        </div>
      </section>

      {/* Shortcuts & factory reset */}
      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 pb-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center gap-2 text-ink">
            <Keyboard className="h-4 w-4 text-accent" />
            <h3 className="font-display text-xl font-semibold">{language === 'ar' ? 'اختصارات لوحة المفاتيح' : 'Keyboard reference'}</h3>
          </div>
          <div className="mt-3 divide-y divide-line text-xs">
            {[
              [`${language === 'ar' ? 'اضغط مطولًا' : 'Hold'} ${settings.wheelKey === 'Alt' ? 'Alt / Option' : settings.wheelKey}`, language === 'ar' ? 'إظهار الدائرة عند المؤشر' : 'Bloom wheel at cursor'],
              ['Ctrl / Cmd + O', language === 'ar' ? 'اختيار ملفات' : 'Choose files'],
              ['Ctrl / Cmd + ,', language === 'ar' ? 'فتح الإعدادات' : 'Open this page'],
              ['?', language === 'ar' ? 'عرض الاختصارات' : 'Shortcut sheet'],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between py-2">
                <span className="text-muted">{v}</span>
                <span className="kbd">{k}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-line bg-card p-5">
          <div>
            <h3 className="font-display text-xl font-semibold text-ink">{language === 'ar' ? 'إعادة ضبط تفضيلات Beside' : 'Reset Beside preferences'}</h3>
            <p className="mt-1 text-xs text-muted">{language === 'ar' ? 'استعادة الإعدادات الافتراضية ومسح سجل التحويلات. لن تتأثر ملفاتك.' : 'Restore default settings and clear recent history. Files on your disk are never touched.'}</p>
          </div>
          <div className="mt-4">
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <PaperButton variant="primary" onClick={() => { factoryReset(); setConfirmReset(false); }}>{language === 'ar' ? 'تأكيد إعادة الضبط' : 'Confirm reset'}</PaperButton>
                <PaperButton variant="outline" onClick={() => setConfirmReset(false)}>{language === 'ar' ? 'إلغاء' : 'Cancel'}</PaperButton>
              </div>
            ) : (
              <PaperButton variant="outline" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-3.5 w-3.5 text-accent" /> Reset all settings
              </PaperButton>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
