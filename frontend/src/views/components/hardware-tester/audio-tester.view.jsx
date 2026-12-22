/**
 * @file src/views/components/hardware-tester/audio-tester.view.jsx
 * @description Realistic dual-speaker stereo diagnostic with Left/Center/Right StereoPannerNode playback, live AnalyserNode sound wave canvas, concentric expanding speaker rings, and capped safe volume control.
 * @layer View
 * @usedBy HardwareTesterPage.
 */

import { Headphones, Play, Square, Volume2 } from 'lucide-react';
import { useAudioTesterController } from '../../../controllers/hardware-tester.controller.js';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const CHANNELS = [
  { id: 'left', label: 'Left Speaker', badge: 'L', freq: '440 Hz · Pan -1.0' },
  { id: 'center', label: 'Stereo Center (L + R)', badge: 'L + R', freq: '480 Hz · Pan 0.0' },
  { id: 'right', label: 'Right Speaker', badge: 'R', freq: '523.25 Hz · Pan +1.0' },
];

/**
 * Renders an unbranded realistic studio monitor speaker with concentric GPU sound rings and cone pulse when active.
 * @param {{ side: 'Left'|'Right', active: boolean }} props - Speaker side and active state.
 * @returns {JSX.Element} Studio speaker graphic.
 */
function StudioSpeaker({ side, active }) {
  const accentColor = side === 'Left' ? '#22D3EE' : '#FF7A45';

  return (
    <div
      className={`relative flex flex-col items-center rounded-card border p-4 transition-colors ${
        active
          ? 'border-signal bg-[#0E131D] shadow-[0_12px_32px_-12px_rgba(34,211,238,0.35)]'
          : 'border-border bg-[#0C0F16]'
      }`}
    >
      <div className="relative flex h-44 w-32 items-center justify-center">
        {/* Expanding Concentric Sound Rings while playing (GPU transform + opacity only) */}
        {active && (
          <>
            <span
              aria-hidden="true"
              className="dt-speaker-ring pointer-events-none absolute top-[54%] h-20 w-20 rounded-full border-2 border-signal/70"
            />
            <span
              aria-hidden="true"
              style={{ animationDelay: '450ms' }}
              className="dt-speaker-ring pointer-events-none absolute top-[54%] h-20 w-20 rounded-full border-2 border-primary/60"
            />
          </>
        )}

        <svg
          viewBox="0 0 130 190"
          className="relative z-10 h-full w-auto"
          role="img"
          aria-label={`${side} studio speaker monitor${active ? ' playing test tone' : ''}`}
        >
          {/* Acoustic Enclosure */}
          <rect
            x="14"
            y="8"
            width="102"
            height="174"
            rx="16"
            fill="#141824"
            stroke={active ? accentColor : '#2C3448'}
            strokeWidth="2.5"
          />
          <rect
            x="22"
            y="16"
            width="86"
            height="158"
            rx="11"
            fill="#0F131D"
            stroke="#222838"
            strokeWidth="1"
          />

          {/* Top Tweeter Dome */}
          <circle cx="65" cy="48" r="18" fill="#1C2232" stroke="#364158" strokeWidth="1.5" />
          <circle
            cx="65"
            cy="48"
            r="9"
            fill={active ? accentColor : '#2B3447'}
            className={active ? 'dt-speaker-cone-pulse' : ''}
          />

          {/* Main Kevlar / Carbon Woofer Cone */}
          <circle cx="65" cy="116" r="36" fill="#181D2B" stroke="#343D52" strokeWidth="2" />
          <g className={active ? 'dt-speaker-cone-pulse' : ''}>
            <circle
              cx="65"
              cy="116"
              r="28"
              fill="#222A3C"
              stroke={active ? accentColor : '#2E3648'}
              strokeWidth="1.5"
            />
            <circle cx="65" cy="116" r="11" fill={active ? '#7C5CFF' : '#111520'} />
          </g>

          {/* Status Power LED */}
          <circle cx="65" cy="166" r="3" fill={active ? '#22C55E' : '#3E465B'} />
        </svg>
      </div>

      <span className="mt-1 font-mono text-xs font-semibold text-slate-200">
        {side} Channel {active ? '• LIVE' : ''}
      </span>
    </div>
  );
}

/**
 * Renders the Web Audio API stereo speaker tester with dual speakers, live AnalyserNode waves, and volume slider.
 * @param {{ isActive?: boolean }} props - Active tab visibility flag.
 * @returns {JSX.Element} Audio tester panel.
 */
export function AudioTester({ isActive = true }) {
  const {
    activeChannel,
    testedChannels,
    volume,
    setVolume,
    playStereoTone,
    stopTone,
    audioError,
    waveformCanvasRef,
  } = useAudioTesterController(isActive);

  const leftActive = activeChannel === 'left' || activeChannel === 'center';
  const rightActive = activeChannel === 'right' || activeChannel === 'center';

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-text">Speaker &amp; Audio Tester</h2>
          <p className="text-sm text-text-muted">
            Verify Left, Right, or Dual stereo imaging with real Web Audio synthesis and live sound
            waves.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Volume Slider (safe capped output) */}
          <div className="flex items-center gap-2.5 rounded-control border border-border bg-surface-2 px-3 py-2 text-xs">
            <Icon icon={Volume2} size="dense" className="text-signal" />
            <label htmlFor="dt-audio-volume" className="font-medium text-text-muted">
              Volume
            </label>
            <input
              id="dt-audio-volume"
              type="range"
              min="5"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Test tone volume (safe capped level)"
              className="h-1.5 w-24 cursor-pointer accent-primary"
            />
            <span className="w-8 text-right font-mono font-semibold text-text">{volume}%</span>
          </div>

          {activeChannel && (
            <Button variant="danger" size="sm" onClick={stopTone}>
              <Icon icon={Square} size={14} />
              Stop Tone
            </Button>
          )}
        </div>
      </div>

      {audioError && (
        <p
          role="alert"
          className="rounded-control border border-danger/40 bg-danger/10 p-3 text-xs text-danger-text"
        >
          {audioError}
        </p>
      )}

      {/* Dual Realistic Speakers Flanking Live AnalyserNode Sound Wave Stage */}
      <div className="grid items-stretch gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <StudioSpeaker side="Left" active={leftActive} />
        </div>

        <div className="flex flex-col justify-between rounded-card border border-border bg-[#090B10] p-4 lg:col-span-6">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-slate-300">LIVE SOUND WAVE ANALYSER</span>
            <span
              className={`rounded-pill px-2.5 py-0.5 font-mono text-[11px] ${
                activeChannel
                  ? 'bg-signal/20 text-cyan-300'
                  : 'border border-white/10 text-slate-400'
              }`}
            >
              {activeChannel ? `Playing: ${activeChannel.toUpperCase()}` : 'Standby'}
            </span>
          </div>

          <div className="relative my-3 h-28 w-full overflow-hidden rounded-control border border-[#23293A] bg-[#0B0E15]">
            {!activeChannel && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-500">
                Click a speaker channel below to stream real-time audio waves
              </div>
            )}
            <canvas
              ref={waveformCanvasRef}
              aria-label="Live stereo audio waveform and frequency visualizer"
              className="block h-full w-full"
            />
          </div>

          <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
            <span>PAN -1.0 (L)</span>
            <span>STEREO (0.0)</span>
            <span>PAN +1.0 (R)</span>
          </div>
        </div>

        <div className="lg:col-span-3">
          <StudioSpeaker side="Right" active={rightActive} />
        </div>
      </div>

      {/* Play / Stop Channel Trigger Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {CHANNELS.map((ch) => {
          const isPlaying = activeChannel === ch.id;
          const wasTested = testedChannels.has(ch.id);
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => playStereoTone(ch.id)}
              aria-pressed={isPlaying}
              className={`dt-card flex items-center justify-between gap-3 p-4 text-left transition-all ${
                isPlaying
                  ? 'border-signal bg-primary/15 shadow-violet-glow'
                  : wasTested
                    ? 'border-success/50 bg-success/5 hover:border-primary/60'
                    : 'hover:border-primary/60'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-bold text-primary-text">
                    {ch.badge}
                  </span>
                  <p className="font-heading text-sm font-bold text-text">{ch.label}</p>
                </div>
                <p className="mt-1 font-mono text-xs text-text-muted">{ch.freq}</p>
              </div>

              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  isPlaying ? 'bg-danger text-white' : 'bg-surface-2 text-signal-text'
                }`}
              >
                {isPlaying ? (
                  <Icon icon={Square} size="dense" />
                ) : (
                  <Icon icon={Play} size="dense" className="translate-x-[1px]" />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Safety Note */}
      <div className="flex items-start gap-3 rounded-control border border-border bg-surface-2/50 p-4 text-xs text-text-muted">
        <Icon icon={Headphones} size="dense" className="mt-0.5 shrink-0 text-primary" />
        <p>
          <strong>Volume safety:</strong> Tones start at a low 30% preset and output gain is
          software-capped to protect speakers and hearing. If Left plays in both ears, check OS Mono
          Audio settings or your 3.5mm TRS cable seating.
        </p>
      </div>
    </div>
  );
}
