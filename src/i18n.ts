import type { LanguageMode } from './types';

const translations = {
  en: {
    home: 'Home',
    convert: 'Convert',
    formats: 'Formats',
    integrations: 'Integrations',
    privacy: 'Privacy',
    guide: 'User guide',
    settings: 'Settings',
    offlineNow: 'Offline now',
    chooseFiles: 'Choose files',
    toggleTheme: 'Switch light / dark theme',
    support: 'Technical Support',
    queue: 'Queue',
    done: 'done',
    working: 'working',
    wheelDrop: 'Drop to convert right here.',
    wheelHint: 'Files go straight into the local queue. Hold your shortcut while dragging and drop onto a format.',
    shortcuts: 'Shortcuts',
    ctrlDragHint: 'Drag a file with Ctrl to open the format wheel',
    brandSubtitle: 'Beside · Offline file converter · Mac, Windows, Linux',
    offlineWorking: 'You are offline — every tool still works',
    localReady: 'Local engine ready · 0 bytes uploaded',
    headlineFormat: 'Change the format.',
    headlineKeep: 'Keep the place.',
    homeIntro: 'Drag files in, hold your shortcut to open the format wheel at your cursor, and drop onto a format. Results stay beside the originals and are converted on your machine.',
    openConvert: 'Open Convert bench',
    dropStage: 'The drop stage',
    setItDown: 'Set it down.',
    handleRest: 'We’ll handle the rest.',
    dropFiles: 'Drop dozens of files at once. Every file gets a sensible default target.',
    dropChoose: 'Drop or choose files',
    chooseFolder: 'Choose a folder',
    recentConversions: 'Recent conversions',
  },
  ar: {
    home: 'الرئيسية',
    convert: 'تحويل',
    formats: 'الصيغ',
    integrations: 'التكامل',
    privacy: 'الخصوصية',
    guide: 'شرح البرنامج',
    settings: 'الإعدادات',
    offlineNow: 'غير متصل الآن',
    chooseFiles: 'اختر الملفات',
    toggleTheme: 'تبديل الوضع الفاتح / الداكن',
    support: 'الدعم الفني',
    queue: 'قائمة الانتظار',
    done: 'تم',
    working: 'قيد التحويل',
    wheelDrop: 'أسقط الملف هنا للتحويل.',
    wheelHint: 'تذهب الملفات مباشرة إلى قائمة التحويل المحلية. اضغط مفتاح الاختصار أثناء السحب وأسقط فوق الصيغة المطلوبة.',
    shortcuts: 'اختصارات لوحة المفاتيح',
    ctrlDragHint: 'اسحب الملف مع الضغط على Ctrl لفتح دائرة الصيغ',
    brandSubtitle: 'Beside · محول ملفات بدون إنترنت · Mac وWindows وLinux',
    offlineWorking: 'أنت الآن بلا إنترنت — كل الأدوات ما زالت تعمل',
    localReady: 'محرك التحويل جاهز · لم تُرفع أي بايتات',
    headlineFormat: 'غيّر صيغة الملف.',
    headlineKeep: 'واترك مكانه كما هو.',
    homeIntro: 'اسحب الملفات واضغط مفتاح الاختصار لفتح دائرة الصيغ عند المؤشر، ثم أسقط فوق الصيغة المطلوبة. تبقى النتيجة بجوار الملف الأصلي ويتم التحويل داخل جهازك.',
    openConvert: 'فتح شاشة التحويل',
    dropStage: 'منطقة الإسقاط',
    setItDown: 'ضع الملفات هنا.',
    handleRest: 'وسنتولى باقي العمل.',
    dropFiles: 'اسقط عدة ملفات دفعة واحدة. يحصل كل ملف على صيغة مناسبة تلقائياً.',
    dropChoose: 'اسحب أو اختر الملفات',
    chooseFolder: 'اختر مجلدًا',
    recentConversions: 'التحويلات الأخيرة',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

export function translate(language: LanguageMode, key: TranslationKey): string {
  return translations[language][key];
}

export function localized(language: LanguageMode, english: string, arabic: string): string {
  return language === 'ar' ? arabic : english;
}
