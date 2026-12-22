/**
 * @file src/views/components/hardware-tester/controller-tester.view.jsx
 * @description Gamepad API diagnostic panel with breathing idle state, stick fading trail, smooth trigger bars, and click ripples.
 * @layer View
 * @usedBy HardwareTesterPage.
 */

import { Gamepad2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  triggerRippleOnPointerDown,
  useControllerTesterController,
} from '../../../controllers/hardware-tester.controller.js';
import { Icon } from '../common/icon.view.jsx';

const TRAIL_LENGTH = 4;

/**
 * Renders live Gamepad API button and analog stick telemetry.
 * @param {{ isActive: boolean }} props - Active tab flag.
 * @returns {JSX.Element} Controller tester view.
 */
export function ControllerTester({ isActive }) {
  const { gamepad } = useControllerTesterController(isActive);
  const trailRef = useRef({ left: [], right: [] });

  const leftX = gamepad?.axes?.[0] ?? 0;
  const leftY = gamepad?.axes?.[1] ?? 0;
  const rightX = gamepad?.axes?.[2] ?? 0;
  const rightY = gamepad?.axes?.[3] ?? 0;

  useEffect(() => {
    if (!gamepad) {
      trailRef.current = { left: [], right: [] };
      return;
    }
    const nextLeft = [...trailRef.current.left, { x: leftX, y: leftY }].slice(-TRAIL_LENGTH);
    const nextRight = [...trailRef.current.right, { x: rightX, y: rightY }].slice(-TRAIL_LENGTH);
    trailRef.current = { left: nextLeft, right: nextRight };
  }, [gamepad, leftX, leftY, rightX, rightY]);

  const sticks = [
    { title: 'Left Stick', x: leftX, y: leftY, trail: trailRef.current.left },
    { title: 'Right Stick', x: rightX, y: rightY, trail: trailRef.current.right },
  ];

  return (
    <div onPointerDown={triggerRippleOnPointerDown} className="relative space-y-6 overflow-hidden">
      <div>
        <h2 className="font-heading text-xl font-bold text-text">Controller Tester</h2>
        <p className="text-sm text-text-muted">
          Connect a USB or Bluetooth gamepad and press any button or move thumbsticks to wake the
          browser Gamepad API.
        </p>
      </div>

      {!gamepad ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-border bg-surface-2/40 p-10 text-center">
          <Icon icon={Gamepad2} size={40} className="dt-ambient-float text-primary" />
          <p className="font-heading text-base font-semibold text-text">No controller detected</p>
          <p className="max-w-md text-xs text-text-muted">
            Plug in your controller or pair it via Bluetooth, then press A / Cross / Start so your
            browser exposes the device.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success-text">
            Connected: <span className="font-mono font-semibold">{gamepad.id}</span>
          </div>

          {/* Analog Stick Visualizers with Fading Trail */}
          <div className="grid gap-6 sm:grid-cols-2">
            {sticks.map((stick) => (
              <div
                key={stick.title}
                className="flex items-center gap-5 rounded-card border border-border bg-surface-2/50 p-4"
              >
                <div className="relative h-24 w-24 shrink-0 rounded-full border border-border bg-surface">
                  <div className="absolute left-1/2 top-0 h-full w-px bg-border/70" />
                  <div className="absolute left-0 top-1/2 h-px w-full bg-border/70" />
                  {stick.trail.map((pt, idx) => {
                    const alpha = ((idx + 1) / (TRAIL_LENGTH + 1)) * 0.45;
                    return (
                      <div
                        key={idx}
                        aria-hidden="true"
                        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal"
                        style={{
                          left: `${50 + pt.x * 42}%`,
                          top: `${50 + pt.y * 42}%`,
                          opacity: alpha,
                        }}
                      />
                    );
                  })}
                  <div
                    className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal shadow-violet-glow"
                    style={{
                      left: `${50 + stick.x * 42}%`,
                      top: `${50 + stick.y * 42}%`,
                    }}
                  />
                </div>
                <div className="space-y-1 font-mono text-xs">
                  <p className="font-heading text-sm font-semibold text-text">{stick.title}</p>
                  <p className="text-text-muted">X: {stick.x.toFixed(3)}</p>
                  <p className="text-text-muted">Y: {stick.y.toFixed(3)}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Button Grid with Smooth Trigger Fill Bars */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Buttons ({gamepad.buttons.length})
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {gamepad.buttons.map((btn, idx) => (
                <div
                  key={idx}
                  className={`relative overflow-hidden rounded-control border p-2.5 text-center font-mono text-xs transition-colors ${
                    btn.pressed
                      ? 'border-signal bg-primary text-white'
                      : 'border-border bg-surface-2/50 text-text-muted'
                  }`}
                >
                  <div>B{idx}</div>
                  <div className="text-[10px] opacity-75">{Math.round(btn.value * 100)}%</div>
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-1 origin-left bg-signal transition-transform duration-75 linear"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, btn.value))})` }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
