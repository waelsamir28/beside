import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { formatByExt, wheelTargetsFor, TOTAL_FORMATS } from '../data/formats';
import { useApp } from '../context/AppContext';

function polar(cx: number, cy: number, r: number, angleRad: number) {
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) };
}

export function donutWedgePath(cx: number, cy: number, rOuter: number, rInner: number, startA: number, endA: number) {
  const p1 = polar(cx, cy, rOuter, startA);
  const p2 = polar(cx, cy, rOuter, endA);
  const p3 = polar(cx, cy, rInner, endA);
  const p4 = polar(cx, cy, rInner, startA);
  const large = endA - startA > Math.PI ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function indexFromAngle(dx: number, dy: number, count: number): number {
  const angle = Math.atan2(dy, dx); // -PI .. PI
  // Convert so top (-PI/2) is start of sector 0: offset = angle + PI/2
  let rel = angle + Math.PI / 2;
  const step = (Math.PI * 2) / count;
  // Shift half a sector back since sector i is centered at startA + step/2 in our slice fn
  rel += step / 2;
  while (rel < 0) rel += Math.PI * 2;
  while (rel >= Math.PI * 2) rel -= Math.PI * 2;
  return Math.floor(rel / step) % count;
}

const familyShortName = (fam: string) => {
  const map: Record<string, string> = {
    images: 'image',
    pdf: 'print',
    docs: 'doc',
    sheets: 'sheet',
    slides: 'deck',
    audio: 'audio',
    video: 'video',
    archives: 'pack',
    ebooks: 'book',
    subtitles: 'subs',
  };
  return map[fam] || 'file';
};

interface WheelConversionProgress {
  progress: number;
  done: number;
  total: number;
  failed: number;
}

// The live global cursor wheel. Rendered once in App.
export const GlobalFormatWheel: React.FC<{ conversion?: WheelConversionProgress | null }> = ({ conversion = null }) => {
  const { wheel, closeWheel, chooseWheelTarget, hoveredWheelExtRef, setWheelPos, settings, addRealFiles, addSampleJobs, navigate, pushToast } = useApp();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const isDragOverlay = new URLSearchParams(window.location.search).has('drag-overlay');
  const ar = settings.language === 'ar';
  const centerRef = useRef({ cx: 0, cy: 0, radius: 158, innerR: 52 });

  const primaryExt = wheel.sourceExts[0] || 'pdf';
  const wedges = useMemo(() => wheelTargetsFor(primaryExt, undefined, 12), [primaryExt]);

  const viewport = typeof window !== 'undefined' ? { w: window.innerWidth, h: window.innerHeight } : { w: 1200, h: 800 };
  const baseRadius = settings.wheelSize === 'compact' ? 126 : settings.wheelSize === 'large' ? 184 : 156;
  const radius = Math.min(baseRadius, Math.max(116, viewport.w * 0.36), Math.max(116, viewport.h * 0.36));
  const innerR = Math.round(radius * 0.34);

  const pad = radius + 46;
  const cx = Math.max(pad, Math.min(viewport.w - pad, wheel.x));
  const cy = Math.max(radius + 30, Math.min(viewport.h - pad, wheel.y));
  centerRef.current = { cx, cy, radius, innerR };

  useEffect(() => {
    setHoverIdx(null);
    hoveredWheelExtRef.current = null;
  }, [wheel.open, wheel.x, wheel.y, hoveredWheelExtRef]);

  useEffect(() => {
    hoveredWheelExtRef.current = hoverIdx != null ? wedges[hoverIdx]?.ext ?? null : null;
  }, [hoverIdx, wedges, hoveredWheelExtRef]);

  const computeHoverFromPoint = useCallback(
    (px: number, py: number) => {
      const { cx: ccx, cy: ccy, radius: rr, innerR: ri } = centerRef.current;
      const dx = px - ccx;
      const dy = py - ccy;
      const dist = Math.hypot(dx, dy);
      if (dist < ri * 0.95 || dist > rr * 1.14) {
        setHoverIdx(null);
        return;
      }
      setHoverIdx(indexFromAngle(dx, dy, wedges.length));
    },
    [wedges.length]
  );

  // Keyboard navigation inside wheel + native OS drag hover/drop support
  useEffect(() => {
    if (!wheel.open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWheel();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        setHoverIdx((h) => (h == null ? 0 : (h + 1) % wedges.length));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setHoverIdx((h) => (h == null ? wedges.length - 1 : (h - 1 + wedges.length) % wedges.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (hoverIdx != null && wedges[hoverIdx]) chooseWheelTarget(wedges[hoverIdx].ext);
      }
    };

    // During native OS drag, pointer events don't fire — use dragover/drop with angle math!
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      if (wheel.dragTracking) setWheelPos(e.clientX, e.clientY);
      computeHoverFromPoint(e.clientX, e.clientY);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      computeHoverFromPoint(e.clientX, e.clientY);
      const { cx: ccx, cy: ccy, radius: rr, innerR: ri } = centerRef.current;
      const dx = e.clientX - ccx;
      const dy = e.clientY - ccy;
      const dist = Math.hypot(dx, dy);
      let picked: string | undefined;
      if (dist >= ri * 0.4 && dist <= rr * 1.2) {
        const idx = indexFromAngle(dx, dy, wedges.length);
        picked = wedges[idx]?.ext;
      }
      const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
      const draggedSampleId = e.dataTransfer?.getData('application/beside-sample') || '';
      const keepOverlayForConversion = isDragOverlay && files.length > 0 && !!picked;
      if (!keepOverlayForConversion) closeWheel();
      if (draggedSampleId && picked) {
        addSampleJobs([draggedSampleId], { targetExt: picked, autoConvert: true });
        pushToast({ title: `Sample dropped on ${picked.toUpperCase()}`, body: 'Converting locally — result ready in the queue.', tone: 'accent' });
        return;
      }
      if (files.length) {
        if (picked) {
          if (isDragOverlay) {
            const electronRequire = (window as Window & {
              require?: (id: string) => {
                ipcRenderer: { send: (channel: string, value: unknown) => void };
                webUtils: { getPathForFile: (file: File) => string };
              };
            }).require;
            let resolvedFilePaths: string[] = [];
            try {
              const electron = electronRequire?.('electron');
              resolvedFilePaths = files.map((file) => electron?.webUtils.getPathForFile(file) || '');
            } catch {
              resolvedFilePaths = [];
            }
            if (resolvedFilePaths.length === files.length && resolvedFilePaths.every(Boolean)) {
              const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
              electronRequire?.('electron').ipcRenderer.send('drag-overlay:converting', { requestId });
              electronRequire?.('electron').ipcRenderer.send('drag-overlay:convert', { filePaths: resolvedFilePaths, targetExt: picked, requestId });
            } else {
              electronRequire?.('electron').ipcRenderer.send('drag-overlay:error', 'Windows did not provide a local path for the dropped file.');
              closeWheel();
            }
          } else {
            addRealFiles(files, { targetExt: picked, autoConvert: true });
            navigate('convert');
            pushToast({ title: `Converting ${files.length} file${files.length > 1 ? 's' : ''} → ${picked.toUpperCase()}`, body: 'Dropped straight onto the format wheel.', tone: 'accent' });
          }
        } else if (wheel.dragTracking) {
          addRealFiles(files, { autoConvert: true });
          navigate('convert');
          pushToast({
            title: `Landed ${files.length} file${files.length > 1 ? 's' : ''} in Convert`,
            body: 'Drop directly over one format wedge to choose the target.',
            tone: 'accent',
          });
        }
      } else if (picked) {
        chooseWheelTarget(picked);
      }
      if (isDragOverlay && !keepOverlayForConversion) {
        const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { send: (channel: string) => void } } }).require;
        electronRequire?.('electron').ipcRenderer.send('drag-overlay:finished');
      }
    };

    window.addEventListener('keydown', onKey, true);
    window.addEventListener('dragover', onDragOver, true);
    window.addEventListener('drop', onDrop, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('dragover', onDragOver, true);
      window.removeEventListener('drop', onDrop, true);
    };
  }, [wheel.open, wheel.dragTracking, wedges, hoverIdx, closeWheel, chooseWheelTarget, setWheelPos, computeHoverFromPoint, addRealFiles, addSampleJobs, navigate, pushToast, isDragOverlay]);

  if (!wheel.open) return null;

  const hoveredWedge = hoverIdx != null ? wedges[hoverIdx] : undefined;
  const hoveredDef = hoveredWedge ? formatByExt(hoveredWedge.ext) : undefined;
  const singleSrc = wheel.sourceExts.length === 1 ? wheel.sourceExts[0] : null;
  const centerLabel = singleSrc ? (formatByExt(singleSrc)?.label || singleSrc.toUpperCase()).slice(0, 5) : 'MIX';
  const wheelColors = {
    paper: { surface: 'var(--card)', wedge: 'var(--card)', active: 'var(--accent)', source: 'var(--sand)', ink: 'var(--ink)', muted: 'var(--muted)', stroke: 'var(--line)', hub: 'var(--ink)', hubText: 'var(--paper)', hubAccent: 'var(--accent)' },
    ocean: { surface: '#EAF6F7', wedge: '#F5FBFB', active: '#178B9B', source: '#CBE8EA', ink: '#15383D', muted: '#51777B', stroke: '#B4D4D7', hub: '#15383D', hubText: '#EAF6F7', hubAccent: '#53C5CE' },
    berry: { surface: '#281D32', wedge: '#34263F', active: '#D875BF', source: '#49314F', ink: '#F8EAF8', muted: '#C6A9CC', stroke: '#604767', hub: '#170F1E', hubText: '#F8EAF8', hubAccent: '#F2A9DE' },
  }[settings.wheelTheme];
  const step = (Math.PI * 2) / wedges.length;
  const gap = 0.028;
  const labelFont = radius > 145 ? 14 : 12;
  const boxSize = (radius + 22) * 2;

  return (
    <div className="fixed inset-0 z-[120]" style={{ pointerEvents: 'auto' }}>
      {/* Transparent backdrop to catch clicks away from wheel */}
      <div
        className={`absolute inset-0 ${isDragOverlay ? '' : 'bg-black/[0.04] dark:bg-black/20'}`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          closeWheel();
          if (isDragOverlay) {
            const electronRequire = (window as Window & { require?: (id: string) => { ipcRenderer: { send: (channel: string) => void } } }).require;
            electronRequire?.('electron').ipcRenderer.send('drag-overlay:finished');
          }
        }}
      />
      <div
        className="pointer-events-auto fixed"
        style={{ left: cx, top: cy, width: 0, height: 0, zIndex: 121 }}
        onPointerMove={(e) => computeHoverFromPoint(e.clientX, e.clientY)}
      >
        <div className={`${settings.wheelAnimation ? 'wheel-bloom' : ''} relative`} style={{ left: -boxSize / 2, top: -boxSize / 2, width: boxSize, height: boxSize }}>
          <svg width={boxSize} height={boxSize} viewBox={`0 0 ${boxSize} ${boxSize}`} style={{ overflow: 'visible', filter: 'drop-shadow(0 24px 40px rgba(24,18,8,0.28))' }}>
            <g transform={`translate(${boxSize / 2}, ${boxSize / 2})`}>
              {/* Outer backing disc for clean solid look */}
              <circle cx={0} cy={0} r={radius + 5} fill={wheelColors.surface} stroke={wheelColors.ink} strokeWidth={1.5} />
              {wedges.map((w, i) => {
                const midAngle = -Math.PI / 2 + i * step;
                const startA = midAngle - step / 2 + gap / 2;
                const endA = midAngle + step / 2 - gap / 2;
                const d = donutWedgePath(0, 0, radius, innerR, startA, endA);
                const active = hoverIdx === i;
                const isSource = singleSrc && w.ext === singleSrc;
                const lift = active ? 5 : 0;
                const tx = Math.cos(midAngle) * lift;
                const ty = Math.sin(midAngle) * lift;
                const lp = polar(0, 0, (radius + innerR) / 2 + 2, midAngle);
                const famShort = familyShortName(w.family);
                return (
                  <g
                    key={w.ext}
                    style={{
                      transform: `translate(${tx}px, ${ty}px)`,
                      transition: 'transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1)',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={() => setHoverIdx(i)}
                    onPointerEnter={() => setHoverIdx(i)}
                    onClick={(e) => {
                      e.stopPropagation();
                      chooseWheelTarget(w.ext);
                    }}
                  >
                    <path
                      d={d}
                      fill={active ? wheelColors.active : isSource ? wheelColors.source : wheelColors.wedge}
                      stroke={wheelColors.stroke}
                      strokeWidth={0.75}
                    />
                    <text
                      x={lp.x}
                      y={lp.y - 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={labelFont}
                      fontFamily="'JetBrains Mono', monospace"
                      fontWeight={700}
                      fill={active ? '#fff8ee' : wheelColors.ink}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {w.label}
                    </text>
                    <text
                      x={lp.x}
                      y={lp.y + 13}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={8.5}
                      fontFamily="'JetBrains Mono', monospace"
                      letterSpacing="0.06em"
                      fill={active ? '#fff3e8' : wheelColors.muted}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {isSource ? 're-size' : w.writeLocal === 'sibling' ? 'desk*' : famShort}
                    </text>
                  </g>
                );
              })}
              {/* Center hub */}
              <circle
                cx={0}
                cy={0}
                r={innerR - 4}
                fill={wheelColors.hub}
                onClick={(e) => {
                  e.stopPropagation();
                }}
                style={{ cursor: 'default' }}
              />
              <text
                x={0}
                y={-7}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={conversion ? 15 : centerLabel.length > 3 ? 13 : 18}
                fontFamily="'JetBrains Mono', monospace"
                fontWeight={700}
                fill={wheelColors.hubText}
                style={{ pointerEvents: 'none' }}
              >
                {centerLabel}
              </text>
              <text
                x={0}
                y={12}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={conversion ? 9 : 8.5}
                fontFamily="'JetBrains Mono', monospace"
                fill={wheelColors.hubAccent}
                style={{ pointerEvents: 'none' }}
              >
                {conversion ? `${Math.round(conversion.progress)}%` : wheel.pinned ? (ar ? 'انقر' : 'click') : (ar ? 'أفلت' : 'release')}
              </text>
              {conversion && (
                <g className={settings.wheelAnimation ? 'wheel-processing' : undefined}>
                  <circle cx={0} cy={0} r={innerR - 7} fill="none" stroke={wheelColors.stroke} strokeWidth={2.5} opacity={0.75} />
                  <circle
                    cx={0}
                    cy={0}
                    r={innerR - 7}
                    fill="none"
                    stroke={wheelColors.hubAccent}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * (innerR - 7)}`}
                    strokeDashoffset={`${2 * Math.PI * (innerR - 7) * (1 - conversion.progress / 100)}`}
                    transform="rotate(-90)"
                  />
                </g>
              )}
            </g>
          </svg>
        </div>

        {/* Floating label card under wheel */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-center"
          style={{ top: radius + 14 }}
        >
          <div className="rounded-md border px-3 py-1.5 font-mono text-[11px] shadow-sm" style={{ background: wheelColors.surface, color: wheelColors.ink, borderColor: wheelColors.stroke }}>
            {conversion ? (
              <span>
                {conversion.total > 0 ? (
                  <>
                    <strong style={{ color: wheelColors.hubAccent }}>{conversion.done}/{conversion.total}</strong>
                    <span style={{ color: wheelColors.muted }}>
                      {' · '}
                      {conversion.done === conversion.total
                        ? conversion.failed
                          ? `${conversion.failed} ${ar ? 'فشل' : 'failed'}`
                          : ar ? 'اكتمل' : 'Complete'
                        : conversion.failed
                          ? `${conversion.failed} ${ar ? 'فشل' : 'failed'}`
                          : ar ? 'جارٍ التحويل محليًا' : 'Converting locally'}
                    </span>
                  </>
                ) : (
                  <span style={{ color: wheelColors.muted }}>{ar ? 'جارٍ تجهيز التحويل…' : 'Preparing conversion…'}</span>
                )}
              </span>
            ) : hoveredWedge ? (
              <span>
                <span style={{ color: wheelColors.muted }}>→ </span>
                <strong style={{ color: wheelColors.hubAccent }}>{hoveredWedge.label}</strong>
                <span style={{ color: wheelColors.muted }}> · {hoveredDef?.name || ''}</span>
              </span>
            ) : (
              <span style={{ color: wheelColors.muted }} dir={settings.language === 'ar' ? 'rtl' : 'ltr'}>
                {ar ? 'أسقط على صيغة أو انقر · ' : 'Drop on a format or click · '}
                {wheel.label.length > 26 ? wheel.label.slice(0, 25) + '…' : wheel.label}
              </span>
            )}
          </div>
          {hoveredWedge?.writeLocal === 'sibling' && (
            <div className="mt-1 font-mono text-[10px] text-accent">
              {ar ? '* محرك سطح المكتب — تحفظ معاينة المتصفح أقرب صيغة محلية' : '* Desktop codec — browser preview saves closest local format'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Ghost wheel preview — used on Home's palette-crossing band: follows cursor with warm spring lag.
export const GhostWheelPreview: React.FC<{ onPickTarget?: (ext: string) => void }> = ({ onPickTarget }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ x: 210, y: 150 });
  const [activeIdx, setActiveIdx] = useState<number | null>(0);
  const posRef = useRef({ x: 210, y: 150 });
  const targetRef = useRef({ x: 210, y: 150 });
  const mouseInside = useRef(false);
  const [cursorLocal, setCursorLocal] = useState({ x: 210, y: 150 });

  const wedges = useMemo(() => wheelTargetsFor('pdf', ['docx', 'jpg', 'png', 'txt', 'epub', 'webp', 'md', 'xlsx', 'pptx', 'mp3', 'zip', 'mobi'], 12), []);
  const R = 128;
  const innerR = 45;

  useEffect(() => {
    let raf = 0;
    let frame = 0;
    const tick = () => {
      posRef.current.x += (targetRef.current.x - posRef.current.x) * 0.12;
      posRef.current.y += (targetRef.current.y - posRef.current.y) * 0.12;
      frame++;
      if (frame % 2 === 0 || Math.hypot(targetRef.current.x - posRef.current.x, targetRef.current.y - posRef.current.y) < 0.5) {
        setPos({ ...posRef.current });
      }
      if (!mouseInside.current) {
        // Idle gentle rotation highlight
        setActiveIdx(Math.floor(frame / 45) % wedges.length);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [wedges.length]);

  const onMove = (e: React.PointerEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    setCursorLocal({ x: lx, y: ly });
    mouseInside.current = true;
    targetRef.current = {
      x: Math.max(R + 16, Math.min(rect.width - R - 16, lx)),
      y: Math.max(R + 10, Math.min(rect.height - R - 10, ly)),
    };
    // Highlight wedge nearest cursor relative to trailing ghost center
    const dx = lx - posRef.current.x;
    const dy = ly - posRef.current.y;
    if (Math.hypot(dx, dy) > innerR * 0.8) setActiveIdx(indexFromAngle(dx, dy, wedges.length));
  };

  const box = (R + 14) * 2;
  const step = (Math.PI * 2) / wedges.length;

  return (
    <div
      ref={containerRef}
      onPointerMove={onMove}
      onPointerEnter={() => {
        mouseInside.current = true;
      }}
      onPointerLeave={() => {
        mouseInside.current = false;
      }}
      className="relative h-[330px] w-full cursor-crosshair overflow-hidden select-none sm:h-[370px]"
      style={{ cursor: 'none' }}
    >
      {/* Dashed target trail crosshair showing where the real cursor is */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: mouseInside.current ? 0.65 : 0 }}>
        <line x1={cursorLocal.x} y1={0} x2={cursorLocal.x} y2={380} stroke="#E05226" strokeWidth={1} strokeDasharray="3 5" />
        <line x1={0} y1={cursorLocal.y} x2={900} y2={cursorLocal.y} stroke="#E05226" strokeWidth={1} strokeDasharray="3 5" />
      </svg>

      <div
        className="pointer-events-auto absolute"
        style={{ left: pos.x, top: pos.y, width: 0, height: 0 }}
      >
        <div style={{ position: 'absolute', left: -box / 2, top: -box / 2, width: box, height: box }}>
          <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} style={{ overflow: 'visible' }}>
            <g transform={`translate(${box / 2}, ${box / 2})`}>
              <circle cx={0} cy={0} r={R + 5} fill="#FBF7EF" stroke="#1E1C18" strokeWidth={1.5} />
              {wedges.map((w, i) => {
                const midAngle = -Math.PI / 2 + i * step;
                const d = donutWedgePath(0, 0, R, innerR, midAngle - step / 2 + 0.03, midAngle + step / 2 - 0.03);
                const active = activeIdx === i;
                const lp = polar(0, 0, (R + innerR) / 2, midAngle);
                return (
                  <g
                    key={w.ext}
                    style={{ cursor: 'pointer' }}
                    onPointerEnter={(e) => {
                      e.stopPropagation();
                      setActiveIdx(i);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPickTarget?.(w.ext);
                    }}
                  >
                    <path d={d} fill={active ? '#E05226' : '#FBF7EF'} stroke="#D6CCB9" strokeWidth={0.8} />
                    <text
                      x={lp.x}
                      y={lp.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={12}
                      fontFamily="'JetBrains Mono', monospace"
                      fontWeight={700}
                      fill={active ? '#fff8ee' : '#1E1C18'}
                    >
                      {w.label}
                    </text>
                  </g>
                );
              })}
              <circle cx={0} cy={0} r={innerR - 4} fill="#1E1C18" />
              <text x={0} y={-4} textAnchor="middle" dominantBaseline="central" fontSize={14} fontFamily="'JetBrains Mono', monospace" fontWeight={700} fill="#F3EDE2">
                {activeIdx != null ? `PDF` : 'PDF'}
              </text>
              <text x={0} y={11} textAnchor="middle" dominantBaseline="central" fontSize={8} fontFamily="'JetBrains Mono', monospace" fill="#E05226">
                → {activeIdx != null ? wedges[activeIdx]?.label : ''}
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Real cursor pointer marker */}
      <div className="pointer-events-none absolute" style={{ left: cursorLocal.x, top: cursorLocal.y, transform: 'translate(6px, -4px)', opacity: mouseInside.current ? 1 : 0 }}>
        <svg width="18" height="24" viewBox="0 0 18 24">
          <path d="M1 1 L1 19 L6 14 L10 22 L13 20 L9 13 L16 13 Z" fill="#E05226" stroke="#FBF7EF" strokeWidth="1.5" />
        </svg>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#D6CCB9] bg-[#FBF7EF]/90 px-3 py-1 font-mono text-[10px] text-[#4E4639]">
        {mouseInside.current
          ? `Drop target: PDF → ${activeIdx != null ? wedges[activeIdx]?.label : ''} · click a wedge to run it`
          : `${TOTAL_FORMATS} formats on one quiet dial · move your cursor here`}
      </div>
    </div>
  );
};
