import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import PresetsPanel from '../components/PresetsPanel';
import { PaperButton } from '../components/ui';
import { Sun, Moon, RotateCcw, Keyboard, Sliders, Layers, Disc } from 'lucide-react';

export const Settings: React.FC = () => {
  const { settings, updateSettings, presets, updatePresets, resetPresets, factoryReset } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="mx-auto max-w-[1240px] px-4 pt-8 sm:px-6 lg:px-8">
      <div className="border-b border-line pb-5">
        <span className="mono-label text-accent">Preferences · saved locally in this browser</span>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Settings</h1>
      </div>

      {/* Appearance */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Sun className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">Appearance</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">Warm paper in daylight, dark ink at midnight. Switches every page and the wheel instantly.</p>
        </div>
        <div className="lg:col-span-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(
            [
              { id: 'light' as const, title: 'Paper (Light)', sub: 'Cream stock · espresso ink · tangerine' },
              { id: 'dark' as const, title: 'Ink (Dark)', sub: 'Charcoal paper · cream ink · bright moss' },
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

      {/* Format wheel */}
      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Disc className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">Format wheel</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">Choose the hold key, size of wedges, and how dropping works.</p>
          <div className="mt-3 rounded-lg border border-line bg-card p-3 font-mono text-[11px] leading-relaxed text-muted">
            Release the key while hovering a wedge to convert immediately. Release on the center hub to pin the wheel open and click at your own pace. Press <kbd className="kbd">Esc</kbd> to close.
          </div>
        </div>
        <div className="lg:col-span-8 space-y-5 rounded-xl border border-line-strong bg-card p-5">
          <div>
            <div className="mono-label mb-2 text-muted">Summon key (ignored while typing in inputs)</div>
            <div className="flex flex-wrap gap-2">
              {(['Space', 'Alt', 'Shift'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => updateSettings({ wheelKey: k })}
                  className={`btn-tactile rounded-lg border px-4 py-2 text-xs font-semibold ${
                    settings.wheelKey === k ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper text-ink hover:border-ink'
                  }`}
                >
                  Hold {k === 'Alt' ? 'Alt / Option' : k}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mono-label mb-2 text-muted">Wheel diameter</div>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['compact', 'Compact', 'Small hands & small screens'],
                  ['default', 'Balanced', 'Recommended'],
                  ['large', 'Spacious', 'Big trackpad sweeps'],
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
        </div>
      </section>

      {/* Batch & engine */}
      <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2 text-ink">
            <Layers className="h-4 w-4 text-accent" />
            <h2 className="font-display text-2xl font-semibold">Batch &amp; history</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">How many files convert simultaneously, and what this device remembers.</p>
        </div>
        <div className="lg:col-span-8 space-y-3 rounded-xl border border-line-strong bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper px-3 py-2.5">
            <div>
              <div className="text-xs font-semibold text-ink">Parallel conversion jobs</div>
              <div className="font-mono text-[10px] text-muted">More workers = faster batches on multi-core CPUs</div>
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
              ['autoConvertOnDrop', 'Auto-convert files the moment they land on drop zones', settings.autoConvertOnDrop],
              ['keepHistory', 'Keep “Recent conversions” (filenames & sizes only) in localStorage', settings.keepHistory],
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
          <h2 className="font-display text-2xl font-semibold">Default presets</h2>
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
            <h3 className="font-display text-xl font-semibold">Keyboard reference</h3>
          </div>
          <div className="mt-3 divide-y divide-line text-xs">
            {[
              [`Hold ${settings.wheelKey === 'Space' ? 'Space' : settings.wheelKey}`, 'Bloom wheel at cursor'],
              ['Ctrl / Cmd + O', 'Choose files'],
              ['Ctrl / Cmd + ,', 'Open this page'],
              ['?', 'Shortcut sheet'],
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
            <h3 className="font-display text-xl font-semibold text-ink">Reset Beside preferences</h3>
            <p className="mt-1 text-xs text-muted">Restores default paper theme, wheel key, presets, and clears recent history metadata. Files on your disk are never touched.</p>
          </div>
          <div className="mt-4">
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <PaperButton variant="primary" onClick={() => { factoryReset(); setConfirmReset(false); }}>Confirm reset</PaperButton>
                <PaperButton variant="outline" onClick={() => setConfirmReset(false)}>Cancel</PaperButton>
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
