/**
 * @file src/views/components/promo/fullscreen-confetti-effect.view.jsx
 * @description Single-canvas requestAnimationFrame multi-color confetti explosion running at 60+ FPS with zero DOM layer thrash.
 * @layer View
 * @usedBy MainLayout.
 */

import { useEffect, useRef } from 'react';
import { CONFETTI_BURST_MS, useCartController } from '../../../controllers/cart.controller.js';

const CONFETTI_COLORS = [
  '#EC4899',
  '#EF4444',
  '#22D3EE',
  '#7C5CFF',
  '#22C55E',
  '#FACC15',
  '#FF7A45',
  '#38BDF8',
];

/**
 * Renders a single lightweight full-screen <canvas> confetti burst when claiming a free digital game.
 * @returns {JSX.Element|null} Canvas confetti overlay when active.
 */
export function FullScreenConfettiEffect() {
  const isActive = useCartController((s) => s.isConfettiBurstActive);
  const burstKey = useCartController((s) => s.confettiBurstKey);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!isActive) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext?.('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = width * 0.5;
    const originY = height * 0.52;
    const count = 85;
    const particles = Array.from({ length: count }, (_, i) => {
      const spread = (Math.random() - 0.5) * Math.PI * 1.45;
      const speed = 7 + Math.random() * 14;
      return {
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.sin(spread) * speed * (0.8 + Math.random() * 0.6),
        vy: -Math.cos(spread) * speed - 3 - Math.random() * 5,
        gravity: 0.34 + Math.random() * 0.14,
        drag: 0.985,
        w: 7 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        circle: i % 6 === 0,
      };
    });

    const startTime = performance.now();
    let rafId = 0;

    const frame = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / CONFETTI_BURST_MS);
      const globalAlpha = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;

      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = globalAlpha;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.circle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        }
        ctx.restore();
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [isActive, burstKey]);

  if (!isActive) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="fullscreen-confetti-effect"
      className="pointer-events-none fixed inset-0 z-[85] h-full w-full"
    />
  );
}
