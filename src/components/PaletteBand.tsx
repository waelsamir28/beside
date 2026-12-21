import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TOTAL_FORMATS, TOTAL_FAMILIES } from '../data/formats';
import { GhostWheelPreview } from './FormatWheel';
import { formatBytes } from '../utils/format';

const Counter: React.FC<{ value: number; label: string; suffix?: string; isBytes?: boolean }> = ({ value, label, suffix = '', isBytes = false }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [display, setDisplay] = useState(0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setSeen(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!seen) return;
    let raf = 0;
    const start = performance.now();
    const dur = 1050;
    const from = display;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, seen]);

  return (
    <div ref={ref} className="flex flex-col border-l border-current/20 pl-4">
      <div className="font-display text-4xl font-semibold leading-none tracking-tight sm:text-5xl">
        {isBytes ? formatBytes(display) : Math.round(display).toLocaleString()}
        {suffix && <span className="ml-1 font-mono text-lg font-normal text-accent">{suffix}</span>}
      </div>
      <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] opacity-75">{label}</div>
    </div>
  );
};

export const PaletteBand: React.FC = () => {
  const { stats } = useApp();
  const sectionRef = useRef<HTMLElement | null>(null);
  const textPathRef = useRef<SVGTextPathElement | null>(null);
  const [pickedMsg, setPickedMsg] = useState<string | null>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const el = sectionRef.current;
      if (el && textPathRef.current) {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
        // Offset in SVG user units along the long curved path
        const offset = progress * 900 - 350;
        textPathRef.current.setAttribute('startOffset', `${offset}`);
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pick = (ext: string) => {
    setPickedMsg(`Queued a sample PDF → .${ext.toUpperCase()}`);
    setTimeout(() => setPickedMsg(null), 2400);
  };

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden bg-[#1B1915] text-[#F3EDE2] dark:bg-[#F3EDE2] dark:text-[#1B1915]"
      aria-label="Formats and zero uploads"
    >
      {/* Scrolling curved text band */}
      <div className="pointer-events-none relative h-[130px] w-full sm:h-[165px]">
        <svg viewBox="0 0 1400 165" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <path id="beside-curve" d="M -250 145 C 220 15, 620 170, 1750 35" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.2" />
          <text fontFamily="'Fraunces', Georgia, serif" fontSize="58" fontWeight="600" letterSpacing="-1.2" fill="currentColor" opacity="0.92">
            <textPath ref={textPathRef} href="#beside-curve" startOffset="-350">
              Sixty-two formats · Ten families · Saved beside originals · Never uploaded · Sixty-two formats · Ten families · Saved beside originals ·
            </textPath>
          </text>
        </svg>
      </div>

      <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-8 border-t border-current/15 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:py-12">
        <div className="lg:col-span-5 space-y-6">
          <div className="mono-label text-accent">Palette-crossing interlude · runs anywhere</div>
          <h2 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            One little dial.
            <br />
            <em className="font-normal italic text-accent">Every corner of your disk.</em>
          </h2>
          <p className="max-w-md text-sm leading-relaxed opacity-80">
            No spinning uploads. No queue you can’t see into. Beside lives inside your own operating system and hands finished files straight back to the folder they came from.
          </p>

          <div className="grid grid-cols-2 gap-x-4 gap-y-6 pt-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            <Counter value={TOTAL_FORMATS} label="Formats" />
            <Counter value={TOTAL_FAMILIES} label="Families" />
            <Counter value={0} label="Bytes uploaded" />
            <Counter value={stats.jobsCompleted || 0} label="Local runs here" />
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-current/20 bg-[#F3EDE2] text-[#1E1C18] shadow-[0_24px_50px_-30px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between border-b border-[#D6CCB9] bg-[#ECE5D6] px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-[#6D6456]">
              <span>Ghost wheel · follows your cursor</span>
              <span className="text-[#E05226]">Click a wedge to test</span>
            </div>
            <GhostWheelPreviewWithAction onPick={pick} />
          </div>
          {pickedMsg && (
            <div className="mt-3 text-center font-mono text-xs text-accent">
              {pickedMsg}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

import { useApp as useAppCtx } from '../context/AppContext';
const GhostWheelPreviewWithAction: React.FC<{ onPick: (ext: string) => void }> = ({ onPick }) => {
  const { addSampleJobs, pushToast } = useAppCtx();
  return (
    <GhostWheelPreview
      onPickTarget={(ext) => {
        onPick(ext);
        // Pick a friendly sample that genuinely converts to that target
        const sampleMap: Record<string, string> = {
          docx: 'sample-10', // PDF -> DOCX
          jpg: 'sample-10', // PDF -> JPG pages
          png: 'sample-10',
          txt: 'sample-16', // DOCX -> TXT
          epub: 'sample-16', // DOCX -> EPUB
          webp: 'sample-3', // PNG -> WEBP
          md: 'sample-16',
          xlsx: 'sample-19', // notes -> xlsx (or budget?)
          pptx: 'sample-16', // DOCX -> PPTX deck!
          mp3: 'sample-38', // FLAC sample -> MP3!
          zip: 'sample-3',
          mobi: 'sample-53', // EPUB -> MOBI
        };
        let sid = sampleMap[ext];
        if (ext === 'xlsx') sid = 'sample-26'; // budget? budget xlsx->xlsx re-save; use notes->xlsx
        if (ext === 'xlsx') sid = 'sample-19';
        addSampleJobs([sid], { targetExt: ext, autoConvert: true });
        pushToast({
          title: `Ghost wheel → ${ext.toUpperCase()}`,
          body: 'A sample file was queued with this target — open Convert to download it.',
          tone: 'moss',
        });
      }}
    />
  );
};
