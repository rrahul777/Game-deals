/**
 * @file frontend/src/views/components/play/arcade-canvas.view.jsx
 * @description Self-contained 60fps HTML5 Canvas interactive arcade engine supporting 4 distinct playable game modes with keyboard & mobile touch controls.
 * @layer View
 * @usedBy PlayGamePage.
 */

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveArcadeConfigForGame } from '../../../models/arcade-game.model.js';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const STAGE_W = 720;
const STAGE_H = 420;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function createInitialGameState(modeId) {
  if (modeId === 'turbo-pursuit') {
    return {
      lane: 1,
      targetX: STAGE_W * 0.5,
      x: STAGE_W * 0.5,
      y: STAGE_H - 74,
      hp: 3,
      score: 0,
      speed: 260,
      nitroTimer: 0,
      invulnTimer: 0,
      spawnTimer: 0,
      roadOffset: 0,
      moveCooldown: 0,
      entities: [],
    };
  }

  if (modeId === 'crystal-quest') {
    return {
      x: 110,
      y: 280,
      vx: 0,
      vy: 0,
      jumpsLeft: 2,
      onGround: false,
      hp: 3,
      score: 0,
      invulnTimer: 0,
      stage: 1,
      platforms: [
        { x: 40, y: 360, w: 640, h: 18 },
        { x: 95, y: 278, w: 150, h: 14 },
        { x: 295, y: 218, w: 155, h: 14 },
        { x: 495, y: 272, w: 150, h: 14 },
        { x: 185, y: 142, w: 165, h: 14 },
        { x: 425, y: 132, w: 165, h: 14 },
      ],
      crystals: [
        { x: 170, y: 245, r: 10 },
        { x: 372, y: 185, r: 10 },
        { x: 565, y: 238, r: 10 },
        { x: 265, y: 108, r: 10 },
        { x: 505, y: 98, r: 10 },
      ],
      hazards: [
        { x: 220, y: 344, vx: 135, minX: 80, maxX: 620, r: 13 },
        { x: 440, y: 202, vx: -95, minX: 305, maxX: 438, r: 11 },
      ],
    };
  }

  if (modeId === 'reflex-striker') {
    return {
      aimX: STAGE_W * 0.5,
      keeperX: STAGE_W * 0.5,
      keeperVx: 210,
      timeLeft: 60,
      score: 0,
      combo: 0,
      shootCooldown: 0,
      shots: [],
      targets: [
        { x: 180, y: 120, vx: 125, r: 22, points: 100 },
        { x: 540, y: 155, vx: -155, r: 20, points: 150 },
        { x: 360, y: 82, vx: 185, r: 17, points: 220 },
      ],
    };
  }

  // Default: 'blade-arena'
  return {
    x: STAGE_W * 0.5,
    y: STAGE_H * 0.5,
    facingX: 1,
    facingY: 0,
    hp: 3,
    score: 0,
    wave: 1,
    slashTimer: 0,
    slashCooldown: 0,
    dashTimer: 0,
    dashCooldown: 0,
    invulnTimer: 0,
    spawnTimer: 0.3,
    enemies: [],
    shards: [],
  };
}

/**
 * Renders the playable 60fps HTML5 Canvas stage for any unlocked Free Game.
 * @param {{
 *   game: { gameId: string, title: string, genre?: string, platform?: string, accentColor?: string, bestScore?: number },
 *   onBestScoreChange?: (gameId: string, score: number) => void
 * }} props - Component props.
 * @returns {JSX.Element} Interactive arcade player.
 */
export function ArcadeGameCanvas({ game, onBestScoreChange }) {
  const canvasRef = useRef(null);
  const keysRef = useRef(new Set());
  const stateRef = useRef(null);
  const rafRef = useRef(0);
  const lastFrameRef = useRef(0);
  const onBestScoreRef = useRef(onBestScoreChange);
  onBestScoreRef.current = onBestScoreChange;

  const arcadeConfig = useMemo(() => resolveArcadeConfigForGame(game), [game]);
  const { modeId, modeMeta, accentColor } = arcadeConfig;

  const [playPhase, setPlayPhase] = useState('idle'); // 'idle' | 'playing' | 'paused' | 'gameover'
  const [hud, setHud] = useState({
    score: 0,
    hp: 3,
    metricLabel: 'Wave 1',
    bestScore: Math.max(0, Number(game?.bestScore) || 0),
  });

  const bestScoreRef = useRef(Math.max(0, Number(game?.bestScore) || 0));

  useEffect(() => {
    const nextBest = Math.max(0, Number(game?.bestScore) || 0);
    bestScoreRef.current = nextBest;
    stateRef.current = createInitialGameState(modeId);
    keysRef.current.clear();
    setPlayPhase('idle');
    setHud({
      score: 0,
      hp: modeId === 'reflex-striker' ? 60 : 3,
      metricLabel:
        modeId === 'reflex-striker'
          ? '60s Left'
          : modeId === 'crystal-quest'
            ? 'Stage 1'
            : modeId === 'turbo-pursuit'
              ? '1x Speed'
              : 'Wave 1',
      bestScore: nextBest,
    });
  }, [game?.gameId, game?.bestScore, modeId]);

  const commitBestScore = useCallback(
    (score) => {
      if (score > bestScoreRef.current) {
        bestScoreRef.current = score;
        if (game?.gameId && typeof onBestScoreRef.current === 'function') {
          onBestScoreRef.current(game.gameId, score);
        }
      }
    },
    [game?.gameId]
  );

  const startFreshRun = useCallback(() => {
    stateRef.current = createInitialGameState(modeId);
    keysRef.current.clear();
    setHud({
      score: 0,
      hp: modeId === 'reflex-striker' ? 60 : 3,
      metricLabel:
        modeId === 'reflex-striker'
          ? '60s Left'
          : modeId === 'crystal-quest'
            ? 'Stage 1'
            : modeId === 'turbo-pursuit'
              ? '1x Speed'
              : 'Wave 1',
      bestScore: bestScoreRef.current,
    });
    setPlayPhase('playing');
  }, [modeId]);

  const triggerAction = useCallback((code) => {
    keysRef.current.add(code);
    setTimeout(() => {
      keysRef.current.delete(code);
    }, 110);
  }, []);

  // Keyboard bindings active only while playing so page inputs stay unaffected
  useEffect(() => {
    if (playPhase !== 'playing') return undefined;
    const activeKeys = keysRef.current;

    const handleKeyDown = (event) => {
      const code = event.code;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
      ) {
        event.preventDefault();
      }
      activeKeys.add(code);
    };

    const handleKeyUp = (event) => {
      activeKeys.delete(event.code);
    };

    const handleBlur = () => {
      activeKeys.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      activeKeys.clear();
    };
  }, [playPhase]);

  // Main 60fps Canvas loop + static preview render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let ctx = null;
    try {
      ctx = canvas.getContext?.('2d') || null;
    } catch {
      ctx = null;
    }
    if (!ctx) return undefined;

    if (!stateRef.current) {
      stateRef.current = createInitialGameState(modeId);
    }

    const drawScene = (st) => {
      // Background gradient & grid
      ctx.fillStyle = '#090B12';
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      const glow = ctx.createRadialGradient(STAGE_W * 0.5, STAGE_H * 0.42, 20, STAGE_W * 0.5, STAGE_H * 0.42, 340);
      glow.addColorStop(0, `${accentColor}33`);
      glow.addColorStop(1, 'rgba(9, 11, 18, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < STAGE_W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, STAGE_H);
        ctx.stroke();
      }
      for (let gy = 40; gy < STAGE_H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(STAGE_W, gy);
        ctx.stroke();
      }

      if (modeId === 'blade-arena') {
        // Spirit shards
        for (const sh of st.shards) {
          ctx.fillStyle = '#22D3EE';
          ctx.beginPath();
          ctx.arc(sh.x, sh.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        // Enemies
        for (const en of st.enemies) {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        // Slash arc
        if (st.slashTimer > 0) {
          const angle = Math.atan2(st.facingY, st.facingX);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(st.x, st.y, 44, angle - 0.9, angle + 0.9);
          ctx.stroke();
        }
        // Player
        ctx.fillStyle = st.invulnTimer > 0 ? '#FFFFFF' : accentColor;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        return;
      }

      if (modeId === 'turbo-pursuit') {
        const laneLeft = 180;
        const laneWidth = 120;
        ctx.fillStyle = '#111626';
        ctx.fillRect(laneLeft, 0, laneWidth * 3, STAGE_H);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(laneLeft, -2, laneWidth * 3, STAGE_H + 4);

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.setLineDash([22, 22]);
        ctx.lineDashOffset = -st.roadOffset;
        for (let i = 1; i < 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(laneLeft + i * laneWidth, 0);
          ctx.lineTo(laneLeft + i * laneWidth, STAGE_H);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        for (const ent of st.entities) {
          if (ent.kind === 'nitro') {
            ctx.fillStyle = '#22D3EE';
            ctx.beginPath();
            ctx.arc(ent.x, ent.y, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#090B12';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('+', ent.x, ent.y + 4);
          } else {
            ctx.fillStyle = '#EF4444';
            ctx.fillRect(ent.x - 20, ent.y - 24, 40, 48);
            ctx.strokeStyle = '#FCA5A5';
            ctx.lineWidth = 2;
            ctx.strokeRect(ent.x - 20, ent.y - 24, 40, 48);
          }
        }

        ctx.fillStyle = st.invulnTimer > 0 ? '#FFFFFF' : accentColor;
        ctx.fillRect(st.x - 20, st.y - 26, 40, 52);
        ctx.strokeStyle = st.nitroTimer > 0 ? '#22D3EE' : '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(st.x - 20, st.y - 26, 40, 52);
        return;
      }

      if (modeId === 'crystal-quest') {
        for (const p of st.platforms) {
          ctx.fillStyle = '#1E2538';
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = accentColor;
          ctx.fillRect(p.x, p.y, p.w, 3);
        }
        for (const c of st.crystals) {
          ctx.fillStyle = '#22D3EE';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y - c.r);
          ctx.lineTo(c.x + c.r, c.y);
          ctx.lineTo(c.x, c.y + c.r);
          ctx.lineTo(c.x - c.r, c.y);
          ctx.closePath();
          ctx.fill();
        }
        for (const h of st.hazards) {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = st.invulnTimer > 0 ? '#FFFFFF' : accentColor;
        ctx.fillRect(st.x - 14, st.y - 16, 28, 32);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(st.x - 14, st.y - 16, 28, 32);
        return;
      }

      // 'reflex-striker'
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.strokeRect(110, 38, STAGE_W - 220, 165);

      for (const tgt of st.targets) {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(tgt.x, tgt.y, tgt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090B12';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`+${tgt.points}`, tgt.x, tgt.y + 3);
      }

      // Moving keeper bar
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(st.keeperX - 42, 185, 84, 14);

      // Shots
      for (const s of st.shots) {
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Striker launcher at bottom
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(st.aimX, STAGE_H - 36, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    };

    const stepSimulation = (st, dt) => {
      const keys = keysRef.current;

      if (modeId === 'blade-arena') {
        let mx = 0;
        let my = 0;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
        if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
        if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          st.facingX = mx / len;
          st.facingY = my / len;
        }

        if ((keys.has('ShiftLeft') || keys.has('KeyK')) && st.dashCooldown <= 0) {
          st.dashTimer = 0.16;
          st.dashCooldown = 0.75;
          st.invulnTimer = Math.max(st.invulnTimer, 0.2);
        }
        if ((keys.has('Space') || keys.has('KeyJ')) && st.slashCooldown <= 0) {
          st.slashTimer = 0.18;
          st.slashCooldown = 0.32;
        }

        st.slashTimer = Math.max(0, st.slashTimer - dt);
        st.slashCooldown = Math.max(0, st.slashCooldown - dt);
        st.dashTimer = Math.max(0, st.dashTimer - dt);
        st.dashCooldown = Math.max(0, st.dashCooldown - dt);
        st.invulnTimer = Math.max(0, st.invulnTimer - dt);

        const moveSpeed = st.dashTimer > 0 ? 520 : 225;
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          st.x = clamp(st.x + (mx / len) * moveSpeed * dt, 24, STAGE_W - 24);
          st.y = clamp(st.y + (my / len) * moveSpeed * dt, 24, STAGE_H - 24);
        } else if (st.dashTimer > 0) {
          st.x = clamp(st.x + st.facingX * moveSpeed * dt, 24, STAGE_W - 24);
          st.y = clamp(st.y + st.facingY * moveSpeed * dt, 24, STAGE_H - 24);
        }

        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0 && st.enemies.length < 7 + st.wave) {
          const edge = Math.floor(Math.random() * 4);
          const sx = edge === 0 ? 15 : edge === 1 ? STAGE_W - 15 : Math.random() * STAGE_W;
          const sy = edge === 2 ? 15 : edge === 3 ? STAGE_H - 15 : Math.random() * STAGE_H;
          st.enemies.push({
            x: sx,
            y: sy,
            r: 13 + Math.random() * 5,
            speed: 75 + st.wave * 12 + Math.random() * 35,
          });
          st.spawnTimer = Math.max(0.45, 1.35 - st.wave * 0.1);
        }

        const nextEnemies = [];
        for (const en of st.enemies) {
          const dx = st.x - en.x;
          const dy = st.y - en.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          en.x += (dx / dist) * en.speed * dt;
          en.y += (dy / dist) * en.speed * dt;

          if (st.slashTimer > 0 && dist <= 52 + en.r) {
            st.score += 100;
            st.shards.push({ x: en.x, y: en.y });
            continue;
          }
          if (dist < 16 + en.r && st.invulnTimer <= 0) {
            st.hp -= 1;
            st.invulnTimer = 1.0;
            continue;
          }
          nextEnemies.push(en);
        }
        st.enemies = nextEnemies;

        const nextShards = [];
        for (const sh of st.shards) {
          if (Math.hypot(st.x - sh.x, st.y - sh.y) < 25) {
            st.score += 50;
          } else {
            nextShards.push(sh);
          }
        }
        st.shards = nextShards;
        st.wave = 1 + Math.floor(st.score / 500);
        return { score: st.score, hp: st.hp, metricLabel: `Wave ${st.wave}`, dead: st.hp <= 0 };
      }

      if (modeId === 'turbo-pursuit') {
        st.moveCooldown = Math.max(0, st.moveCooldown - dt);
        st.nitroTimer = Math.max(0, st.nitroTimer - dt);
        st.invulnTimer = Math.max(0, st.invulnTimer - dt);

        if (st.moveCooldown <= 0) {
          if (keys.has('ArrowLeft') || keys.has('KeyA')) {
            st.lane = Math.max(0, st.lane - 1);
            st.moveCooldown = 0.16;
          } else if (keys.has('ArrowRight') || keys.has('KeyD')) {
            st.lane = Math.min(2, st.lane + 1);
            st.moveCooldown = 0.16;
          }
        }
        if (keys.has('Space') && st.nitroTimer <= 0) {
          st.nitroTimer = 1.2;
        }

        const laneCenters = [240, 360, 480];
        st.targetX = laneCenters[st.lane];
        st.x += (st.targetX - st.x) * Math.min(1, dt * 15);

        const activeSpeed = st.speed * (st.nitroTimer > 0 ? 1.45 : 1);
        st.roadOffset = (st.roadOffset + activeSpeed * dt) % 44;
        st.score += Math.round(dt * (st.nitroTimer > 0 ? 90 : 45));
        st.speed = 260 + Math.min(240, Math.floor(st.score / 300) * 28);

        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          const laneIdx = Math.floor(Math.random() * 3);
          const isNitro = Math.random() < 0.28;
          st.entities.push({
            x: laneCenters[laneIdx],
            y: -30,
            kind: isNitro ? 'nitro' : 'hazard',
          });
          st.spawnTimer = Math.max(0.35, 0.9 - st.score / 4000);
        }

        const nextEnts = [];
        for (const ent of st.entities) {
          ent.y += activeSpeed * dt;
          if (Math.abs(ent.x - st.x) < 34 && Math.abs(ent.y - st.y) < 42) {
            if (ent.kind === 'nitro') {
              st.score += 120;
              st.nitroTimer = 1.5;
            } else if (st.invulnTimer <= 0) {
              st.hp -= 1;
              st.invulnTimer = 1.0;
            }
            continue;
          }
          if (ent.y < STAGE_H + 50) nextEnts.push(ent);
        }
        st.entities = nextEnts;
        const speedMult = (activeSpeed / 260).toFixed(1);
        return { score: st.score, hp: st.hp, metricLabel: `${speedMult}x Speed`, dead: st.hp <= 0 };
      }

      if (modeId === 'crystal-quest') {
        st.invulnTimer = Math.max(0, st.invulnTimer - dt);
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) dir += 1;
        st.vx = dir * 240;

        if ((keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW')) && st.jumpsLeft > 0) {
          if (!st.jumpLock) {
            st.vy = -440;
            st.jumpsLeft -= 1;
            st.onGround = false;
            st.jumpLock = true;
          }
        } else {
          st.jumpLock = false;
        }

        st.vy += 1080 * dt;
        st.x = clamp(st.x + st.vx * dt, 24, STAGE_W - 24);
        const prevBottom = st.y + 16;
        st.y += st.vy * dt;

        st.onGround = false;
        for (const p of st.platforms) {
          if (
            st.vy >= 0 &&
            st.x + 12 > p.x &&
            st.x - 12 < p.x + p.w &&
            prevBottom <= p.y + 8 &&
            st.y + 16 >= p.y
          ) {
            st.y = p.y - 16;
            st.vy = 0;
            st.onGround = true;
            st.jumpsLeft = 2;
          }
        }
        if (st.y > STAGE_H - 20) {
          st.y = STAGE_H - 20;
          st.vy = 0;
          st.jumpsLeft = 2;
        }

        const remainingCrystals = [];
        for (const c of st.crystals) {
          if (Math.hypot(st.x - c.x, st.y - c.y) < 24) {
            st.score += 150;
          } else {
            remainingCrystals.push(c);
          }
        }
        if (remainingCrystals.length === 0) {
          st.stage += 1;
          st.score += 250;
          st.crystals = [
            { x: 140 + Math.random() * 80, y: 245, r: 10 },
            { x: 320 + Math.random() * 90, y: 185, r: 10 },
            { x: 520 + Math.random() * 90, y: 238, r: 10 },
            { x: 230 + Math.random() * 80, y: 108, r: 10 },
            { x: 470 + Math.random() * 80, y: 98, r: 10 },
          ];
        } else {
          st.crystals = remainingCrystals;
        }

        for (const h of st.hazards) {
          h.x += h.vx * dt;
          if (h.x < h.minX || h.x > h.maxX) h.vx *= -1;
          if (st.invulnTimer <= 0 && Math.hypot(st.x - h.x, st.y - h.y) < 16 + h.r) {
            st.hp -= 1;
            st.invulnTimer = 1.0;
          }
        }

        return { score: st.score, hp: st.hp, metricLabel: `Stage ${st.stage}`, dead: st.hp <= 0 };
      }

      // 'reflex-striker'
      st.timeLeft = Math.max(0, st.timeLeft - dt);
      st.shootCooldown = Math.max(0, st.shootCooldown - dt);
      if (keys.has('ArrowLeft') || keys.has('KeyA')) {
        st.aimX = clamp(st.aimX - 310 * dt, 120, STAGE_W - 120);
      }
      if (keys.has('ArrowRight') || keys.has('KeyD')) {
        st.aimX = clamp(st.aimX + 310 * dt, 120, STAGE_W - 120);
      }
      if (keys.has('Space') && st.shootCooldown <= 0) {
        st.shots.push({ x: st.aimX, y: STAGE_H - 52, vy: -520 });
        st.shootCooldown = 0.24;
      }

      st.keeperX += st.keeperVx * dt;
      if (st.keeperX < 155 || st.keeperX > STAGE_W - 155) {
        st.keeperVx *= -1;
      }

      for (const tgt of st.targets) {
        tgt.x += tgt.vx * dt;
        if (tgt.x < 135 || tgt.x > STAGE_W - 135) {
          tgt.vx *= -1;
        }
      }

      const nextShots = [];
      for (const shot of st.shots) {
        shot.y += shot.vy * dt;
        if (Math.abs(shot.y - 192) < 12 && Math.abs(shot.x - st.keeperX) < 44) {
          st.combo = 0;
          continue;
        }
        let hitTarget = false;
        for (const tgt of st.targets) {
          if (Math.hypot(shot.x - tgt.x, shot.y - tgt.y) < tgt.r + 9) {
            st.combo += 1;
            st.score += tgt.points + Math.min(150, st.combo * 20);
            tgt.x = 150 + Math.random() * (STAGE_W - 300);
            hitTarget = true;
            break;
          }
        }
        if (!hitTarget && shot.y > 24) nextShots.push(shot);
      }
      st.shots = nextShots;

      return {
        score: st.score,
        hp: Math.ceil(st.timeLeft),
        metricLabel: `${Math.ceil(st.timeLeft)}s Left`,
        dead: st.timeLeft <= 0,
      };
    };

    if (playPhase !== 'playing') {
      drawScene(stateRef.current);
      return undefined;
    }

    lastFrameRef.current = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const outcome = stepSimulation(stateRef.current, dt);
      drawScene(stateRef.current);
      commitBestScore(outcome.score);

      setHud({
        score: outcome.score,
        hp: outcome.hp,
        metricLabel: outcome.metricLabel,
        bestScore: Math.max(bestScoreRef.current, outcome.score),
      });

      if (outcome.dead) {
        setPlayPhase('gameover');
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playPhase, modeId, accentColor, commitBestScore]);

  const holdKeyStart = (code) => () => keysRef.current.add(code);
  const holdKeyEnd = (code) => () => keysRef.current.delete(code);

  return (
    <div className="dt-card overflow-hidden border-primary/40 bg-surface">
      {/* Arcade Header & Live HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2/60 px-4 py-3 sm:px-5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-pill border border-signal/40 bg-signal/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-signal-text">
              <Icon icon={Gamepad2} size={12} />
              {modeMeta.editionLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-text-muted">
              {hud.metricLabel}
            </span>
          </div>
          <h2 className="truncate font-heading text-lg font-bold text-text sm:text-xl">
            {game.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-3 rounded-control border border-border bg-surface px-3 py-1.5 font-mono text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-signal-text">
              <Icon icon={Zap} size={14} />
              {hud.score}
            </span>
            <span className="inline-flex items-center gap-1 text-text-muted">
              <Icon icon={Trophy} size={14} className="text-warning-text" />
              Best: {hud.bestScore}
            </span>
            {modeId !== 'reflex-striker' && (
              <span className="inline-flex items-center gap-1 text-danger-text">
                <Icon icon={Heart} size={14} />
                {hud.hp}
              </span>
            )}
          </div>

          {playPhase === 'playing' ? (
            <Button variant="secondary" size="sm" onClick={() => setPlayPhase('paused')}>
              <Icon icon={Pause} size={14} />
              Pause
            </Button>
          ) : playPhase === 'paused' ? (
            <Button variant="primary" size="sm" onClick={() => setPlayPhase('playing')}>
              <Icon icon={Play} size={14} />
              Resume
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={startFreshRun}>
              <Icon icon={Play} size={14} />
              {playPhase === 'gameover' ? 'Play Again' : 'Start Playing'}
            </Button>
          )}
        </div>
      </div>

      {/* Interactive Canvas Viewport */}
      <div className="relative bg-[#090B12]">
        <canvas
          ref={canvasRef}
          width={STAGE_W}
          height={STAGE_H}
          data-testid="arcade-game-canvas"
          onClick={() => {
            if (playPhase === 'playing' && modeId === 'reflex-striker') {
              triggerAction('Space');
            }
          }}
          className="block aspect-[12/7] w-full select-none"
        />

        {playPhase !== 'playing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#07090F]/80 p-6 text-center backdrop-blur-[2px]">
            <span
              className="flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-surface/90"
              style={{ color: accentColor }}
            >
              {playPhase === 'gameover' ? (
                <Icon icon={Trophy} size="tab" />
              ) : (
                <Icon icon={Sparkles} size="tab" />
              )}
            </span>

            <div className="max-w-md space-y-1.5">
              <h3 className="font-heading text-2xl font-bold text-white">
                {playPhase === 'gameover'
                  ? `Run Complete — Score ${hud.score}`
                  : playPhase === 'paused'
                    ? 'Game Paused'
                    : `Ready to Play ${game.title}`}
              </h3>
              <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                {modeMeta.shortDesc}
              </p>
              <p className="font-mono text-[11px] text-signal-text">{modeMeta.desktopControls}</p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {playPhase === 'paused' ? (
                <>
                  <Button variant="primary" size="md" onClick={() => setPlayPhase('playing')}>
                    <Icon icon={Play} size="dense" />
                    Resume Game
                  </Button>
                  <Button variant="secondary" size="md" onClick={startFreshRun}>
                    <Icon icon={RotateCcw} size="dense" />
                    Restart
                  </Button>
                </>
              ) : (
                <Button variant="primary" size="md" onClick={startFreshRun}>
                  <Icon icon={Play} size="dense" />
                  {playPhase === 'gameover' ? 'Play Again' : 'Start Game'}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controls Bar (Mobile Touch Controls + Keyboard Hint) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2/40 px-4 py-3 sm:px-5">
        <p className="text-xs text-text-muted">
          <strong className="text-text">Controls:</strong> {modeMeta.desktopControls}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={holdKeyStart('ArrowLeft')}
            onPointerUp={holdKeyEnd('ArrowLeft')}
            onPointerLeave={holdKeyEnd('ArrowLeft')}
            onPointerCancel={holdKeyEnd('ArrowLeft')}
            className="inline-flex min-h-[38px] min-w-[44px] items-center justify-center rounded-control border border-border bg-surface px-3 font-mono text-xs font-bold text-text active:bg-primary active:text-white"
          >
            <Icon icon={ArrowLeft} size={14} />
          </button>
          {modeId === 'blade-arena' && (
            <>
              <button
                type="button"
                aria-label="Move up"
                onPointerDown={holdKeyStart('ArrowUp')}
                onPointerUp={holdKeyEnd('ArrowUp')}
                onPointerLeave={holdKeyEnd('ArrowUp')}
                onPointerCancel={holdKeyEnd('ArrowUp')}
                className="inline-flex min-h-[38px] min-w-[44px] items-center justify-center rounded-control border border-border bg-surface px-3 font-mono text-xs font-bold text-text active:bg-primary active:text-white"
              >
                <Icon icon={ArrowUp} size={14} />
              </button>
              <button
                type="button"
                aria-label="Move down"
                onPointerDown={holdKeyStart('ArrowDown')}
                onPointerUp={holdKeyEnd('ArrowDown')}
                onPointerLeave={holdKeyEnd('ArrowDown')}
                onPointerCancel={holdKeyEnd('ArrowDown')}
                className="inline-flex min-h-[38px] min-w-[44px] items-center justify-center rounded-control border border-border bg-surface px-3 font-mono text-xs font-bold text-text active:bg-primary active:text-white"
              >
                <Icon icon={ArrowDown} size={14} />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={holdKeyStart('ArrowRight')}
            onPointerUp={holdKeyEnd('ArrowRight')}
            onPointerLeave={holdKeyEnd('ArrowRight')}
            onPointerCancel={holdKeyEnd('ArrowRight')}
            className="inline-flex min-h-[38px] min-w-[44px] items-center justify-center rounded-control border border-border bg-surface px-3 font-mono text-xs font-bold text-text active:bg-primary active:text-white"
          >
            <Icon icon={ArrowRight} size={14} />
          </button>
          <button
            type="button"
            onClick={() => triggerAction('Space')}
            className="min-h-[38px] rounded-control border border-primary/50 bg-primary/15 px-3.5 font-mono text-xs font-bold text-primary-text active:bg-primary active:text-white"
          >
            {modeMeta.touchLabels.primary}
          </button>
          {modeMeta.touchLabels.secondary && (
            <button
              type="button"
              onClick={() => triggerAction('ShiftLeft')}
              className="min-h-[38px] rounded-control border border-signal/50 bg-signal/15 px-3.5 font-mono text-xs font-bold text-signal-text active:bg-signal active:text-white"
            >
              {modeMeta.touchLabels.secondary}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
