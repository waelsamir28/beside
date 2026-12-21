import stillLifeUrl from '../assets/still-life.jpg';
import swatchesUrl from '../assets/swatches.jpg';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { Mp3Encoder } from '@breezystack/lamejs';
import { encodeBmp, encodeTiff, encodeIco } from './encoders';
import { niceTitle, type DeckSlide, type DocBlock, type DocModel, docLogicalPages } from './textmodels';
import type { Presets } from '../types';

export { stillLifeUrl, swatchesUrl };

export type Drawable = HTMLImageElement | HTMLCanvasElement | ImageBitmap | HTMLVideoElement;

// ---------------- Asset & blob images ----------------
const imgCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImageUrl(url: string): Promise<HTMLImageElement> {
  if (!imgCache.has(url)) {
    imgCache.set(
      url,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not load image locally'));
        img.src = url;
      })
    );
  }
  return imgCache.get(url)!;
}

export async function fileToImageSource(blob: Blob, filename = 'image'): Promise<CanvasImageSource> {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'svg' || blob.type === 'image/svg+xml') {
    const text = await blob.text();
    return svgTextToImage(text);
  }
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      // Fall through to HTMLImageElement
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    return await loadImageUrlUncached(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

function loadImageUrlUncached(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This browser could not decode that image codec natively.'));
    img.src = url;
  });
}

export function svgTextToImage(svgText: string): Promise<HTMLImageElement> {
  let src = svgText.trim();
  if (!src.includes('xmlns=')) src = src.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  // Ensure explicit width/height so canvas drawImage never yields 0x0 in Firefox/Safari
  if (!/<svg[^>]*\swidth=/.test(src)) src = src.replace('<svg', '<svg width="1200"');
  if (!/<svg[^>]*\sheight=/.test(src)) src = src.replace('<svg', '<svg height="1200"');
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  return loadImageUrlUncached(url);
}

export function drawableDims(src: CanvasImageSource): { w: number; h: number } {
  if (src instanceof HTMLImageElement) return { w: src.naturalWidth || src.width || 1200, h: src.naturalHeight || src.height || 1200 };
  if (src instanceof HTMLCanvasElement) return { w: src.width, h: src.height };
  if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) return { w: src.width, h: src.height };
  if (src instanceof HTMLVideoElement) return { w: src.videoWidth || 1280, h: src.videoHeight || 720 };
  return { w: 1200, h: 900 };
}

export function fitDims(w: number, h: number, maxDim: number): { w: number; h: number } {
  if (!maxDim || maxDim <= 0) return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
  const scale = Math.min(1, maxDim / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

export function drawToCanvas(src: CanvasImageSource, maxDim = 0, background = '#ffffff'): HTMLCanvasElement {
  const { w: iw, h: ih } = drawableDims(src);
  const { w, h } = fitDims(iw, ih, maxDim);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(src, 0, 0, w, h);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas encoder returned nothing'));
    }, mime, quality);
  });
}

export const BRAND_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <rect width="1200" height="1200" fill="#F3EDE2"/>
  <circle cx="910" cy="260" r="120" fill="#466E3F" opacity="0.16"/>
  <rect x="180" y="240" width="560" height="720" rx="18" fill="#FBF7EF" stroke="#1E1C18" stroke-width="10"/>
  <rect x="220" y="320" width="480" height="34" fill="#E8DFCF"/>
  <rect x="220" y="390" width="360" height="22" fill="#D6CCB9"/>
  <rect x="220" y="432" width="430" height="22" fill="#D6CCB9"/>
  <rect x="390" y="200" width="620" height="780" rx="18" fill="#E05226" stroke="#1E1C18" stroke-width="10"/>
  <rect x="452" y="310" width="480" height="22" fill="#FBE3D4" opacity="0.9"/>
  <text x="450" y="720" font-family="Georgia, serif" font-size="280" font-weight="bold" fill="#FBF7EF">B</text>
  <text x="660" y="720" font-family="Georgia, serif" font-size="200" fill="#FBF7EF" opacity="0.85">.</text>
  <text x="454" y="860" font-family="monospace" font-size="34" letter-spacing="6" fill="#1E1C18">LOCAL · ZERO UPLOAD</text>
</svg>`;

export function brandSvgCanvas(w = 1200): Promise<HTMLCanvasElement> {
  return svgTextToImage(BRAND_SVG).then((img) => drawToCanvas(img, w, '#F3EDE2'));
}

// Load sample photo canvas (with subtle crop/pan variation per seed so batches look natural)
export async function samplePhotoCanvas(kind: 'still-life' | 'swatches', seed = 0, maxDim = 0): Promise<HTMLCanvasElement> {
  const url = kind === 'swatches' ? swatchesUrl : stillLifeUrl;
  const img = await loadImageUrl(url);
  const { w, h } = fitDims(img.naturalWidth, img.naturalHeight, maxDim || 2400);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  // Subtle warm variation for seeded images
  if (seed % 3 === 1) ctx.filter = 'saturate(1.06) brightness(1.02)';
  if (seed % 5 === 2) ctx.filter = 'sepia(0.08)';
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';
  return c;
}

export interface RasterResult {
  blob: Blob;
  ext: string;
  note?: string;
}

export async function canvasToRaster(canvas: HTMLCanvasElement, targetExt: string, presets: Presets, qualityOverride?: number): Promise<RasterResult> {
  const q = (qualityOverride ?? presets.quality) / 100;
  const ext = targetExt.toLowerCase();

  const encodeWithCap = async (mime: string, quality: number): Promise<Blob> => {
    let curCanvas = canvas;
    let blob = await canvasToBlob(curCanvas, mime, quality);
    if (presets.maxSizeKB > 0) {
      const limitBytes = presets.maxSizeKB * 1024;
      let curQ = quality;
      while (blob.size > limitBytes && curQ > 0.14) {
        curQ = Math.max(0.12, curQ - 0.09);
        blob = await canvasToBlob(curCanvas, mime, curQ);
      }
      // If still above cap, progressively scale canvas down
      let rounds = 0;
      while (blob.size > limitBytes && rounds < 5) {
        rounds++;
        const scale = Math.max(0.45, Math.sqrt(limitBytes / blob.size) * 0.9);
        const smaller = document.createElement('canvas');
        smaller.width = Math.max(24, Math.round(curCanvas.width * scale));
        smaller.height = Math.max(24, Math.round(curCanvas.height * scale));
        const sctx = smaller.getContext('2d')!;
        sctx.fillStyle = '#f3ede2';
        sctx.fillRect(0, 0, smaller.width, smaller.height);
        sctx.drawImage(curCanvas, 0, 0, smaller.width, smaller.height);
        curCanvas = smaller;
        blob = await canvasToBlob(curCanvas, mime, Math.max(0.2, curQ));
      }
    }
    return blob;
  };

  switch (ext) {
    case 'png': {
      const blob = await encodeWithCap('image/png', 1);
      return { blob, ext: 'png' };
    }
    case 'webp': {
      const blob = await encodeWithCap('image/webp', q);
      if (blob.type === 'image/webp') return { blob, ext: 'webp' };
      const png = await encodeWithCap('image/png', 1);
      return { blob: png, ext: 'png', note: 'Browser lacks WebP encoder — saved PNG locally.' };
    }
    case 'avif': {
      const blob = await encodeWithCap('image/avif', q);
      if (blob.type === 'image/avif') return { blob, ext: 'avif' };
      const webp = await encodeWithCap('image/webp', q);
      if (webp.type === 'image/webp') return { blob: webp, ext: 'webp', note: 'Browser canvas lacks AVIF encoder — saved modern WebP locally.' };
      return { blob: await encodeWithCap('image/jpeg', q), ext: 'jpg', note: 'Browser canvas lacks AVIF encoder — saved JPG locally.' };
    }
    case 'gif': {
      const bytes = encodeStaticGif(canvas, presets.maxDim || canvas.width);
      return { blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' }), ext: 'gif' };
    }
    case 'bmp': {
      const bytes = encodeBmp(ctxImageData(canvas));
      return { blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'image/bmp' }), ext: 'bmp' };
    }
    case 'tiff': {
      const bytes = encodeTiff(ctxImageData(canvas));
      return { blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'image/tiff' }), ext: 'tiff' };
    }
    case 'ico': {
      const sq = makeSquareCanvas(canvas, 128);
      const pngBlob = await canvasToBlob(sq, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const ico = encodeIco(pngBytes, sq.width, sq.height);
      return { blob: new Blob([ico.buffer as ArrayBuffer], { type: 'image/x-icon' }), ext: 'ico' };
    }
    case 'svg': {
      const { w, h } = { w: canvas.width, h: canvas.height };
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const b64 = arrayBufferToBase64(await pngBlob.arrayBuffer());
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>Vector canvas from Beside</title><image width="${w}" height="${h}" href="data:image/png;base64,${b64}"/></svg>`;
      return { blob: new Blob([svg], { type: 'image/svg+xml' }), ext: 'svg' };
    }
    case 'jpg':
    default: {
      // Composite onto opaque paper for JPEG (no black alpha background)
      const opaque = document.createElement('canvas');
      opaque.width = canvas.width;
      opaque.height = canvas.height;
      const octx = opaque.getContext('2d')!;
      octx.fillStyle = '#fbf7ef';
      octx.fillRect(0, 0, opaque.width, opaque.height);
      octx.drawImage(canvas, 0, 0);
      const blob = await encodeWithCapOn(octx, opaque, q);
      return { blob, ext: 'jpg' };
    }
  }

  async function encodeWithCapOn(_ctx: CanvasRenderingContext2D, target: HTMLCanvasElement, quality: number): Promise<Blob> {
    let curCanvas = target;
    let blob = await canvasToBlob(curCanvas, 'image/jpeg', quality);
    if (presets.maxSizeKB > 0) {
      const limitBytes = presets.maxSizeKB * 1024;
      let curQ = quality;
      while (blob.size > limitBytes && curQ > 0.14) {
        curQ = Math.max(0.1, curQ - 0.08);
        blob = await canvasToBlob(curCanvas, 'image/jpeg', curQ);
      }
      let rounds = 0;
      while (blob.size > limitBytes && rounds < 5) {
        rounds++;
        const scale = Math.max(0.4, Math.sqrt(limitBytes / blob.size) * 0.88);
        const smaller = document.createElement('canvas');
        smaller.width = Math.max(24, Math.round(curCanvas.width * scale));
        smaller.height = Math.max(24, Math.round(curCanvas.height * scale));
        smaller.getContext('2d')!.drawImage(curCanvas, 0, 0, smaller.width, smaller.height);
        curCanvas = smaller;
        blob = await canvasToBlob(curCanvas, 'image/jpeg', Math.max(0.2, curQ));
      }
    }
    return blob;
  }
}

function ctxImageData(canvas: HTMLCanvasElement): ImageData {
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
}

function makeSquareCanvas(src: HTMLCanvasElement, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f3ede2';
  ctx.fillRect(0, 0, size, size);
  const side = Math.min(src.width, src.height);
  const sx = (src.width - side) / 2;
  const sy = (src.height - side) / 2;
  ctx.drawImage(src, sx, sy, side, side, 0, 0, size, size);
  return c;
}

export function encodeStaticGif(canvas: HTMLCanvasElement, maxDim = 800): Uint8Array {
  const { w, h } = fitDims(canvas.width, canvas.height, Math.min(maxDim || canvas.width, 1200));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f3ede2';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const palette = quantize(rgba, 256);
  const index = applyPalette(rgba, palette);
  const gif = GIFEncoder();
  gif.writeFrame(index, w, h, { palette, delay: 100 });
  gif.finish();
  return gif.bytes();
}

export function framesToGifBlobs(frames: HTMLCanvasElement[], fps: number, widthHint = 640): Uint8Array {
  const first = frames[0];
  const { w, h } = fitDims(first.width, first.height, widthHint);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const delayMs = Math.max(20, Math.round(1000 / Math.max(1, fps)));
  const gif = GIFEncoder();
  frames.forEach((f) => {
    ctx.fillStyle = '#f3ede2';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(f, 0, 0, w, h);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const palette = quantize(rgba, 256, { format: 'rgb565' });
    const index = applyPalette(rgba, palette, 'rgb565');
    gif.writeFrame(index, w, h, { palette, delay: delayMs });
  });
  gif.finish();
  return gif.bytes();
}

export function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// ---------------- Sample animated clip frames (for sample MP4/MOV/MKV -> GIF etc.) ----------------
export function drawSampleClipFrame(ctx: CanvasRenderingContext2D, w: number, h: number, tSec: number) {
  const dur = 3.2;
  const t = ((tSec % dur) + dur) % dur;
  const progress = t / dur;

  // Warm paper background
  ctx.fillStyle = '#F3EDE2';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper grid lines
  ctx.strokeStyle = '#E5DCCB';
  ctx.lineWidth = Math.max(1, w / 900);
  const step = w / 16;
  for (let gx = step; gx < w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }

  // Orbiting burnt-orange sun behind cards
  const orbX = w * 0.5 + Math.cos(progress * Math.PI * 2) * w * 0.12;
  const orbY = h * 0.42 + Math.sin(progress * Math.PI * 2) * h * 0.06;
  ctx.fillStyle = '#E05226';
  ctx.beginPath();
  ctx.arc(orbX, orbY, Math.min(w, h) * 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Moving olive ring
  ctx.strokeStyle = '#466E3F';
  ctx.lineWidth = w * 0.012;
  ctx.beginPath();
  ctx.arc(w - orbX * 0.85, orbY, Math.min(w, h) * 0.13, 0, Math.PI * 2);
  ctx.stroke();

  // Headline
  ctx.fillStyle = '#1E1C18';
  ctx.font = `600 ${Math.round(w * 0.068)}px Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.fillText('Beside', w * 0.07, h * 0.16);

  ctx.font = `500 ${Math.round(w * 0.02)}px monospace`;
  ctx.fillStyle = '#6D6456';
  ctx.fillText('LOCAL ENGINE · ZERO UPLOAD', w * 0.07, h * 0.215);

  // Four sliding format cards staggered in from right/left
  const cards = [
    { from: 'PDF', to: 'DOCX', color: '#FBF7EF', accent: '#E05226' },
    { from: 'HEIC', to: 'JPG', color: '#FBF7EF', accent: '#466E3F' },
    { from: 'WAV', to: 'MP3', color: '#FBF7EF', accent: '#7A4E78' },
    { from: 'MP4', to: 'GIF', color: '#FBF7EF', accent: '#3E5D68' },
  ];
  const cardW = w * 0.2;
  const cardH = h * 0.38;
  const baseY = h * 0.3;

  cards.forEach((c, i) => {
    const start = i * 0.1;
    const localT = Math.min(1, Math.max(0, (progress - start) / 0.55));
    const ease = 1 - Math.pow(1 - localT, 3);
    const targetX = w * 0.08 + i * (cardW + w * 0.03);
    const x = targetX + (1 - ease) * w * 0.5;
    const y = baseY + Math.sin(t * 3 + i * 0.9) * h * 0.012;

    // Paper shadow
    ctx.fillStyle = 'rgba(30,28,24,0.16)';
    ctx.fillRect(x + w * 0.008, y + h * 0.015, cardW, cardH);

    ctx.fillStyle = c.color;
    ctx.strokeStyle = '#1E1C18';
    ctx.lineWidth = Math.max(1.5, w * 0.003);
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, w * 0.012);
    ctx.fill();
    ctx.stroke();

    // Top accent strip
    ctx.fillStyle = c.accent;
    ctx.fillRect(x + w * 0.016, y + h * 0.04, cardW * 0.36, h * 0.022);

    ctx.fillStyle = '#6D6456';
    ctx.font = `600 ${Math.round(w * 0.026)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(c.from, x + cardW / 2, y + cardH * 0.38);

    ctx.fillStyle = c.accent;
    ctx.font = `600 ${Math.round(w * 0.032)}px sans-serif`;
    ctx.fillText('↓', x + cardW / 2, y + cardH * 0.57);

    ctx.fillStyle = '#1E1C18';
    ctx.font = `700 ${Math.round(w * 0.044)}px Georgia, serif`;
    ctx.fillText(c.to, x + cardW / 2, y + cardH * 0.83);
  });

  // Bottom progress bar
  const barX = w * 0.07;
  const barY = h * 0.86;
  const barW = w * 0.86;
  ctx.fillStyle = '#E0D5C1';
  ctx.fillRect(barX, barY, barW, h * 0.014);
  ctx.fillStyle = '#466E3F';
  ctx.fillRect(barX, barY, barW * progress, h * 0.014);

  ctx.font = `600 ${Math.round(w * 0.018)}px monospace`;
  ctx.fillStyle = '#1E1C18';
  ctx.textAlign = 'right';
  ctx.fillText(`BESIDE ORIGINAL · ${Math.round(progress * 100)}%`, w * 0.93, barY + h * 0.055);
}

export function renderSampleClipGif(maxDim = 560, fps = 14, durationSec = 3.2): Uint8Array {
  const w = maxDim;
  const h = Math.round((maxDim * 9) / 16);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const count = Math.round(durationSec * fps);
  const gif = GIFEncoder();
  for (let i = 0; i < count; i++) {
    drawSampleClipFrame(ctx, w, h, (i / count) * durationSec);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const palette = quantize(rgba, 128, { format: 'rgb565' });
    const index = applyPalette(rgba, palette, 'rgb565');
    gif.writeFrame(index, w, h, { palette, delay: Math.round(1000 / fps) });
  }
  gif.finish();
  return gif.bytes();
}

// ---------------- Real video element helpers ----------------
export function loadVideoElement(blob: Blob): Promise<{ video: HTMLVideoElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const cleanupTimer = setTimeout(() => {
      reject(new Error('Video codec could not be decoded by this browser.'));
    }, 15000);
    video.onloadedmetadata = () => {
      clearTimeout(cleanupTimer);
      resolve({ video, url });
    };
    video.onerror = () => {
      clearTimeout(cleanupTimer);
      URL.revokeObjectURL(url);
      reject(new Error('Browser <video> could not decode this container codec.'));
    };
    video.src = url;
  });
}

export async function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    setTimeout(() => {
      video.removeEventListener('seeked', done);
      resolve();
    }, 1500);
    try {
      video.currentTime = Math.max(0, timeSec);
    } catch {
      done();
    }
  });
}

export function isMediaRecorderType(mime: string): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime);
}

export function recordCanvasVideo(canvas: HTMLCanvasElement, durationSec: number, drawFrame: (t: number, ctx: CanvasRenderingContext2D) => void, preferredExt: string): Promise<{ blob: Blob; ext: string; note?: string }> {
  return new Promise((resolve, reject) => {
    const fps = 24;
    let stream: MediaStream;
    try {
      stream = canvas.captureStream(fps);
    } catch {
      reject(new Error('Canvas capture is not supported in this browser.'));
      return;
    }

    const mimeCandidates =
      preferredExt === 'mp4'
        ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4']
        : preferredExt === 'webm' || preferredExt === 'mkv'
          ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
          : ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

    const chosenMime = mimeCandidates.find((m) => isMediaRecorderType(m)) || '';
    const isMp4 = chosenMime.startsWith('video/mp4');
    const outExt = isMp4 ? 'mp4' : 'webm';
    const note = preferredExt === 'mov' ? 'Saved WebM video locally; desktop writes QuickTime .mov.' : !isMp4 && preferredExt === 'mp4' ? 'Browser MediaRecorder records WebM locally — desktop encodes H.264 .mp4.' : undefined;

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 5_000_000 } : undefined);
    } catch (e) {
      reject(e instanceof Error ? e : new Error('MediaRecorder init failed'));
      return;
    }
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => reject(new Error('Local video recorder failed.'));
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve({ blob: new Blob(chunks, { type: outExt === 'mp4' ? 'video/mp4' : 'video/webm' }), ext: outExt, note });
    };

    ctxInit(canvas);
    recorder.start();
    const start = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      const ctx = canvas.getContext('2d')!;
      drawFrame(Math.min(durationSec, elapsed), ctx);
      if (elapsed >= durationSec) {
        if (recorder.state !== 'inactive') recorder.stop();
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });
}

function ctxInit(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f3ede2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// ---------------- Audio (synthesis + Web Audio decode + lamejs MP3) ----------------
export interface PcmAudio {
  channels: Float32Array[];
  sampleRate: number;
}

let cachedMelody: PcmAudio | null = null;

export function sampleMelodyPcm(): PcmAudio {
  if (cachedMelody) return cachedMelody;
  const sr = 44100;
  const durSec = 12;
  const len = sr * durSec;
  const left = new Float32Array(len);
  const right = new Float32Array(len);

  // Four warm jazz chords (MIDI notes): Fmaj9, Am9, Dm9, Cmaj7
  const chords = [
    [53, 60, 64, 67, 72],
    [57, 60, 64, 67, 71],
    [50, 57, 60, 65, 69],
    [48, 55, 59, 64, 67],
  ];
  const melodyNotes = [77, 76, 72, 74, 76, 72, 69, 71, 72, 69, 67, 64];
  const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  const chordDur = durSec / chords.length;

  const addNote = (startSec: number, noteDur: number, midi: number, amp: number, pan: number) => {
    const freq = mtof(midi);
    const s0 = Math.floor(startSec * sr);
    const s1 = Math.min(len, Math.floor((startSec + noteDur) * sr));
    for (let i = s0; i < s1; i++) {
      const t = (i - s0) / sr;
      const attack = Math.min(1, t / 0.012);
      const env = attack * Math.exp(-t * 2.4) * Math.min(1, (noteDur - t) / 0.08 + 0.2);
      // Rhodes-ish tone: fundamental + bell partial (fast decay) + warm 2nd harmonic
      const sig =
        Math.sin(2 * Math.PI * freq * t) * 0.78 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.14 * Math.exp(-t * 4) +
        Math.sin(2 * Math.PI * freq * 3.01 * t) * 0.06 * Math.exp(-t * 10);
      const val = sig * env * amp;
      left[i] += val * Math.cos(((pan + 1) * Math.PI) / 4);
      right[i] += val * Math.sin(((pan + 1) * Math.PI) / 4);
    }
  };

  chords.forEach((chord, ci) => {
    const base = ci * chordDur;
    chord.forEach((note, ni) => {
      addNote(base + ni * 0.055, chordDur * 1.15, note, 0.16, (ni - 2) * 0.25);
    });
    // Gentle walking bass root
    addNote(base, chordDur * 0.9, chord[0] - 12, 0.22, 0);
  });

  // Soft melody line on top
  melodyNotes.forEach((n, i) => {
    addNote(0.3 + i * 0.92, 1.4, n, 0.14, (i % 3 - 1) * 0.4);
  });

  // Soft fade in/out & gentle soft clipping normalization
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const fade = Math.min(1, t / 0.08, (durSec - t) / 0.5);
    left[i] = Math.tanh(left[i] * fade * 1.1) * 0.82;
    right[i] = Math.tanh(right[i] * fade * 1.1) * 0.82;
  }

  cachedMelody = { channels: [left, right], sampleRate: sr };
  return cachedMelody;
}

export async function decodeAudioFile(blob: Blob, targetSampleRate = 44100): Promise<PcmAudio> {
  const bytes = await blob.arrayBuffer();
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) throw new Error('Web Audio is not available in this browser.');
  const ctx = new AC();
  try {
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    return extractPcmFromBuffer(decoded, targetSampleRate);
  } finally {
    ctx.close().catch(() => {});
  }
}

export function extractPcmFromBuffer(buf: AudioBuffer, targetSampleRate: number): PcmAudio {
  const chs: Float32Array[] = [];
  const numCh = Math.min(2, buf.numberOfChannels);
  for (let c = 0; c < numCh; c++) chs.push(new Float32Array(buf.getChannelData(c)));
  const resampled = resampleChannels(chs, buf.sampleRate, targetSampleRate);
  return { channels: resampled, sampleRate: targetSampleRate };
}

export function resampleChannels(channels: Float32Array[], fromRate: number, toRate: number): Float32Array[] {
  if (fromRate === toRate || fromRate <= 0 || toRate <= 0) return channels.map((c) => new Float32Array(c));
  const srcLen = channels[0]?.length || 0;
  const outLen = Math.max(1, Math.round((srcLen / fromRate) * toRate));
  const ratio = fromRate / toRate;
  return channels.map((src) => {
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(src.length - 1, i0 + 1);
      const frac = pos - i0;
      out[i] = (src[i0] || 0) * (1 - frac) + (src[i1] || 0) * frac;
    }
    return out;
  });
}

export function encodeMp3Pcm(audio: PcmAudio, kbps: number): Uint8Array {
  const validRates = [48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000];
  const sr = validRates.reduce((best, r) => (Math.abs(r - audio.sampleRate) < Math.abs(best - audio.sampleRate) ? r : best), 44100);
  const chs = resampleChannels(audio.channels, audio.sampleRate, sr);
  const numCh = chs.length > 1 ? 2 : 1;
  const encoder = new Mp3Encoder(numCh, sr, kbps);
  const leftF = chs[0];
  const rightF = chs[1] || chs[0];
  const len = leftF.length;
  const left = new Int16Array(Math.min(1152, len + 1152));
  const right = new Int16Array(Math.min(1152, len + 1152));
  const lBuf = new Int16Array(1152);
  const rBuf = new Int16Array(1152);
  void left;
  void right;
  const outParts: Uint8Array[] = [];
  for (let i = 0; i < len; i += 1152) {
    const end = Math.min(len, i + 1152);
    for (let j = 0; j < end - i; j++) {
      lBuf[j] = Math.max(-32768, Math.min(32767, Math.round(leftF[i + j] * 32767)));
      rBuf[j] = Math.max(-32768, Math.min(32767, Math.round(rightF[i + j] * 32767)));
    }
    const lSub = end - i < 1152 ? lBuf.subarray(0, end - i) : lBuf;
    const rSub = numCh === 2 ? (end - i < 1152 ? rBuf.subarray(0, end - i) : rBuf) : undefined;
    const buf = rSub ? encoder.encodeBuffer(lSub, rSub) : encoder.encodeBuffer(lSub);
    if (buf && buf.length) outParts.push(buf);
  }
  const tail = encoder.flush();
  if (tail && tail.length) outParts.push(tail);
  const total = outParts.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of outParts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

// ---------------- Paper-styled canvas renderers for slides & document pages ----------------
function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function renderSlideToCanvas(slide: DeckSlide, idx: number, total: number, w = 1600): HTMLCanvasElement {
  const h = Math.round((w * 9) / 16);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const dark = idx === 0;
  const u = w / 1600;

  ctx.fillStyle = dark ? '#1E1C18' : '#FBF7EF';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#E05226';
  ctx.fillRect(0, 0, 26 * u, h);

  // Decorative circle motif top right
  ctx.strokeStyle = dark ? '#E05226' : '#E8DFCF';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(w - 170 * u, 150 * u, 90 * u, 0, Math.PI * 2);
  ctx.stroke();

  const titleColor = dark ? '#FBF7EF' : '#1E1C18';
  const bodyColor = dark ? '#E8DFCF' : '#3A352C';

  ctx.fillStyle = titleColor;
  ctx.font = `600 ${Math.round((dark ? 66 : 54) * u)}px Georgia, serif`;
  const titleLines = wrapTextLines(ctx, slide.title, w - 300 * u);
  let ty = (dark ? 290 : 210) * u;
  for (const tl of titleLines.slice(0, 4)) {
    ctx.fillText(tl, 120 * u, ty);
    ty += (dark ? 78 : 64) * u;
  }

  ctx.font = `500 ${Math.round(31 * u)}px sans-serif`;
  let by = Math.max(ty + 50 * u, (dark ? 520 : 390) * u);
  for (const b of slide.bullets.slice(0, 6)) {
    ctx.fillStyle = '#E05226';
    ctx.fillRect(126 * u, by - 22 * u, 14 * u, 14 * u);
    ctx.fillStyle = bodyColor;
    const lines = wrapTextLines(ctx, b, w - 320 * u);
    for (const ln of lines.slice(0, 2)) {
      ctx.fillText(ln, 162 * u, by);
      by += 46 * u;
    }
    by += 22 * u;
    if (by > h - 100 * u) break;
  }

  ctx.font = `500 ${Math.round(20 * u)}px monospace`;
  ctx.fillStyle = dark ? '#E05226' : '#8A8070';
  ctx.textAlign = 'right';
  ctx.fillText(`${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, w - 110 * u, h - 70 * u);

  ctx.strokeStyle = dark ? '#3A352C' : '#D6CCB9';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(120 * u, h - 88 * u);
  ctx.lineTo(w - 280 * u, h - 88 * u);
  ctx.stroke();

  return c;
}

export function renderDocPageToCanvas(doc: DocModel, pageIndex: number, w = 1240): HTMLCanvasElement {
  const pages = docLogicalPages(doc);
  const blocks = pages[pageIndex] || pages[0] || [];
  const h = Math.round((w * 297) / 210);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const u = w / 1240;

  ctx.fillStyle = '#FBF7EF';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#D6CCB9';
  ctx.lineWidth = 2;
  ctx.strokeRect(28 * u, 28 * u, w - 56 * u, h - 56 * u);

  const margin = 100 * u;
  const contentW = w - margin * 2;
  let y = 130 * u;

  const drawTextBlock = (txt: string, font: string, size: number, color: string, indent = 0, gap = 12) => {
    ctx.font = font.replace('{size}', String(Math.round(size * u)));
    ctx.fillStyle = color;
    const lines = wrapTextLines(ctx, txt, contentW - indent);
    const lh = size * 1.48 * u;
    for (const ln of lines) {
      if (y > h - 140 * u) break;
      ctx.fillText(ln, margin + indent, y);
      y += lh;
    }
    y += gap * u;
  };

  if (pageIndex === 0) {
    drawTextBlock(doc.title, '600 {size}px Georgia, serif', 38, '#1E1C18', 0, 6);
    ctx.fillStyle = '#E05226';
    ctx.fillRect(margin, y - 16 * u, contentW * 0.35, 5 * u);
    y += 16 * u;
  }

  for (const b of blocks) {
    if (y > h - 150 * u) break;
    switch (b.type) {
      case 'h1':
        drawTextBlock(b.text || '', '600 {size}px Georgia, serif', 32, '#1E1C18', 0, 10);
        break;
      case 'h2':
        drawTextBlock(b.text || '', '600 {size}px Georgia, serif', 26, '#1E1C18', 0, 8);
        break;
      case 'h3':
        drawTextBlock(b.text || '', '700 {size}px sans-serif', 19, '#1E1C18', 0, 6);
        break;
      case 'bullet':
        ctx.fillStyle = '#E05226';
        ctx.fillRect(margin + 4 * u, y - 10 * u, 8 * u, 8 * u);
        drawTextBlock(b.text || '', '400 {size}px sans-serif', 17, '#2A2620', 26 * u, 6);
        break;
      case 'quote':
        ctx.fillStyle = '#466E3F';
        ctx.fillRect(margin, y - 22 * u, 4 * u, 66 * u);
        drawTextBlock(b.text || '', 'italic {size}px Georgia, serif', 17, '#4A4337', 22 * u, 12);
        break;
      case 'code': {
        ctx.fillStyle = '#F3EDE2';
        ctx.fillRect(margin, y - 22 * u, contentW, 90 * u);
        drawTextBlock(b.text || '', '400 {size}px monospace', 14, '#1E1C18', 14 * u, 12);
        break;
      }
      case 'table': {
        const rows = b.rows || [];
        const cols = Math.max(1, rows[0]?.length || 1);
        const colW = contentW / cols;
        const rowH = 40 * u;
        rows.forEach((r, ri) => {
          if (y + rowH > h - 120 * u) return;
          if (ri === 0) {
            ctx.fillStyle = '#E8DFCF';
            ctx.fillRect(margin, y - rowH + 10 * u, contentW, rowH);
          }
          ctx.strokeStyle = '#D6CCB9';
          ctx.lineWidth = 1.5 * u;
          ctx.strokeRect(margin, y - rowH + 10 * u, contentW, rowH);
          for (let ci = 1; ci < cols; ci++) {
            ctx.beginPath();
            ctx.moveTo(margin + ci * colW, y - rowH + 10 * u);
            ctx.lineTo(margin + ci * colW, y + 10 * u);
            ctx.stroke();
          }
          ctx.font = `${ri === 0 ? '600' : '400'} ${Math.round(14 * u)}px sans-serif`;
          ctx.fillStyle = '#1E1C18';
          r.slice(0, cols).forEach((cell, ci) => {
            const txt = String(cell ?? '');
            ctx.fillText(txt.length > 24 ? txt.slice(0, 23) + '…' : txt, margin + ci * colW + 10 * u, y - 4 * u);
          });
          y += rowH;
        });
        y += 18 * u;
        break;
      }
      default:
        drawTextBlock(b.text || '', '400 {size}px Georgia, serif', 17.5, '#2B2620', 0, 12);
    }
  }

  ctx.font = `500 ${Math.round(14 * u)}px monospace`;
  ctx.fillStyle = '#7B7162';
  ctx.textAlign = 'left';
  ctx.fillText(niceTitle(doc.title).slice(0, 40).toUpperCase(), margin, h - 62 * u);
  ctx.textAlign = 'right';
  ctx.fillText(`PAGE ${pageIndex + 1} OF ${pages.length}`, w - margin, h - 62 * u);

  return c;
}

export function blocksToDocPages(title: string, blocks: DocBlock[]) {
  return docLogicalPages({ title, blocks });
}
