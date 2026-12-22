/**
 * @file src/views/components/hardware-tester/mouse-tester.view.jsx
 * @description Realistic multi-button gaming mouse diagnostic with interactive SVG shell, live wheel direction arrows, quadratic-smoothed pointer trail canvas, X/Y readout, and polling-rate (Hz) gauge.
 * @layer View
 * @usedBy HardwareTesterPage.
 */

import { ArrowDown, ArrowUp, Eraser, RotateCcw } from 'lucide-react';
import {
  triggerRippleOnPointerDown,
  useMouseTesterController,
} from '../../../controllers/hardware-tester.controller.js';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const MOUSE_BUTTONS = [
  { code: 0, label: 'Left Click' },
  { code: 1, label: 'Middle / Wheel' },
  { code: 2, label: 'Right Click' },
  { code: 3, label: 'Side Back (X1)' },
  { code: 4, label: 'Side Forward (X2)' },
];

/**
 * Interactive SVG illustration of a 5-button gaming mouse with live lighting and scroll wheel direction indicators.
 * @param {{ pressedButtons: Set<number>, testedButtons: Set<number>, wheelDir: 'up'|'down'|null }} props - Button & wheel state.
 * @returns {JSX.Element} Realistic mouse diagram.
 */
function RealisticMouseGraphic({ pressedButtons, testedButtons, wheelDir }) {
  const fillFor = (btn, activeFill, testedFill, idleFill) => {
    if (pressedButtons.has(btn)) return activeFill;
    if (testedButtons.has(btn)) return testedFill;
    return idleFill;
  };

  const strokeFor = (btn) => {
    if (pressedButtons.has(btn)) return '#FF7A45';
    if (testedButtons.has(btn)) return '#22D3EE';
    return '#2E3648';
  };

  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-border bg-[#0C0F16] p-4">
      <svg
        viewBox="0 0 210 310"
        className="h-56 w-auto drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)]"
        role="img"
        aria-label="Interactive gaming mouse schematic lighting up clicked buttons and wheel scroll direction"
      >
        <defs>
          <linearGradient id="dt-mouse-body" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1D2230" />
            <stop offset="100%" stopColor="#10131C" />
          </linearGradient>
        </defs>

        {/* Subtle chassis RGB base edge */}
        <path
          d="M105 16 C158 16 178 58 178 122 L176 226 C174 274 146 296 105 296 C64 296 36 274 34 226 L32 122 C32 58 52 16 105 16 Z"
          fill="url(#dt-mouse-body)"
          stroke="rgba(124,92,255,0.45)"
          strokeWidth="2.5"
        />

        {/* Lower palm shell */}
        <path
          d="M36 144 C56 156 154 156 174 144 L174 225 C172 269 145 291 105 291 C65 291 38 269 36 225 Z"
          fill="#141822"
          stroke="#262B38"
          strokeWidth="1.5"
        />

        {/* Palm subtle brand arc accent */}
        <path
          d="M84 234 Q105 250 126 234"
          fill="none"
          stroke="rgba(34,211,238,0.45)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Left Click (Button 0) */}
        <path
          d="M101 20 C60 21 38 56 37 118 L37 137 C58 145 81 147 101 145 Z"
          fill={fillFor(0, '#7C5CFF', '#183446', '#1F2533')}
          stroke={strokeFor(0)}
          strokeWidth="2"
        />
        <text
          x="68"
          y="96"
          textAnchor="middle"
          fill={pressedButtons.has(0) ? '#FFFFFF' : '#9AA3B2'}
          fontSize="11"
          fontWeight="700"
          fontFamily="monospace"
        >
          LMB
        </text>

        {/* Right Click (Button 2) */}
        <path
          d="M109 20 C150 21 172 56 173 118 L173 137 C152 145 129 147 109 145 Z"
          fill={fillFor(2, '#7C5CFF', '#183446', '#1F2533')}
          stroke={strokeFor(2)}
          strokeWidth="2"
        />
        <text
          x="142"
          y="96"
          textAnchor="middle"
          fill={pressedButtons.has(2) ? '#FFFFFF' : '#9AA3B2'}
          fontSize="11"
          fontWeight="700"
          fontFamily="monospace"
        >
          RMB
        </text>

        {/* Wheel Up Arrow Indicator */}
        <path d="M105 34 L98 44 L112 44 Z" fill={wheelDir === 'up' ? '#22D3EE' : '#394256'} />

        {/* Scroll Wheel / Middle Button (Button 1) */}
        <rect
          x="95"
          y="50"
          width="20"
          height="52"
          rx="8"
          fill={fillFor(1, '#FF7A45', '#174A59', '#252B3B')}
          stroke={strokeFor(1)}
          strokeWidth="2"
        />
        {/* Wheel ribs */}
        <line x1="99" y1="62" x2="111" y2="62" stroke="#0B0D12" strokeWidth="2" />
        <line x1="99" y1="72" x2="111" y2="72" stroke="#0B0D12" strokeWidth="2" />
        <line x1="99" y1="82" x2="111" y2="82" stroke="#0B0D12" strokeWidth="2" />
        <line x1="99" y1="92" x2="111" y2="92" stroke="#0B0D12" strokeWidth="2" />

        {/* Wheel Down Arrow Indicator */}
        <path d="M105 118 L98 108 L112 108 Z" fill={wheelDir === 'down' ? '#FF7A45' : '#394256'} />

        {/* Side Forward X2 (Button 4) */}
        <rect
          x="22"
          y="124"
          width="11"
          height="32"
          rx="4"
          fill={fillFor(4, '#7C5CFF', '#183446', '#252C3C')}
          stroke={strokeFor(4)}
          strokeWidth="1.8"
        />
        {/* Side Back X1 (Button 3) */}
        <rect
          x="22"
          y="162"
          width="11"
          height="32"
          rx="4"
          fill={fillFor(3, '#7C5CFF', '#183446', '#252C3C')}
          stroke={strokeFor(3)}
          strokeWidth="1.8"
        />
      </svg>

      <div className="mt-2 flex items-center gap-3 font-mono text-[11px] text-slate-400">
        <span>Scroll Dir:</span>
        <span
          className={`inline-flex items-center gap-0.5 ${
            wheelDir === 'up' ? 'font-bold text-signal' : ''
          }`}
        >
          <Icon icon={ArrowUp} size={12} />
          Up
        </span>
        <span
          className={`inline-flex items-center gap-0.5 ${
            wheelDir === 'down' ? 'font-bold text-accent' : ''
          }`}
        >
          <Icon icon={ArrowDown} size={12} />
          Down
        </span>
      </div>
    </div>
  );
}

/**
 * Renders the interactive Mouse button graphic, live pointer-trail canvas pad, coordinates, and Hz polling estimator.
 * @param {{ isActive?: boolean }} props - Active tab visibility flag.
 * @returns {JSX.Element} Mouse tester panel.
 */
export function MouseTester({ isActive = true }) {
  const {
    canvasRef,
    pressedButtons,
    testedButtons,
    clickCounts,
    scrollCount,
    wheelDir,
    pollingRateHz,
    peakPollingHz,
    pointerCoords,
    handlePointerDown,
    handlePointerUp,
    handlePointerCancel,
    handleWheel,
    handlePointerMove,
    clearCanvasTrail,
    resetMouseTest,
  } = useMouseTesterController(isActive);

  const pollingRatio = Math.min(1, pollingRateHz / 1000);

  return (
    <div onPointerDown={triggerRippleOnPointerDown} className="relative space-y-6 overflow-hidden">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-text">Mouse Tester</h2>
          <p className="text-sm text-text-muted">
            Click inside the capture pad, move to draw a glowing sensor trail, scroll to test wheel
            direction, and measure polling rate (Hz).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={clearCanvasTrail}>
            <Icon icon={Eraser} size={14} />
            Clear
          </Button>
          <Button variant="secondary" size="sm" onClick={resetMouseTest}>
            <Icon icon={RotateCcw} size={14} />
            Reset
          </Button>
        </div>
      </div>

      {/* Button Status Grid (top metrics strip matching reference flow) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {MOUSE_BUTTONS.map((btn) => {
          const isDown = pressedButtons.has(btn.code);
          const wasTested = testedButtons.has(btn.code);
          return (
            <div
              key={btn.code}
              className={`rounded-control border p-3 transition-colors ${
                isDown
                  ? 'border-accent bg-primary/20 text-text shadow-violet-glow'
                  : wasTested
                    ? 'border-signal/60 bg-signal/10 text-text'
                    : 'border-border bg-surface-2/50 text-text-muted'
              }`}
            >
              <p className="text-xs font-semibold">{btn.label}</p>
              <p className="mt-1 font-mono text-lg font-bold text-text">
                {clickCounts[btn.code] || 0}
              </p>
              <p className="text-[11px] text-text-muted">
                {isDown ? 'Pressed' : wasTested ? 'Verified' : 'Untested'}
              </p>
            </div>
          );
        })}
      </div>

      {/* Realistic Mouse Visual + Pointer-Trail Capture Canvas */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <RealisticMouseGraphic
            pressedButtons={pressedButtons}
            testedButtons={testedButtons}
            wheelDir={wheelDir}
          />
        </div>

        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Drawing & Click Capture Canvas Surface */}
          <div className="relative h-[260px] w-full overflow-hidden rounded-card border-2 border-dashed border-primary/45 bg-[#090B10] select-none transition-colors hover:border-signal">
            {/* Background subtle sensor grid */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #262B38 1px, transparent 1px), linear-gradient(to bottom, #262B38 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            {/* Helper prompt watermark */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
              <p className="font-heading text-sm font-semibold text-slate-300">
                Interactive Pointer Capture Pad
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Move cursor or drag touch/pen to trace path • Right-click & side buttons captured
                without popup menu
              </p>
            </div>

            <canvas
              ref={canvasRef}
              aria-label="Mouse pointer capture and trail drawing canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onWheel={handleWheel}
              onContextMenu={(e) => e.preventDefault()}
              className="relative z-10 block h-full w-full cursor-crosshair"
            />
          </div>

          {/* Live X/Y Coordinates, Scroll Counter & Polling Gauge */}
          <div className="space-y-3 rounded-control border border-border bg-surface-2/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-pill border border-border bg-surface px-2.5 py-1 text-text">
                  X: {pointerCoords.x} · Y: {pointerCoords.y}
                </span>
                <span className="rounded-pill border border-border bg-surface px-2.5 py-1 text-signal-text">
                  Live: {pollingRateHz} Hz
                </span>
                <span className="rounded-pill border border-border bg-surface px-2.5 py-1 text-primary-text">
                  Peak: {peakPollingHz} Hz
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-2.5 py-1 text-text">
                Scroll{' '}
                <span
                  key={`up-${scrollCount.up}`}
                  className="dt-check-pop inline-flex items-center gap-0.5 text-signal-text"
                >
                  <Icon icon={ArrowUp} size={12} />
                  {scrollCount.up}
                </span>{' '}
                /{' '}
                <span
                  key={`dn-${scrollCount.down}`}
                  className="dt-check-pop inline-flex items-center gap-0.5 text-primary-text"
                >
                  <Icon icon={ArrowDown} size={12} />
                  {scrollCount.down}
                </span>
              </span>
            </div>

            {/* Smooth Polling Rate Gauge */}
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-pill bg-surface">
                <div
                  className="h-full w-full origin-left dt-brand-gradient transition-transform duration-150 ease-[var(--ease-out)]"
                  style={{ transform: `scaleX(${pollingRatio.toFixed(3)})` }}
                />
              </div>
              <div className="flex justify-between font-mono text-[10px] text-text-muted">
                <span>0 Hz</span>
                <span>500 Hz</span>
                <span>1000+ Hz</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
