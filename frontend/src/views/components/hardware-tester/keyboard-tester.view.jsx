/**
 * @file src/views/components/hardware-tester/keyboard-tester.view.jsx
 * @description Realistic 104-key ANSI mechanical keyboard diagnostic with physical event.code tracking, 3D beveled keycaps, left/right modifier distinction, safe preventDefault focus handling, and OLED lock telemetry.
 * @layer View
 * @usedBy HardwareTesterPage.
 */

import { Keyboard, Pause, Play, RotateCcw, Smartphone } from 'lucide-react';
import {
  ALL_ANSI_KEY_CODES,
  ANSI_MAIN_ROWS,
  ANSI_NAV_CELLS,
  ANSI_NUMPAD_CELLS,
} from '../../../constants/keyboard-layout.constant.js';
import {
  triggerRippleOnPointerDown,
  useKeyboardTesterController,
} from '../../../controllers/hardware-tester.controller.js';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders a single 3D beveled keycap with pressed, tested, and idle tactile styling.
 * @param {{ label: string, sub?: string, isPressed: boolean, wasTested: boolean, className?: string, style?: object, code: string }} props - Keycap props.
 * @returns {JSX.Element} Keycap tile.
 */
function Keycap({ label, sub, isPressed, wasTested, className = '', style, code }) {
  const isCompactLabel = label.length > 2;
  const stateClasses = isPressed
    ? 'translate-y-[2px] scale-[0.97] border-accent bg-primary text-white shadow-[0_1px_0_#3E2899,0_0_18px_rgba(124,92,255,0.65)] transition-[transform,background-color,border-color,box-shadow] duration-[70ms]'
    : wasTested
      ? 'border-signal/70 bg-[#142938] text-cyan-200 shadow-[0_3px_0_#09141C,0_0_10px_rgba(34,211,238,0.22)] transition-[transform,background-color,border-color,box-shadow] duration-[420ms] ease-[var(--ease-out)]'
      : 'border-[#2E3648] bg-gradient-to-b from-[#232836] to-[#191D28] text-slate-200 shadow-[0_3px_0_#0B0E14] transition-[transform,background-color,border-color,box-shadow] duration-[420ms] ease-[var(--ease-out)]';

  return (
    <div
      data-key-code={code}
      data-key-state={isPressed ? 'pressed' : wasTested ? 'tested' : 'idle'}
      style={style}
      className={`relative flex select-none flex-col items-center justify-center rounded-[6px] border px-1 font-mono leading-none ${stateClasses} ${className}`}
    >
      {/* Top sculpted keycap surface dish */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-[4px] border border-white/[0.06]"
      />
      {sub && (
        <span className="pointer-events-none text-[8px] font-medium text-slate-400">{sub}</span>
      )}
      <span
        className={`pointer-events-none relative font-semibold ${
          isCompactLabel ? 'text-[9px] tracking-tight' : 'text-[11px]'
        }`}
      >
        {label}
      </span>
      {wasTested && !isPressed && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 bottom-[2px] h-[2px] rounded-full bg-signal/80"
        />
      )}
    </div>
  );
}

/**
 * Renders the realistic ANSI Keyboard Tester stage with focus safety and mobile scroll hint.
 * @param {{ isActive: boolean }} props - Active tab visibility flag.
 * @returns {JSX.Element} Keyboard tester panel.
 */
export function KeyboardTester({ isActive }) {
  const {
    stageRef,
    activeKeys,
    testedKeys,
    lastEvent,
    isFocused,
    hasBlurred,
    lockStates,
    focusStage,
    stopTesting,
    resetKeyboardTest,
    handleStageFocus,
    handleStageBlur,
    handleKeyDown,
    handleKeyUp,
  } = useKeyboardTesterController(isActive);

  const totalKeys = ALL_ANSI_KEY_CODES.length;

  return (
    <div onPointerDown={triggerRippleOnPointerDown} className="relative space-y-5 overflow-hidden">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-text">Keyboard Tester</h2>
          <p className="text-sm text-text-muted">
            Verify switches, stabilizers, anti-ghosting, and left/right modifiers by physical{' '}
            <code className="font-mono text-xs text-signal-text">event.code</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-control border border-border bg-surface-2 px-3 py-2 text-xs">
            <span className="text-text-muted">Tested: </span>
            <span
              key={testedKeys.size}
              className="dt-check-pop font-mono font-bold text-signal-text"
            >
              {testedKeys.size} / {totalKeys}
            </span>
          </div>

          {isFocused ? (
            <Button variant="danger" size="sm" onClick={stopTesting}>
              <Icon icon={Pause} size={14} />
              Stop testing
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={focusStage}>
              <Icon icon={Play} size={14} />
              {hasBlurred ? 'Resume testing' : 'Start testing'}
            </Button>
          )}

          <Button variant="secondary" size="sm" onClick={resetKeyboardTest}>
            <Icon icon={RotateCcw} size={14} />
            Reset
          </Button>
        </div>
      </div>

      {/* Live Event Readout & Focus State Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-control border px-4 py-3 text-xs transition-colors ${
          isFocused
            ? 'border-signal/60 bg-signal/10 text-text'
            : hasBlurred
              ? 'border-warning/50 bg-warning/10 text-text'
              : 'border-primary/40 bg-primary/10 text-text'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 rounded-full ${
              isFocused ? 'bg-success dt-in-stock-dot' : hasBlurred ? 'bg-warning' : 'bg-primary'
            }`}
          />
          <span className="font-medium">
            {isFocused
              ? 'Keyboard capture active — type any key (Ctrl+W / Ctrl+T / Alt+F4 pass through safely).'
              : hasBlurred
                ? 'Tester paused on focus loss — click inside the keyboard below to resume.'
                : 'Click here and start typing on the keyboard chassis below.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span className="text-text-muted">
            Held: <strong className="text-text">{activeKeys.size}</strong>
          </span>
          <span className="rounded bg-surface px-2.5 py-1 text-text">
            {lastEvent ? `Last: ${lastEvent.key} (${lastEvent.code})` : 'Last input: waiting...'}
          </span>
        </div>
      </div>

      {/* Mobile Physical Keyboard Notice */}
      <div className="flex items-start gap-2.5 rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-xs text-text-muted md:hidden">
        <Icon icon={Smartphone} size="dense" className="mt-0.5 shrink-0 text-signal" />
        <p>
          A physical USB or Bluetooth keyboard is required to record keystrokes. Swipe horizontally
          to inspect the full 104-key ANSI matrix.
        </p>
      </div>

      {/* Focusable Realistic Full-Size ANSI Keyboard Chassis */}
      <div className="overflow-x-auto pb-2">
        <div
          ref={stageRef}
          tabIndex={0}
          role="region"
          aria-label="Interactive ANSI keyboard tester — click here and start typing"
          onFocus={handleStageFocus}
          onBlur={handleStageBlur}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onClick={focusStage}
          className={`relative min-w-[880px] cursor-text rounded-2xl border p-4 outline-none transition-all ${
            isFocused
              ? 'border-signal bg-[#0B0E14] shadow-[0_18px_40px_-14px_rgba(34,211,238,0.28),inset_0_1px_0_rgba(255,255,255,0.08)]'
              : 'border-[#272D3D] bg-[#0D1017] shadow-[0_16px_36px_-18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-primary/60'
          }`}
        >
          {/* Ambient Top Underglow Bevel */}
          <div
            aria-hidden="true"
            className="mb-3 h-[3px] w-full rounded-full opacity-75"
            style={{
              background:
                'linear-gradient(90deg, rgba(124,92,255,0.85), rgba(34,211,238,0.85), rgba(255,122,69,0.85))',
            }}
          />

          {/* Three Authentic Physical Clusters: Main (15u) + Nav (3u) + Numpad (4u) */}
          <div className="flex items-stretch gap-4">
            {/* Main Block (6 rows x 60 quarter-unit tracks = 15u) */}
            <div className="flex-[15] space-y-1.5">
              {ANSI_MAIN_ROWS.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className="grid gap-1"
                  style={{ gridTemplateColumns: 'repeat(60, minmax(0, 1fr))' }}
                >
                  {row.map((cell) => {
                    if (cell.spacer) {
                      return (
                        <div
                          key={cell.id}
                          style={{ gridColumn: `span ${cell.cols} / span ${cell.cols}` }}
                        />
                      );
                    }
                    return (
                      <Keycap
                        key={cell.code}
                        code={cell.code}
                        label={cell.label}
                        sub={cell.sub}
                        isPressed={activeKeys.has(cell.code)}
                        wasTested={testedKeys.has(cell.code)}
                        style={{ gridColumn: `span ${cell.cols} / span ${cell.cols}` }}
                        className="h-10"
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Navigation + Arrow Cluster (3 columns x 6 rows) */}
            <div
              className="grid flex-[3] gap-1"
              style={{
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gridTemplateRows: 'repeat(6, 2.5rem)',
              }}
            >
              {ANSI_NAV_CELLS.map((cell) => (
                <Keycap
                  key={cell.code}
                  code={cell.code}
                  label={cell.label}
                  isPressed={activeKeys.has(cell.code)}
                  wasTested={testedKeys.has(cell.code)}
                  style={{
                    gridColumn: `${cell.col} / span 1`,
                    gridRow: `${cell.row} / span 1`,
                  }}
                />
              ))}
            </div>

            {/* Numpad + Mini OLED Lock Module (4 columns x 6 rows) */}
            <div className="flex flex-[4] flex-col gap-1.5">
              {/* Built-in OLED Status & Lock Indicator Bar */}
              <div className="flex h-10 items-center justify-between rounded-md border border-[#2B3345] bg-[#07090D] px-3 font-mono text-[10px]">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex items-center gap-1 ${
                      lockStates.num ? 'text-signal' : 'text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        lockStates.num ? 'bg-signal' : 'bg-slate-600'
                      }`}
                    />
                    NUM
                  </span>
                  <span
                    className={`flex items-center gap-1 ${
                      lockStates.caps ? 'text-accent' : 'text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        lockStates.caps ? 'bg-accent' : 'bg-slate-600'
                      }`}
                    />
                    CAPS
                  </span>
                  <span
                    className={`flex items-center gap-1 ${
                      lockStates.scroll ? 'text-primary' : 'text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        lockStates.scroll ? 'bg-primary' : 'bg-slate-600'
                      }`}
                    />
                    SCR
                  </span>
                </div>
                <span className="truncate font-semibold text-cyan-300">
                  {lastEvent ? lastEvent.code : 'ANSI-104'}
                </span>
              </div>

              {/* 4x5 Numpad Key Grid */}
              <div
                className="grid flex-1 gap-1"
                style={{
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gridTemplateRows: 'repeat(5, 2.5rem)',
                }}
              >
                {ANSI_NUMPAD_CELLS.map((cell) => (
                  <Keycap
                    key={cell.code}
                    code={cell.code}
                    label={cell.label}
                    sub={cell.sub}
                    isPressed={activeKeys.has(cell.code)}
                    wasTested={testedKeys.has(cell.code)}
                    style={{
                      gridColumn: `${cell.col} / span ${cell.colSpan || 1}`,
                      gridRow: `${cell.row} / span ${cell.rowSpan || 1}`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Inactive Click Prompt Pill when un-focused */}
          {!isFocused && (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-control border border-white/10 bg-black/50 py-1.5 text-xs font-medium text-cyan-200">
              <Icon icon={Keyboard} size={14} className="text-signal" />
              <span>
                {hasBlurred
                  ? 'Click anywhere inside this keyboard to resume live key capture'
                  : 'Click here and start typing — L/R modifiers and Numpad track independently'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] border border-[#2E3648] bg-[#1F2430]" />
          Untested
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] border border-accent bg-primary" />
          Held / Actuated
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] border border-signal/70 bg-[#142938]" />
          Tested / Verified
        </span>
      </div>
    </div>
  );
}
