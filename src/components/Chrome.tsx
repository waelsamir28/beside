import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TOTAL_FORMATS } from '../data/formats';
import { formatBytes } from '../utils/format';
import { Sun, Moon, Settings as SettingsIcon, ShieldCheck, HelpCircle, X, ArrowRight, UploadCloud, Lock } from 'lucide-react';
import { translate } from '../i18n';

export const LogoMark: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect x="3" y="7" width="18" height="24" rx="2.5" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
    <path d="M7 14H17M7 19H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M16 3H28L33 8V29C33 30.1 32.1 31 31 31H18C16.9 31 16 30.1 16 29V3Z" fill="var(--accent)" stroke="currentColor" strokeWidth="2" />
    <path d="M28 3V8H33" stroke="currentColor" strokeWidth="2" fill="none" />
    <path d="M21 17H28M21 22H26" stroke="#FFF8EE" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const Header: React.FC = () => {
  const { route, navigate, theme, toggleTheme, jobs, uploadRequestsCount, isOnline, simulatedOffline, openFilePicker, settings, updateSettings } = useApp();
  const language = settings.language;
  const activeQueue = jobs.filter((j) => j.status === 'queued' || j.status === 'working' || j.status === 'held').length;
  const workingCount = jobs.filter((j) => j.status === 'working').length;
  const offline = !isOnline || simulatedOffline;

  const tabs: { id: string; label: string; page: Parameters<typeof navigate>[0]; badge?: React.ReactNode }[] = [
    { id: 'home', label: translate(language, 'home'), page: 'home' },
    {
      id: 'convert',
      label: translate(language, 'convert'),
      page: 'convert',
      badge: activeQueue > 0 ? (
        <span className={`ml-1.5 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${workingCount ? 'bg-accent text-[#fff8ee]' : 'bg-sand text-ink'}`}>{activeQueue}</span>
      ) : undefined,
    },
    { id: 'formats', label: translate(language, 'formats'), page: 'formats', badge: <span className="ml-1 font-mono text-[10px] text-muted">{TOTAL_FORMATS}</span> },
    { id: 'integrations', label: translate(language, 'integrations'), page: 'integrations' },
    { id: 'privacy', label: translate(language, 'privacy'), page: 'privacy' },
    { id: 'guide', label: translate(language, 'guide'), page: 'guide' },
  ];

  return (
    <header className="sticky top-0 z-[80] border-b border-line bg-paper/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="btn-tactile flex items-center gap-2.5 text-left focus:outline-none"
          aria-label="Beside home"
        >
          <LogoMark size={32} />
          <div className="leading-none">
            <span className="font-display text-[25px] font-semibold tracking-tight text-ink">Beside</span>
            <span className="ml-2 hidden font-mono text-[9px] uppercase tracking-[0.16em] text-muted sm:inline">offline</span>
          </div>
        </button>

        <nav className="hidden items-center gap-0.5 md:flex" aria-label="Main pages">
          {tabs.map((t) => {
            const active = route.page === t.id || (t.id === 'privacy' && false);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(t.page)}
                className={`relative rounded-md px-3 py-2 text-[13px] font-medium transition ${
                  active ? 'bg-card text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]' : 'text-muted hover:text-ink hover:bg-sand/50'
                }`}
              >
                {t.label}
                {t.badge}
                {active && <span className="absolute inset-x-3 -bottom-[11px] h-[2px] bg-accent" />}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => navigate('privacy')}
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition sm:inline-flex ${
              offline ? 'border-moss bg-moss-soft text-moss' : 'border-line bg-card text-muted hover:text-ink'
            }`}
            title="Never uploads files — open Privacy"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${offline ? 'bg-moss' : 'bg-moss'}`} />
            <span>{offline ? translate(language, 'offlineNow') : `${uploadRequestsCount} B sent`}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('privacy')}
            className="btn-tactile inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-card text-moss sm:hidden"
            aria-label="Privacy status"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="btn-tactile inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-card px-2.5 text-xs font-medium text-ink hover:border-line-strong"
            title="Switch light / dark theme"
            aria-label="Toggle light or dark theme"
          >
            {theme === 'light' ? <Sun className="h-4 w-4 text-accent" /> : <Moon className="h-4 w-4 text-accent" />}
            <span className="hidden font-mono text-[11px] lg:inline">{theme === 'light' ? 'Paper' : 'Ink'}</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ language: settings.language === 'en' ? 'ar' : 'en' })}
            className="btn-tactile inline-flex h-9 min-w-9 items-center justify-center rounded-md border border-line bg-card px-2 text-xs font-bold text-ink hover:border-line-strong"
            title={settings.language === 'en' ? 'تحويل واجهة البرنامج إلى العربية' : 'Switch interface to English'}
            aria-label={settings.language === 'en' ? 'Switch interface to Arabic' : 'Switch interface to English'}
          >
            {settings.language === 'en' ? 'EN' : 'ع'}
          </button>

          <button
            type="button"
            onClick={() => navigate('settings')}
            className={`btn-tactile inline-flex h-9 items-center justify-center gap-1.5 rounded-md border px-2.5 transition ${
              route.page === 'settings' ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-line-strong'
            }`}
            title={`${translate(language, 'settings')} (Ctrl/Cmd + ,)`}
            aria-label={translate(language, 'settings')}
          >
            <SettingsIcon className="h-4 w-4" />
            <span className="hidden text-xs font-medium lg:inline">{translate(language, 'settings')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('beside:shortcuts'))}
            className="btn-tactile hidden h-9 w-9 items-center justify-center rounded-md border border-line bg-card text-muted hover:text-ink lg:inline-flex"
            title={translate(language, 'shortcuts')}
            aria-label={translate(language, 'shortcuts')}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile & small-screen nav row */}
      <div className="flex items-center gap-2 border-t border-line bg-paper px-3 py-1.5 md:hidden">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="flex w-max items-center gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(t.page)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  route.page === t.id ? 'bg-ink text-paper' : 'text-muted'
                }`}
              >
                {t.label}
                {t.id === 'convert' && activeQueue > 0 ? ` (${activeQueue})` : ''}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => openFilePicker()}
          className="shrink-0 rounded-md bg-accent px-2.5 py-1.5 text-xs font-semibold text-[#fff8ee]"
        >
          + {translate(language, 'chooseFiles')}
        </button>
      </div>
    </header>
  );
};

export const FooterBar: React.FC = () => {
  const { jobs, navigate, settings, stats } = useApp();
  const language = settings.language;
  const done = jobs.filter((j) => j.status === 'done').length;
  const working = jobs.filter((j) => j.status === 'working').length;
  return (
    <footer className="mt-16 border-t border-line bg-paper">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5 text-moss">
            <Lock className="h-3 w-3" /> {language === 'ar' ? 'لم تُرفع أي بيانات' : '0 bytes uploaded'}
          </span>
          <span>·</span>
          <span>macOS · Windows · Linux</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{language === 'ar' ? `اضغط ${settings.wheelKey} لفتح الدائرة` : `Hold ${settings.wheelKey} for wheel`}</span>
          <span className="hidden sm:inline">·</span>
          <a
            href="https://wa.me/201222357569"
            target="_blank"
            rel="noreferrer"
            dir="rtl"
            className="text-ink hover:text-moss"
            title={language === 'ar' ? 'تواصل مع الدعم الفني عبر واتساب' : 'Contact technical support on WhatsApp'}
          >
            الدعم الفني م / وائل سمير | 01222355769
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] text-muted">
          <button type="button" onClick={() => navigate('convert')} className="hover:text-ink">
            {translate(language, 'queue')}: {jobs.length} ({done} {translate(language, 'done')}{working ? `, ${working} ${translate(language, 'working')}` : ''})
          </button>
          <span className="hidden sm:inline">{language === 'ar' ? 'حُوّل في هذه الجلسة:' : 'Converted this session:'} {formatBytes(stats.bytesConverted)}</span>
          <button type="button" onClick={() => navigate('settings')} className="hover:text-ink">
            {language === 'ar' ? 'اختصار الدائرة:' : 'Summon:'} {settings.wheelKey}
          </button>
        </div>
      </div>
    </footer>
  );
};

export const GlobalOverlays: React.FC = () => {
  const {
    registerFilePickerRefs,
    addRealFiles,
    navigate,
    wheel,
    route,
    toasts,
    dismissToast,
    pushToast,
    openWheelAt,
    setWheelPos,
    settings,
  } = useApp();
  const language = settings.language;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const folderRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const dragCounter = useRef(0);
  const wheelOpenRef = useRef(wheel.open);
  wheelOpenRef.current = wheel.open;

  useEffect(() => {
    registerFilePickerRefs(inputRef.current, folderRef.current);
  }, [registerFilePickerRefs]);

  useEffect(() => {
    const onShortcutsEvent = () => setShortcuts((s) => !s);
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') {
        e.preventDefault();
        setShortcuts((s) => !s);
      }
    };
    window.addEventListener('beside:shortcuts', onShortcutsEvent);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('beside:shortcuts', onShortcutsEvent);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    const desktopWindow = window as Window & {
      require?: (id: string) => unknown;
    };
    const electronRequire = desktopWindow.require;
    if (!electronRequire) return;
    const ipc = (electronRequire('electron') as {
        ipcRenderer: {
          on: (channel: string, listener: (_event: unknown, payload: { filePaths: string[]; targetExt: string; source?: string; requestId?: string } | string) => void) => void;
          removeListener: (channel: string, listener: (_event: unknown, payload: { filePaths: string[]; targetExt: string; source?: string; requestId?: string } | string) => void) => void;
          send: (channel: string, payload: unknown) => void;
        };
      }).ipcRenderer;
    const fs = electronRequire('fs') as { readFileSync: (filePath: string) => Uint8Array };
    const path = electronRequire('path') as { basename: (filePath: string) => string };
    const onOpenFiles = (_event: unknown, request: { filePaths: string[]; targetExt: string; source?: string; requestId?: string } | string) => {
      if (typeof request === 'string') {
        pushToast({ title: 'Windows integration error', body: request, tone: 'accent' });
        return;
      }
      try {
        const files = request.filePaths.map((filePath) => {
          const file = new File([new Uint8Array(fs.readFileSync(filePath))], path.basename(filePath));
          Object.defineProperty(file, 'path', { value: filePath });
          return file;
        });
        if (!files.length) return;
        const jobIds = addRealFiles(files, { targetExt: request.targetExt, autoConvert: true, autoSave: true });
        if (request.source === 'drag-overlay' && request.requestId) {
          ipc.send('drag-overlay:jobs-started', { requestId: request.requestId, jobIds });
        }
        navigate('convert');
        pushToast({
          title: `Converting ${files.length} file${files.length === 1 ? '' : 's'} to ${request.targetExt.toUpperCase()}`,
          body: 'Dropped onto the format wheel. The result will be saved beside the original.',
          tone: 'accent',
        });
      } catch (error) {
        if (request.source === 'drag-overlay' && request.requestId) {
          ipc.send('drag-overlay:jobs-started', { requestId: request.requestId, jobIds: [] });
        }
        pushToast({ title: 'Could not open the selected file', body: error instanceof Error ? error.message : 'Check that the file still exists and try again.', tone: 'accent' });
      }
    };
    ipc.on('beside:open-files', onOpenFiles);
    ipc.on('integration:error', onOpenFiles);
    return () => {
      ipc.removeListener('beside:open-files', onOpenFiles);
      ipc.removeListener('integration:error', onOpenFiles);
    };
  }, [addRealFiles, navigate, pushToast]);

  useEffect(() => {
    const isFilesDrag = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');

    const onEnter = (e: DragEvent) => {
      if (!isFilesDrag(e)) return;
      dragCounter.current++;
      if (e.ctrlKey) {
        setDragActive(false);
        if (!wheelOpenRef.current) {
          wheelOpenRef.current = true;
          openWheelAt(e.clientX, e.clientY, {
            pinned: true,
            dragTracking: true,
            label: settings.language === 'ar' ? 'اسحب فوق صيغ التحويل' : 'Ctrl-drag file',
          });
        } else {
          setWheelPos(e.clientX, e.clientY);
        }
      } else if (!wheelOpenRef.current) {
        setDragActive(true);
      }
    };
    const onOver = (e: DragEvent) => {
      if (!isFilesDrag(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      if (e.ctrlKey) {
        setDragActive(false);
        if (!wheelOpenRef.current) {
          wheelOpenRef.current = true;
          openWheelAt(e.clientX, e.clientY, {
            pinned: true,
            dragTracking: true,
            label: settings.language === 'ar' ? 'اسحب فوق صيغ التحويل' : 'Ctrl-drag file',
          });
        } else {
          setWheelPos(e.clientX, e.clientY);
        }
      }
    };
    const onLeave = (e: DragEvent) => {
      if (!isFilesDrag(e)) return;
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0) setDragActive(false);
    };
    const onDrop = (e: DragEvent) => {
      if (wheelOpenRef.current) return; // handled by FormatWheel
      dragCounter.current = 0;
      setDragActive(false);
      e.preventDefault();
      const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
      if (!files.length) return;
      const realFiles = files.filter((f) => f.size >= 0);
      if (!realFiles.length) return;
      addRealFiles(realFiles, { autoConvert: true });
      if (route.page !== 'convert') navigate('convert');
      pushToast({
        title: `Landed ${realFiles.length} file${realFiles.length > 1 ? 's' : ''} in Convert`,
        body: 'Converting locally — results saved beside the originals on desktop.',
        tone: 'accent',
      });
    };

    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [addRealFiles, navigate, openWheelAt, setWheelPos, pushToast, route.page, settings.language]);

  return (
    <>
      {/* Hidden file inputs */}
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length) {
            addRealFiles(files, { autoConvert: true });
            if (route.page !== 'convert') navigate('convert');
          }
          e.target.value = '';
        }}
      />
      <input
        ref={folderRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length) {
            const jobs = addRealFiles(files.slice(0, 300), { autoConvert: true });
            if (route.page !== 'convert') navigate('convert');
            void jobs;
            pushToast({ title: `Added ${files.length} files from folder`, body: 'Batch converting locally on this machine.', tone: 'accent' });
          }
          e.target.value = '';
        }}
      />

      {/* Global OS drag veil */}
      {dragActive && (
        <div className="pointer-events-none fixed inset-0 z-[110] bg-paper/92 p-3 backdrop-blur-[3px] sm:p-5">
          <div className="relative flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-accent bg-card/85 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-[#fff8ee]">
              <UploadCloud className="h-8 w-8" />
            </div>
            <h2 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{translate(settings.language, 'wheelDrop')}</h2>
            <p className="mt-3 max-w-lg px-6 text-sm text-muted">
              {translate(settings.language, 'wheelHint')}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 font-mono text-[11px] text-muted">
              <span className="rounded border border-line bg-paper px-2.5 py-1">Saves beside originals</span>
              <span className="rounded border border-line bg-paper px-2.5 py-1">{TOTAL_FORMATS} formats · 10 families</span>
              <span className="rounded border border-moss/40 bg-moss-soft px-2.5 py-1 text-moss">0 uploads</span>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[130] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="land-in pointer-events-auto overflow-hidden rounded-lg border border-line-strong bg-card shadow-lg"
          >
            <div className="flex">
              <div className={`w-1 shrink-0 ${t.tone === 'moss' ? 'bg-moss' : t.tone === 'accent' ? 'bg-accent' : 'bg-ink'}`} />
              <div className="flex-1 px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink">{t.title}</p>
                  <button type="button" onClick={() => dismissToast(t.id)} className="text-muted hover:text-ink" aria-label="Dismiss">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {t.body && <p className="mt-0.5 text-xs text-muted">{t.body}</p>}
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onAction?.();
                      dismissToast(t.id);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-accent hover:underline"
                  >
                    {t.actionLabel} <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Keyboard shortcuts sheet */}
      {shortcuts && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" onClick={() => setShortcuts(false)}>
          <div
            className="w-full max-w-lg rounded-xl border border-line-strong bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={language === 'ar' ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="mono-label text-accent">{language === 'ar' ? 'اختصارات سريعة' : 'Quick hands'}</span>
                <h3 className="mt-1 font-display text-3xl font-semibold text-ink">{language === 'ar' ? 'الاختصارات' : 'Shortcuts'}</h3>
              </div>
              <button type="button" onClick={() => setShortcuts(false)} className="rounded p-1 text-muted hover:bg-sand hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 divide-y divide-line text-sm">
              {[
                [`${language === 'ar' ? 'اضغط مطولًا' : 'Hold'} ${settings.wheelKey}`, language === 'ar' ? 'إظهار دائرة الصيغ عند المؤشر' : 'Bloom the format wheel at your cursor'],
                [`${language === 'ar' ? 'اسحب الملفات مع' : 'Drag OS files + hold'} ${settings.wheelKey}`, language === 'ar' ? 'أسقط الملف مباشرة على صيغة' : 'Drop straight onto a format wedge'],
                [language === 'ar' ? 'انقر على صيغة / Enter' : 'Click a wedge / Enter', language === 'ar' ? 'اختيار الصيغة المحددة في الدائرة' : 'Pick highlighted format on open wheel'],
                ['Esc', language === 'ar' ? 'إغلاق الدائرة أو النافذة' : 'Dismiss wheel or dialog'],
                ['Ctrl / Cmd + O', language === 'ar' ? 'اختيار ملفات للتحويل' : 'Choose files to convert'],
                ['Ctrl / Cmd + ,', language === 'ar' ? 'فتح الإعدادات' : 'Open Settings'],
                ['?', language === 'ar' ? 'إظهار أو إخفاء هذه النافذة' : 'Toggle this sheet'],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between py-2.5">
                  <span className="text-muted">{desc}</span>
                  <span className="kbd whitespace-nowrap">{k}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 rounded-md bg-sand/70 p-3 font-mono text-[11px] text-muted">
              {language === 'ar' ? 'يمكن تغيير مفتاح إظهار الدائرة من الإعدادات.' : 'Summon key can be switched between Ctrl, Space, Alt and Shift in Settings.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
