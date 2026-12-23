import { useEffect, useRef, useState, type FC } from 'react';
import { useApp } from '../context/AppContext';
import { GlobalFormatWheel } from './FormatWheel';
import type { AppSettings, LanguageMode } from '../types';

type ConversionProgress = { progress: number; done: number; total: number; failed: number };
type OverlayIpcPayload = ConversionProgress | Partial<Pick<AppSettings, 'wheelTheme' | 'wheelSize'>> & { language?: LanguageMode };
type ElectronBridge = {
  ipcRenderer: {
    send: (channel: string, value?: unknown) => void;
    on: (channel: string, listener: (_event: unknown, payload: OverlayIpcPayload) => void) => void;
    removeListener: (channel: string, listener: (_event: unknown, payload: OverlayIpcPayload) => void) => void;
  };
};

export const ExternalDragOverlay: FC = () => {
  const { openWheelAt, wheel, settings, updateSettings } = useApp();
  const [conversion, setConversion] = useState<ConversionProgress | null>(null);
  const wheelOpenRef = useRef(wheel.open);
  wheelOpenRef.current = wheel.open;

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
      if (wheelOpenRef.current) return true;
      const files = filesFromTransfer(event.dataTransfer);
      if (!files.length) return false;
      wheelOpenRef.current = true;
      openWheelAt(event.clientX, event.clientY, {
        pinned: true,
        filePayload: files,
        label: files.length === 1 ? files[0].name : `${files.length} dragged files`,
      });
      return true;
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
    const onProgress = (_event: unknown, payload: OverlayIpcPayload) => {
      if ('progress' in payload) {
        setConversion(payload);
        return;
      }
      const next = {
        ...(payload.wheelTheme && payload.wheelTheme !== settings.wheelTheme ? { wheelTheme: payload.wheelTheme } : {}),
        ...(payload.wheelSize && payload.wheelSize !== settings.wheelSize ? { wheelSize: payload.wheelSize } : {}),
        ...(payload.language && payload.language !== settings.language ? { language: payload.language } : {}),
      };
      if (Object.keys(next).length) updateSettings(next);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('keydown', onKeyDown);
    ipc?.on('drag-overlay:conversion-progress', onProgress);
    ipc?.on('settings:update', onProgress);
    return () => {
      document.documentElement.classList.remove('drag-overlay-window');
      document.body.classList.remove('drag-overlay-window');
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('keydown', onKeyDown);
      ipc?.removeListener('drag-overlay:conversion-progress', onProgress);
      ipc?.removeListener('settings:update', onProgress);
    };
  }, [openWheelAt, settings.wheelTheme, settings.wheelSize, settings.language, updateSettings]);

  return <GlobalFormatWheel conversion={conversion} />;
};
