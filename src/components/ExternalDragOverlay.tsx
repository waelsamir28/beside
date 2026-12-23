import { useEffect, useRef, useState, type FC } from 'react';
import { useApp } from '../context/AppContext';
import { GlobalFormatWheel } from './FormatWheel';
import type { AppSettings, LanguageMode } from '../types';

type ConversionProgress = { progress: number; done: number; total: number; failed: number };
type ElectronBridge = {
  ipcRenderer: {
    send: (channel: string, value?: unknown) => void;
    on: <T>(channel: string, listener: (_event: unknown, payload: T) => void) => void;
    removeListener: <T>(channel: string, listener: (_event: unknown, payload: T) => void) => void;
  };
};

export const ExternalDragOverlay: FC = () => {
  const { openWheelAt, wheel, settings, updateSettings, setWheelPos, closeWheel } = useApp();
  const [conversion, setConversion] = useState<ConversionProgress | null>(null);
  const wheelOpenRef = useRef(wheel.open);
  const wheelHasFilesRef = useRef(!!wheel.filePayload?.length);
  wheelOpenRef.current = wheel.open;
  wheelHasFilesRef.current = !!wheel.filePayload?.length;

  useEffect(() => {
    document.documentElement.classList.add('drag-overlay-window');
    document.body.classList.add('drag-overlay-window');

    const getBridge = () => (window as Window & { require?: (id: string) => ElectronBridge }).require?.('electron');
    const ipc = getBridge()?.ipcRenderer;
    const filesFromTransfer = (transfer: DataTransfer | null): File[] => {
      if (!transfer) return [];
      const files = Array.from(transfer.files);
      if (files.length) return files;
      return Array.from(transfer.items)
        .filter((item) => item.kind === 'file')
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null);
    };
    const openForFiles = (event: DragEvent) => {
      const files = filesFromTransfer(event.dataTransfer);
      if (!files.length) return false;
      if (wheelHasFilesRef.current) return true;
      wheelOpenRef.current = true;
      wheelHasFilesRef.current = true;
      openWheelAt(event.clientX, event.clientY, {
        pinned: true,
        filePayload: files,
        label: files.length === 1 ? files[0].name : `${files.length} dragged files`,
      });
      return true;
    };
    const onCursor = (_event: unknown, point: { x: number; y: number }) => {
      if (wheelOpenRef.current) {
        setWheelPos(point.x, point.y);
        return;
      }
      wheelOpenRef.current = true;
      wheelHasFilesRef.current = false;
      openWheelAt(point.x, point.y, {
        pinned: true,
        sourceExts: ['pdf'],
        sampleIds: [],
        label: settings.language === 'ar' ? 'اسقط الملف لعرض صِيَغه' : 'Drop a file to see its formats',
      });
    };
    const onDragEnter = (event: DragEvent) => {
      if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
      event.preventDefault();
      openForFiles(event);
    };
    const onDragOver = (event: DragEvent) => {
      if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      openForFiles(event);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      ipc?.send('drag-overlay:finished');
    };
    const onCancelled = (_event: unknown, _payload: { status: 'unavailable' }) => {
      closeWheel();
      wheelOpenRef.current = false;
      wheelHasFilesRef.current = false;
      setConversion(null);
    };
    const onSettings = (_event: unknown, payload: Partial<Pick<AppSettings, 'wheelTheme' | 'wheelSize' | 'wheelAnimation'>> & { language?: LanguageMode }) => {
      const next = {
        ...(payload.wheelTheme && payload.wheelTheme !== settings.wheelTheme ? { wheelTheme: payload.wheelTheme } : {}),
        ...(payload.wheelSize && payload.wheelSize !== settings.wheelSize ? { wheelSize: payload.wheelSize } : {}),
        ...(payload.wheelAnimation !== undefined && payload.wheelAnimation !== settings.wheelAnimation ? { wheelAnimation: payload.wheelAnimation } : {}),
        ...(payload.language && payload.language !== settings.language ? { language: payload.language } : {}),
      };
      if (Object.keys(next).length) updateSettings(next);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('keydown', onKeyDown);
    const onConversionProgress = (_event: unknown, payload: ConversionProgress) => setConversion(payload);
    const onCursorEvent = (_event: unknown, point: { x: number; y: number }) => onCursor(_event, point);
    const onReset = () => {
      closeWheel();
      wheelOpenRef.current = false;
      wheelHasFilesRef.current = false;
      setConversion(null);
    };
    ipc?.on<ConversionProgress>('drag-overlay:conversion-progress', onConversionProgress);
    ipc?.on<{ x: number; y: number }>('drag-overlay:cursor', onCursorEvent);
    ipc?.on<{ status: 'unavailable' }>('drag-overlay:cancelled', onCancelled);
    ipc?.on<undefined>('drag-overlay:reset', onReset);
    ipc?.on<Partial<Pick<AppSettings, 'wheelTheme' | 'wheelSize' | 'wheelAnimation'>> & { language?: LanguageMode }>('settings:update', onSettings);
    return () => {
      document.documentElement.classList.remove('drag-overlay-window');
      document.body.classList.remove('drag-overlay-window');
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('keydown', onKeyDown);
      ipc?.removeListener<ConversionProgress>('drag-overlay:conversion-progress', onConversionProgress);
      ipc?.removeListener<{ x: number; y: number }>('drag-overlay:cursor', onCursorEvent);
      ipc?.removeListener<{ status: 'unavailable' }>('drag-overlay:cancelled', onCancelled);
      ipc?.removeListener<undefined>('drag-overlay:reset', onReset);
      ipc?.removeListener<Partial<Pick<AppSettings, 'wheelTheme' | 'wheelSize' | 'wheelAnimation'>> & { language?: LanguageMode }>('settings:update', onSettings);
    };
  }, [openWheelAt, setWheelPos, closeWheel, settings.wheelTheme, settings.wheelSize, settings.language, updateSettings]);

  return <GlobalFormatWheel conversion={conversion} />;
};
