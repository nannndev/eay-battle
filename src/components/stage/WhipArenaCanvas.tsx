import { useEffect, useRef } from 'react';
import type { FighterCharacter } from '../../types/character';
import type { SlotId } from '../../types/battle';
import { playWhipCrack } from '../../lib/audio/cozySfx';
import {
  getWhipPose,
  RobotAnimationController,
  WHIP_SEQUENCE_CONFIG,
  type ArenaBattleEvent,
  type RobotActorState,
} from '../../lib/stage/robotAnimationController';

export interface StageFighterState {
  slotId: SlotId;
  character: FighterCharacter;
  label: string;
  hp: number;
  energy: number;
  tokens: number;
  isAttacking: boolean;
  isWinner: boolean;
  isDefeated: boolean;
}

export interface ArenaBattleEventEnvelope {
  id: number;
  event: ArenaBattleEvent;
}

interface WhipArenaCanvasProps {
  fighters: StageFighterState[];
  autoDuel: boolean;
  soundEnabled: boolean;
  theme: 'dark' | 'light';
  battleEvent: ArenaBattleEventEnvelope | null;
  isBattleStreaming: boolean;
  onHitTarget: (attackerSlot: SlotId, victimSlot: SlotId) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'spark' | 'star';
}

interface Shockwave {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const HIT_WORDS = ['CTAR!', 'PLAK!', 'JEDER!', 'CRACK!', 'ZAP!'];

export function WhipArenaCanvas({
  fighters,
  autoDuel,
  soundEnabled,
  theme,
  battleEvent,
  isBattleStreaming,
  onHitTarget,
}: WhipArenaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<RobotAnimationController | null>(null);

  const fightersRef = useRef(fighters);
  fightersRef.current = fighters;
  const autoDuelRef = useRef(autoDuel);
  autoDuelRef.current = autoDuel;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const streamingRef = useRef(isBattleStreaming);
  streamingRef.current = isBattleStreaming;
  const onHitRef = useRef(onHitTarget);
  onHitRef.current = onHitTarget;

  const prevTokensRef = useRef<Record<string, number>>({});
  const prevAttackingRef = useRef<Record<string, boolean>>({});

  const rosterSignature = fighters
    .map((f) => `${f.slotId}:${f.character.id}:${f.character.primaryColor}:${f.character.headgear}`)
    .join('|');

  // Dispatch explicit battle events from ArenaView / BattleStagePanel into the animation controller
  useEffect(() => {
    if (!battleEvent || !controllerRef.current) return;
    controllerRef.current.dispatch(battleEvent.event);
  }, [battleEvent]);

  // Translate live streaming token bursts & fighter finishes into controller battle events
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;

    for (const f of fighters) {
      const prevTokens = prevTokensRef.current[f.slotId] ?? 0;
      const wasAttacking = prevAttackingRef.current[f.slotId] ?? false;

      if (f.isAttacking && f.tokens - prevTokens >= 22) {
        prevTokensRef.current[f.slotId] = f.tokens;
        ctrl.dispatch({ type: 'token_burst', slotId: f.slotId });
      } else if (f.tokens < prevTokens) {
        prevTokensRef.current[f.slotId] = f.tokens;
      }

      if (wasAttacking && !f.isAttacking && f.tokens > 0 && !f.isDefeated) {
        ctrl.dispatch({ type: 'fighter_finished', slotId: f.slotId });
      }

      prevAttackingRef.current[f.slotId] = f.isAttacking;
    }
  }, [fighters]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || 900;
    let height = canvas.clientHeight || 400;
    const groundY = () => height - 58;

    const particles: Particle[] = [];
    const shockwaves: Shockwave[] = [];
    const popups: FloatingText[] = [];
    const keys = { left: false, right: false };
    let shakeTime = 0;

    const spawnParticles = (
      x: number,
      y: number,
      count: number,
      color: string,
      kind: Particle['kind']
    ) => {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = kind === 'dust' ? 20 + Math.random() * 42 : 75 + Math.random() * 160;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: kind === 'dust' ? -14 - Math.random() * 32 : Math.sin(ang) * spd - 52,
          life: 0,
          maxLife: kind === 'dust' ? 0.36 : 0.42 + Math.random() * 0.2,
          size: kind === 'star' ? 5 + Math.random() * 4 : 3 + Math.random() * 3,
          color,
          kind,
        });
      }
    };

    const initialSlotIds = fightersRef.current.map((f) => f.slotId);
    const controller = new RobotAnimationController(initialSlotIds, width, groundY(), {
      onWhipSound: (_attackerSlot, pitchJitter) => {
        if (soundRef.current) {
          playWhipCrack(pitchJitter);
        }
      },
      onWhipImpact: (attackerSlot, victimSlot, impactX, impactY) => {
        const attackerMeta = fightersRef.current.find((f) => f.slotId === attackerSlot);
        shakeTime = 0.16;

        shockwaves.push({
          x: impactX,
          y: impactY,
          life: 0,
          maxLife: 0.32,
          color: attackerMeta?.character.accentColor ?? '#fde047',
        });
        spawnParticles(impactX, impactY - 4, 12, '#fef08a', 'star');
        spawnParticles(
          impactX,
          impactY + 2,
          10,
          attackerMeta?.character.primaryColor ?? '#fb7185',
          'spark'
        );

        const word = HIT_WORDS[Math.floor(Math.random() * HIT_WORDS.length)];
        popups.push({
          x: impactX + (Math.random() * 20 - 10),
          y: impactY - 40,
          vy: -56,
          text: word,
          color: '#facc15',
          life: 0,
          maxLife: 0.72,
        });

        onHitRef.current(attackerSlot, victimSlot);
      },
      onFootstep: (_slotId, fx, fy) => {
        spawnParticles(
          fx,
          fy,
          2,
          themeRef.current === 'light'
            ? 'rgba(120, 113, 108, 0.35)'
            : 'rgba(203, 213, 225, 0.35)',
          'dust'
        );
      },
      onVictoryBurst: (_winnerSlot, vx, vy, stage) => {
        const confetti = ['#fbbf24', '#fb7185', '#2dd4bf', '#818cf8', '#fef08a'];
        confetti.forEach((col) => {
          spawnParticles(vx, vy, stage === 'leap' ? 5 : 4, col, 'star');
        });
        shockwaves.push({
          x: vx,
          y: vy + 18,
          life: 0,
          maxLife: 0.45,
          color: '#fbbf24',
        });
      },
      onDefeatThud: (_loserSlot, lx, ly) => {
        shakeTime = 0.14;
        spawnParticles(
          lx,
          ly + 6,
          10,
          themeRef.current === 'light'
            ? 'rgba(120, 113, 108, 0.48)'
            : 'rgba(203, 213, 225, 0.45)',
          'dust'
        );
        popups.push({
          x: lx,
          y: ly - 48,
          vy: -34,
          text: 'KO!',
          color: '#fb7185',
          life: 0,
          maxLife: 0.9,
        });
      },
      onBanner: (text, bx, by) => {
        popups.push({
          x: bx,
          y: by,
          vy: -28,
          text,
          color: '#fb923c',
          life: 0,
          maxLife: 0.95,
        });
      },
    });
    controllerRef.current = controller;

    const resize = () => {
      width = Math.max(320, canvas.clientWidth);
      height = Math.max(260, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      controller.resize(width, groundY());
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const lanterns = Array.from({ length: 6 }, (_, i) => ({
      xFrac: 0.1 + i * 0.16,
      y: 42 + (i % 2) * 16,
      phase: i * 1.15,
    }));

    const fireflies = Array.from({ length: 20 }, (_, i) => ({
      xFrac: (i * 0.173) % 1,
      yFrac: 0.16 + ((i * 0.29) % 0.52),
      phase: i * 1.7,
      speed: 0.55 + (i % 4) * 0.22,
    }));

    const goldMotes = Array.from({ length: 28 }, (_, i) => ({
      xFrac: (i * 0.137 + 0.05) % 1,
      yFrac: (i * 0.219 + 0.08) % 1,
      radius: 1.2 + (i % 4) * 0.55,
      riseSpeed: 12 + (i % 5) * 4.5,
      swayAmp: 6 + (i % 4) * 4,
      phase: i * 0.91,
      isSparkle: i % 4 === 0,
      color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fde047' : '#fbbf24',
    }));

    let victorySpotlightAlpha = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keys.right = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        const firstSlot = controller.getActors()[0]?.slotId;
        if (firstSlot) {
          controller.dispatch({ type: 'manual_whip', attackerSlotId: firstSlot });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keys.right = false;
      }
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const actors = controller.getActors();
      const player = actors[0];
      if (!player) return;

      const tapped = actors.find((a) => Math.abs(a.x - clickX) < 44);
      if (tapped && tapped.slotId !== player.slotId) {
        controller.dispatch({
          type: 'manual_whip',
          attackerSlotId: tapped.slotId,
          counterWhip: false,
        });
        return;
      }

      controller.setPlayerGoal(player.slotId, clickX);
      controller.dispatch({
        type: 'manual_whip',
        attackerSlotId: player.slotId,
        counterWhip: false,
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);

    const drawWhip = (
      actor: RobotActorState,
      handX: number,
      handY: number,
      primaryColor: string,
      accentColor: string,
      pose: ReturnType<typeof getWhipPose>
    ) => {
      const dir = actor.facing;

      // 1. WHIPPING ACTION SEQUENCE (windup -> crack -> follow_through)
      if (actor.state === 'whipping') {
        const p = pose.progress;
        const segments = 16;
        const pts: { x: number; y: number }[] = [];

        if (pose.phase === 'windup') {
          const t = pose.phaseProgress;
          for (let i = 0; i <= segments; i += 1) {
            const u = i / segments;
            const ang = -Math.PI * 0.4 - u * Math.PI * (0.95 + t * 0.45);
            const r = 18 + u * (54 + t * 24);
            pts.push({
              x: handX + Math.cos(ang) * r * dir,
              y: handY + Math.sin(ang) * r * 0.72 - 14 * u,
            });
          }
        } else if (pose.phase === 'crack') {
          const t = pose.phaseProgress;
          const easeOut = 1 - Math.pow(1 - Math.min(1, t * 1.25), 3);
          const reach = WHIP_SEQUENCE_CONFIG.range * easeOut;
          for (let i = 0; i <= segments; i += 1) {
            const u = i / segments;
            const waveCenter = t * 1.35;
            const envelope = Math.exp(-Math.pow((u - waveCenter) * 3.8, 2));
            const waveY = Math.sin(u * Math.PI * 2.5 - t * 11) * (36 * envelope + 8 * (1 - t));
            pts.push({
              x: handX + dir * reach * u,
              y: handY + waveY - Math.sin(u * Math.PI) * 12 * (1 - t),
            });
          }
        } else {
          const t = pose.phaseProgress;
          const reach = WHIP_SEQUENCE_CONFIG.range * (1 - t * 0.55);
          for (let i = 0; i <= segments; i += 1) {
            const u = i / segments;
            pts.push({
              x: handX + dir * reach * u,
              y: handY + Math.sin(u * Math.PI) * (16 + t * 26) + u * t * 18,
            });
          }
        }

        if (pose.phase === 'crack') {
          ctx.save();
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 8.5;
          ctx.globalAlpha = 0.32;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i += 1) {
            ctx.lineTo(pts[i].x, pts[i].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < pts.length - 1; i += 1) {
          const u = i / (pts.length - 1);
          ctx.lineWidth = 4.6 * (1 - u * 0.65);
          ctx.strokeStyle =
            pose.phase === 'crack' && u > 0.55
              ? '#fef08a'
              : u > 0.72
                ? accentColor
                : primaryColor;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
          ctx.stroke();
        }

        const tip = pts[pts.length - 1];
        if (pose.phase === 'crack' && p >= 0.34 && p <= 0.58) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          for (let i = 0; i < 10; i += 1) {
            const ang = (i / 10) * Math.PI * 2 + p * 6;
            const r = i % 2 === 0 ? 18 : 6;
            const sx = tip.x + Math.cos(ang) * r;
            const sy = tip.y + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      // 2. DEFEATED — Whip rests limply on the arena floor
      if (pose.whipDropped) {
        ctx.save();
        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(handX, handY);
        ctx.quadraticCurveTo(
          handX + dir * 24,
          actor.y + 4,
          handX + dir * 56,
          actor.y + 2
        );
        ctx.stroke();
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(handX + dir * 56, actor.y + 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // 3. IDLE / VICTORY — Spinning Whip Loop
      if (pose.isSpinningIdle) {
        const isVictory = actor.state === 'victory';
        const spinCenterX = handX + dir * 4;
        const spinCenterY = handY - (isVictory ? 34 : 26);
        const rx = isVictory ? 44 : 38;
        const ry = isVictory ? 17 : 14;
        const theta = actor.spinPhase;

        ctx.save();
        ctx.strokeStyle = accentColor;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(spinCenterX, spinCenterY, rx, ry, dir * -0.14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        const loopPts: { x: number; y: number }[] = [{ x: handX, y: handY }];
        const tailSegs = 12;
        for (let i = 0; i <= tailSegs; i += 1) {
          const u = i / tailSegs;
          const a = theta - (1 - u) * 2.5;
          const rScale = 0.25 + u * 0.75;
          loopPts.push({
            x: spinCenterX + Math.cos(a) * rx * rScale * dir,
            y: spinCenterY + Math.sin(a) * ry * rScale,
          });
        }

        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < loopPts.length - 1; i += 1) {
          const u = i / (loopPts.length - 1);
          ctx.lineWidth = 4.0 * (1 - u * 0.58);
          ctx.strokeStyle = u > 0.72 ? accentColor : primaryColor;
          ctx.beginPath();
          ctx.moveTo(loopPts[i].x, loopPts[i].y);
          ctx.lineTo(loopPts[i + 1].x, loopPts[i + 1].y);
          ctx.stroke();
        }

        const tip = loopPts[loopPts.length - 1];
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // 3. WALKING — Trailing braided whip behind robot
      const trail = actor.whipTrail;
      trail[0].x = handX;
      trail[0].y = handY;
      const segLen = 9.5;
      for (let i = 1; i < trail.length; i += 1) {
        const prev = trail[i - 1];
        const curr = trail[i];
        curr.y += 1.2 + Math.sin(actor.spinPhase + i * 0.6) * 0.7;
        curr.x -= dir * 0.9;
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        curr.x = prev.x + (dx / d) * segLen;
        curr.y = prev.y + (dy / d) * segLen;
      }

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < trail.length - 1; i += 1) {
        const u = i / (trail.length - 1);
        ctx.lineWidth = 4.0 * (1 - u * 0.6);
        ctx.strokeStyle = u > 0.75 ? accentColor : primaryColor;
        ctx.beginPath();
        ctx.moveTo(trail[i].x, trail[i].y);
        ctx.lineTo(trail[i + 1].x, trail[i + 1].y);
        ctx.stroke();
      }
      const last = trail[trail.length - 1];
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(last.x, last.y, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawRoundRobot = (
      actor: RobotActorState,
      meta: StageFighterState,
      elapsed: number,
      gY: number,
      isLight: boolean
    ) => {
      const { primaryColor, accentColor, headgear, name } = meta.character;
      const pose = getWhipPose(actor);
      const isMoving = Math.abs(actor.vx) > 16;
      const stride = isMoving ? Math.sin(actor.walkPhase) : 0;

      const bodyBob = isMoving
        ? Math.abs(Math.sin(actor.walkPhase)) * 5.5
        : actor.state === 'victory' || actor.state === 'defeated'
          ? pose.jumpOffset
          : Math.sin(elapsed * 3.8 + actor.x * 0.02) * 2.4;

      const x = actor.x;
      const y = actor.y - bodyBob;
      const dir = actor.facing;
      const bodyCenterY = y - 34;

      // Ground shadow (scales dynamically with victory leap height!)
      ctx.save();
      const shadowScale = Math.max(0.45, 1 - Math.max(0, bodyBob) * 0.011);
      ctx.fillStyle = isLight ? 'rgba(24, 24, 27, 0.16)' : 'rgba(4, 6, 12, 0.56)';
      ctx.beginPath();
      ctx.ellipse(x, gY + 6, 25 * shadowScale, 6.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Radiant golden spotlight aura beneath the celebrating winner
      if (actor.state === 'victory' || meta.isWinner) {
        const aura = ctx.createRadialGradient(x, gY + 2, 4, x, gY + 2, 48);
        aura.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
        aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.ellipse(x, gY + 2, 48, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Compute floating whip hand position from controller pose
      let handX = x + dir * 24;
      let handY = bodyCenterY + 2;

      if (actor.state === 'whipping') {
        handX = x + dir * (12 + Math.cos(pose.armAngle) * 20);
        handY = bodyCenterY - 4 + Math.sin(pose.armAngle) * 19;
      } else if (actor.state === 'victory') {
        handX = x + dir * 18 + Math.cos(actor.spinPhase) * 8 * dir;
        handY = bodyCenterY - 22 + Math.sin(actor.spinPhase) * 5;
      } else if (actor.state === 'defeated') {
        handX = x + dir * 18;
        handY = bodyCenterY + 18;
      } else if (pose.isSpinningIdle) {
        handX = x + dir * 20 + Math.cos(actor.spinPhase) * 6 * dir;
        handY = bodyCenterY - 14 + Math.sin(actor.spinPhase) * 4;
      } else {
        handX = x + dir * 22 + stride * 6;
        handY = bodyCenterY + 3 + Math.abs(stride) * 3;
      }

      drawWhip(actor, handX, handY, primaryColor, accentColor, pose);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(pose.bodyTilt);
      ctx.scale(pose.squashX, pose.squashY);

      // Stubby robot feet
      const footSwing = stride * 11;
      const leftFootLift = Math.max(0, -stride) * 4.5;
      const rightFootLift = Math.max(0, stride) * 4.5;

      ctx.fillStyle = '#232838';
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12 - footSwing, -12 - leftFootLift, 13, 10, 5);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(1 + footSwing, -12 - rightFootLift, 13, 10, 5);
      ctx.fill();
      ctx.stroke();

      // Springy antenna
      const antSway = -actor.vx * 0.03 + Math.sin(elapsed * 6 + actor.x * 0.04) * 2.5;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.quadraticCurveTo(antSway * 0.5, -66, antSway, -73);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(antSway, -74, 4, 0, Math.PI * 2);
      ctx.fill();

      // Spherical round robot body
      const sphereGrad = ctx.createRadialGradient(-8 * dir, -44, 4, 0, -34, 28);
      if (actor.state === 'hit') {
        sphereGrad.addColorStop(0, '#ffffff');
        sphereGrad.addColorStop(0.6, '#ffe4e6');
        sphereGrad.addColorStop(1, primaryColor);
      } else {
        sphereGrad.addColorStop(0, '#ffffff');
        sphereGrad.addColorStop(0.28, primaryColor);
        sphereGrad.addColorStop(1, '#1a1f2e');
      }

      ctx.fillStyle = sphereGrad;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -34, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Side ear-bolt hub
      ctx.fillStyle = '#232838';
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-dir * 25 - (dir > 0 ? 3 : 2), -40, 6, 12, 3);
      ctx.fill();
      ctx.stroke();

      // Belly seam & chest core light
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -36, 22, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();

      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(dir * 5, -19, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Dark glossy LED visor
      const visorX = dir > 0 ? -7 : -21;
      ctx.fillStyle = '#0f121a';
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(visorX, -45, 28, 16, 8);
      ctx.fill();
      ctx.stroke();

      // Expressive LED eyes driven by controller state
      const isBlinking =
        actor.blinkTimer < 0.12 && actor.state !== 'whipping' && actor.state !== 'hit';
      const eyeL = dir > 0 ? 1 : -13;
      const eyeR = dir > 0 ? 13 : -1;
      const eyeY = -37;

      ctx.strokeStyle = accentColor;
      ctx.fillStyle = accentColor;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';

      if (actor.state === 'hit' || actor.state === 'defeated' || meta.isDefeated) {
        ctx.beginPath();
        ctx.moveTo(eyeL - 2.6, eyeY - 2.6);
        ctx.lineTo(eyeL + 2.6, eyeY + 2.6);
        ctx.moveTo(eyeL + 2.6, eyeY - 2.6);
        ctx.lineTo(eyeL - 2.6, eyeY + 2.6);
        ctx.moveTo(eyeR - 2.6, eyeY - 2.6);
        ctx.lineTo(eyeR + 2.6, eyeY + 2.6);
        ctx.moveTo(eyeR + 2.6, eyeY - 2.6);
        ctx.lineTo(eyeR - 2.6, eyeY + 2.6);
        ctx.stroke();
      } else if (actor.state === 'victory' || meta.isWinner) {
        ctx.beginPath();
        ctx.arc(eyeL, eyeY + 1.5, 3.2, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeR, eyeY + 1.5, 3.2, Math.PI, 0);
        ctx.stroke();
      } else if (actor.state === 'whipping') {
        ctx.beginPath();
        ctx.moveTo(eyeL - 2.5, eyeY - 2.5);
        ctx.lineTo(eyeL + 2.5, eyeY);
        ctx.lineTo(eyeL - 2.5, eyeY + 2.5);
        ctx.moveTo(eyeR + 2.5, eyeY - 2.5);
        ctx.lineTo(eyeR - 2.5, eyeY);
        ctx.lineTo(eyeR + 2.5, eyeY + 2.5);
        ctx.stroke();
      } else if (isBlinking) {
        ctx.beginPath();
        ctx.moveTo(eyeL - 2.8, eyeY);
        ctx.lineTo(eyeL + 2.8, eyeY);
        ctx.moveTo(eyeR - 2.8, eyeY);
        ctx.lineTo(eyeR + 2.8, eyeY);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(eyeL, eyeY, 3.1, 3.8, 0, 0, Math.PI * 2);
        ctx.ellipse(eyeR, eyeY, 3.1, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeL - 1, eyeY - 1.3, 1.1, 0, Math.PI * 2);
        ctx.arc(eyeR - 1, eyeY - 1.3, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Headgear
      if (headgear === 'fox_mask') {
        ctx.fillStyle = '#fff7ed';
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-14, -52);
        ctx.lineTo(-18, -66);
        ctx.lineTo(-4, -56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(14, -52);
        ctx.lineTo(18, -66);
        ctx.lineTo(4, -56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (headgear === 'goggles') {
        ctx.fillStyle = '#232838';
        ctx.beginPath();
        ctx.roundRect(-16, -57, 32, 7.5, 4);
        ctx.fill();
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(-6, -53.5, 4.2, 0, Math.PI * 2);
        ctx.arc(7, -53.5, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (headgear === 'crown') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-11, -56);
        ctx.lineTo(-9, -67);
        ctx.lineTo(-3, -61);
        ctx.lineTo(0, -69);
        ctx.lineTo(3, -61);
        ctx.lineTo(9, -67);
        ctx.lineTo(11, -56);
        ctx.closePath();
        ctx.fill();
      } else if (headgear === 'hood') {
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, -34, 24.5, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }

      if (actor.state === 'victory' || meta.isWinner) {
        const crownY = -82 - Math.sin(elapsed * 5.5) * 3;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-10, crownY);
        ctx.lineTo(-8, crownY - 10);
        ctx.lineTo(-2, crownY - 4);
        ctx.lineTo(0, crownY - 12);
        ctx.lineTo(2, crownY - 4);
        ctx.lineTo(8, crownY - 10);
        ctx.lineTo(10, crownY);
        ctx.closePath();
        ctx.fill();
      }

      // Orbiting dizzy stars circling above the defeated robot
      if (actor.state === 'defeated' && pose.defeatPhase !== 'stagger') {
        for (let s = 0; s < 3; s += 1) {
          const ang = pose.dizzyAngle + (s / 3) * Math.PI * 2;
          const sx = Math.cos(ang) * 20;
          const sy = -68 + Math.sin(ang) * 6.5;
          ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#fb923c';
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // Floating rounded robot hand + whip handle
      ctx.save();
      ctx.fillStyle = '#232838';
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(handX, handY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(handX - dir * 3, handY + 4);
      ctx.lineTo(handX + dir * 7, handY - 6);
      ctx.stroke();
      ctx.restore();

      // Nameplate cleanly below feet
      ctx.save();
      ctx.font = '700 11px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isLight ? '#181a20' : primaryColor;
      ctx.fillText(`${meta.slotId} · ${name}`, x, gY + 23);
      ctx.restore();
    };

    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const elapsed = now / 1000;
      const gY = groundY();
      const liveMeta = fightersRef.current;
      const isStreamingNow = streamingRef.current || liveMeta.some((f) => f.isAttacking);
      const isLight = themeRef.current === 'light';

      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

      const playerMoveDir: -1 | 0 | 1 =
        keys.right && !keys.left ? 1 : keys.left && !keys.right ? -1 : 0;

      // Delegate all animation state machine & physics progression to RobotAnimationController
      controller.step(dt, {
        arenaWidth: width,
        groundY: gY,
        autoDuel: autoDuelRef.current,
        isBattleStreaming: isStreamingNow,
        playerMoveDir,
      });

      // === RENDER SCENE ===
      ctx.save();
      if (shakeTime > 0) {
        const mag = (shakeTime / 0.16) * 5;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      if (isLight) {
        sky.addColorStop(0, '#f4efe6');
        sky.addColorStop(0.65, '#ece5d8');
        sky.addColorStop(1, '#dfd6c5');
      } else {
        sky.addColorStop(0, '#0e1117');
        sky.addColorStop(0.65, '#151923');
        sky.addColorStop(1, '#1b202d');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = isLight ? '#fde68a' : '#fef3c7';
      ctx.beginPath();
      ctx.arc(width * 0.5, 48, 16, 0, Math.PI * 2);
      ctx.fill();
      if (!isLight) {
        ctx.fillStyle = '#11151d';
        ctx.beginPath();
        ctx.arc(width * 0.5 + 6, 44, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isLight ? '#e2d9c8' : '#11141d';
      ctx.beginPath();
      ctx.moveTo(0, gY - 22);
      for (let x = 0; x <= width; x += 68) {
        ctx.lineTo(x + 34, gY - 38 - ((x * 13) % 20));
        ctx.lineTo(x + 68, gY - 22);
      }
      ctx.lineTo(width, gY);
      ctx.lineTo(0, gY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isLight ? 'rgba(180, 120, 70, 0.35)' : 'rgba(255, 195, 130, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.quadraticCurveTo(width * 0.5, 64, width, 30);
      ctx.stroke();

      lanterns.forEach((l) => {
        const lx = l.xFrac * width;
        const sway = Math.sin(elapsed * 1.5 + l.phase) * 2.8;
        const glow = ctx.createRadialGradient(lx + sway, l.y, 2, lx + sway, l.y, 32);
        glow.addColorStop(0, isLight ? 'rgba(249, 115, 22, 0.22)' : 'rgba(249, 115, 22, 0.36)');
        glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx + sway, l.y, 32, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.roundRect(lx + sway - 6.5, l.y - 8.5, 13, 17, 6);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.roundRect(lx + sway - 2.8, l.y - 4.5, 5.6, 9, 2.8);
        ctx.fill();
      });

      fireflies.forEach((f) => {
        const fx = ((f.xFrac * width + Math.sin(elapsed * f.speed + f.phase) * 26) + width) % width;
        const fy = f.yFrac * height + Math.cos(elapsed * f.speed * 1.3 + f.phase) * 10;
        const alpha = 0.25 + (Math.sin(elapsed * 3.2 + f.phase) * 0.5 + 0.5) * 0.45;
        ctx.fillStyle = isLight
          ? `rgba(234, 88, 12, ${(alpha * 0.65).toFixed(2)})`
          : `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2, 0, Math.PI * 2);
        ctx.fill();
      });

      const floorGrad = ctx.createLinearGradient(0, gY - 12, 0, height);
      if (isLight) {
        floorGrad.addColorStop(0, '#dcd3c2');
        floorGrad.addColorStop(1, '#cfc4b0');
      } else {
        floorGrad.addColorStop(0, '#222736');
        floorGrad.addColorStop(1, '#12151e');
      }
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, gY - 12, width, height - (gY - 12));

      ctx.strokeStyle = isLight ? 'rgba(234, 88, 12, 0.35)' : 'rgba(249, 115, 22, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, gY - 12);
      ctx.lineTo(width, gY - 12);
      ctx.stroke();

      ctx.strokeStyle = isLight ? 'rgba(24, 26, 32, 0.14)' : 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(width * 0.5, gY + 6, Math.min(width * 0.42, 330), 17, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = shockwaves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          shockwaves.splice(i, 1);
          continue;
        }
        const t = sw.life / sw.maxLife;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = (1 - t) * 0.75;
        ctx.lineWidth = 3.5 * (1 - t);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, 12 + t * 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const actors = controller.getActors();
      const winnerActor =
        actors.find((a) => a.state === 'victory') ??
        actors.find((a) => liveMeta.find((f) => f.slotId === a.slotId)?.isWinner) ??
        null;

      // Smooth spotlight fade-in/out tied to victory state
      const targetSpotlight = winnerActor ? 1 : 0;
      victorySpotlightAlpha += (targetSpotlight - victorySpotlightAlpha) * Math.min(1, dt * 4.2);
      if (victorySpotlightAlpha < 0.005) victorySpotlightAlpha = 0;

      // Subtle arena dim + Winner's illuminated podium pedestal & overhead spotlight beam
      if (winnerActor && victorySpotlightAlpha > 0) {
        const a = victorySpotlightAlpha;
        const wx = winnerActor.x;

        // 1. Subtle atmospheric dimming around the arena so the spotlight pops
        ctx.save();
        ctx.fillStyle = isLight
          ? `rgba(24, 21, 16, ${(0.14 * a).toFixed(3)})`
          : `rgba(5, 7, 13, ${(0.38 * a).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);

        // 2. Overhead volumetric golden spotlight cone illuminating the winner's podium
        const beamGrad = ctx.createLinearGradient(wx, 0, wx, gY + 24);
        beamGrad.addColorStop(0, `rgba(254, 243, 199, ${(0.36 * a).toFixed(3)})`);
        beamGrad.addColorStop(0.55, `rgba(251, 191, 36, ${(0.18 * a).toFixed(3)})`);
        beamGrad.addColorStop(1, `rgba(251, 191, 36, ${(0.04 * a).toFixed(3)})`);

        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(wx - 22, 0);
        ctx.lineTo(wx + 22, 0);
        ctx.lineTo(wx + 94, gY + 18);
        ctx.lineTo(wx - 94, gY + 18);
        ctx.closePath();
        ctx.fill();

        // Inner focused spotlight core beam
        const coreGrad = ctx.createLinearGradient(wx, 0, wx, gY + 14);
        coreGrad.addColorStop(0, `rgba(255, 251, 235, ${(0.28 * a).toFixed(3)})`);
        coreGrad.addColorStop(1, `rgba(254, 240, 138, ${(0.02 * a).toFixed(3)})`);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.moveTo(wx - 10, 0);
        ctx.lineTo(wx + 10, 0);
        ctx.lineTo(wx + 52, gY + 12);
        ctx.lineTo(wx - 52, gY + 12);
        ctx.closePath();
        ctx.fill();

        // 3. Illuminated Champion Podium beneath the winning robot
        const podiumRise = a * 7;
        const podiumY = gY + 4;
        const floorPool = ctx.createRadialGradient(wx, podiumY + 4, 8, wx, podiumY + 4, 92);
        floorPool.addColorStop(0, `rgba(254, 240, 138, ${(0.42 * a).toFixed(3)})`);
        floorPool.addColorStop(0.55, `rgba(251, 191, 36, ${(0.18 * a).toFixed(3)})`);
        floorPool.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = floorPool;
        ctx.beginPath();
        ctx.ellipse(wx, podiumY + 4, 92, 24, 0, 0, Math.PI * 2);
        ctx.fill();

        // Podium riser base
        ctx.fillStyle = isLight ? '#2a241c' : '#1b2030';
        ctx.strokeStyle = `rgba(251, 191, 36, ${(0.85 * a).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(wx - 44, podiumY - podiumRise, 88, 14, 6);
        ctx.fill();
        ctx.stroke();

        // Glowing gold top surface of winner's podium
        ctx.fillStyle = `rgba(251, 191, 36, ${(0.28 * a).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(wx, podiumY - podiumRise + 2, 42, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.9 * a).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      actors.forEach((actor) => {
        const meta = liveMeta.find((f) => f.slotId === actor.slotId);
        if (meta) drawRoundRobot(actor, meta, elapsed, gY, isLight);
      });

      // Subtle foreground gold particle overlay during victory state
      if (victorySpotlightAlpha > 0) {
        const a = victorySpotlightAlpha;
        ctx.save();
        goldMotes.forEach((m) => {
          const driftY = (m.yFrac * height - elapsed * m.riseSpeed) % height;
          const my = driftY < 0 ? driftY + height : driftY;
          // Concentrate half the motes gracefully around the winner's spotlight cone
          const baseX =
            winnerActor && m.isSparkle
              ? winnerActor.x + (m.xFrac - 0.5) * 210
              : m.xFrac * width;
          const mx = baseX + Math.sin(elapsed * 1.4 + m.phase) * m.swayAmp;
          const shimmer = 0.22 + (Math.sin(elapsed * 3.8 + m.phase) * 0.5 + 0.5) * 0.45;

          ctx.globalAlpha = shimmer * a;
          ctx.fillStyle = m.color;
          if (m.isSparkle) {
            const r = m.radius * 1.85;
            ctx.beginPath();
            ctx.moveTo(mx, my - r);
            ctx.lineTo(mx + r * 0.32, my - r * 0.32);
            ctx.lineTo(mx + r, my);
            ctx.lineTo(mx + r * 0.32, my + r * 0.32);
            ctx.lineTo(mx, my + r);
            ctx.lineTo(mx - r * 0.32, my + r * 0.32);
            ctx.lineTo(mx - r, my);
            ctx.lineTo(mx - r * 0.32, my - r * 0.32);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.restore();
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind !== 'dust') p.vy += 280 * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = popups.length - 1; i >= 0; i -= 1) {
        const pop = popups[i];
        pop.life += dt;
        if (pop.life >= pop.maxLife) {
          popups.splice(i, 1);
          continue;
        }
        pop.y += pop.vy * dt;
        pop.vy *= Math.pow(0.14, dt);
        const alpha = 1 - pop.life / pop.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = isLight ? '#181a20' : '#0b0d12';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controllerRef.current = null;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
    };
  }, [rosterSignature]);

  return (
    <div className="relative w-full h-[380px] sm:h-[430px] overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-pointer"
        aria-label="Interactive animated round robot whip battle arena"
      />

      {/* Top HP Bars HUD */}
      <div className="pointer-events-none absolute top-3 inset-x-4 flex flex-wrap items-center justify-between gap-2">
        {fighters.map((f) => (
          <div
            key={f.slotId}
            className="min-w-[152px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] backdrop-blur-sm"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-display font-bold truncate" style={{ color: f.character.primaryColor }}>
                {f.slotId} · {f.character.name}
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">{f.hp} HP</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${f.hp}%`,
                  backgroundColor: f.character.primaryColor,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Controls Hint */}
      <div className="pointer-events-none absolute bottom-3 right-3.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)] backdrop-blur-sm">
        A / D atau ← / → Jalan · Space / Klik Pecut!
      </div>
    </div>
  );
}
