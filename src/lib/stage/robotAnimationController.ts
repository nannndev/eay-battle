import type { SlotId } from '../../types/battle';

export type RobotAnimState =
  | 'idle'
  | 'walking'
  | 'whipping'
  | 'hit'
  | 'victory'
  | 'defeated';

export type WhipSequencePhase = 'none' | 'windup' | 'crack' | 'follow_through';
export type VictorySequencePhase = 'none' | 'leap' | 'twirl' | 'bow';
export type DefeatedSequencePhase = 'none' | 'stagger' | 'slump' | 'dizzy';

export type ArenaBattleEvent =
  | { type: 'battle_start' }
  | { type: 'token_burst'; slotId: SlotId; targetSlotId?: SlotId; intensity?: number }
  | { type: 'manual_whip'; attackerSlotId: SlotId; targetSlotId?: SlotId; counterWhip?: boolean }
  | { type: 'fighter_finished'; slotId: SlotId }
  | { type: 'victory'; winnerSlotId: SlotId | 'tie' | 'both_bad' }
  | { type: 'reset' };

export type AttackKind = 'whip' | 'leap' | 'ulti';

export interface RobotActorState {
  slotId: SlotId;
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  state: RobotAnimState;
  attackKind: AttackKind;
  walkPhase: number;
  spinPhase: number;
  whipTime: number;
  whipSoundFired: boolean;
  whipImpactFired: boolean;
  whipTargetSlot: SlotId | null;
  pendingStrike: boolean;
  pendingTargetSlot: SlotId | null;
  counterTimer: number;
  counterTargetSlot: SlotId | null;
  hitTime: number;
  victoryTime: number;
  victoryBurstCount: number;
  defeatTime: number;
  defeatThudFired: boolean;
  cooldown: number;
  aiGoalX: number;
  blinkTimer: number;
  whipTrail: { x: number; y: number }[];
}

export interface WhipPose {
  phase: WhipSequencePhase;
  victoryPhase: VictorySequencePhase;
  defeatPhase: DefeatedSequencePhase;
  progress: number;
  phaseProgress: number;
  armAngle: number;
  bodyTilt: number;
  jumpOffset: number;
  dizzyAngle: number;
  squashX: number;
  squashY: number;
  isSpinningIdle: boolean;
  whipDropped: boolean;
}

export interface AnimationControllerCallbacks {
  onWhipSound?: (attackerSlot: SlotId, pitchJitter: number) => void;
  onWhipImpact?: (attackerSlot: SlotId, victimSlot: SlotId, impactX: number, impactY: number) => void;
  onVictoryBurst?: (winnerSlot: SlotId, x: number, y: number, stage: 'leap' | 'twirl') => void;
  onDefeatThud?: (loserSlot: SlotId, x: number, y: number) => void;
  onFootstep?: (slotId: SlotId, x: number, y: number) => void;
  onBanner?: (text: string, x: number, y: number) => void;
}

export interface StepOptions {
  arenaWidth: number;
  groundY: number;
  autoDuel: boolean;
  isBattleStreaming: boolean;
  playerMoveDir?: -1 | 0 | 1;
}

export const WHIP_SEQUENCE_CONFIG = {
  duration: 0.54,
  soundAt: 0.14,
  impactAt: 0.24,
  windupEndFrac: 0.28,
  crackEndFrac: 0.64,
  range: 195,
  idealStrikeDist: 138,
  hitstunDuration: 0.34,
  minSeparation: 62,
  edgePadding: 60,
} as const;

export const VICTORY_SEQUENCE_CONFIG = {
  leapDuration: 0.55,
  twirlEnd: 1.55,
  leapBurstAt: 0.24,
  twirlBurstAt: 0.95,
  maxJumpHeight: 42,
} as const;

export const DEFEATED_SEQUENCE_CONFIG = {
  staggerEnd: 0.4,
  slumpEnd: 0.9,
  thudAt: 0.62,
} as const;

function attackLift(actor: RobotActorState, progress: number): number {
  const arc = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI);
  if (actor.attackKind === 'ulti') return arc * 58;
  if (actor.attackKind === 'leap') return arc * 34;
  return 0;
}

function rollAttack(): AttackKind {
  const roll = Math.random();
  if (roll < 0.16) return 'ulti';
  if (roll < 0.52) return 'leap';
  return 'whip';
}

export function getWhipPose(actor: RobotActorState): WhipPose {
  const isMoving = Math.abs(actor.vx) > 16;

  if (actor.state === 'whipping') {
    const progress = Math.min(1, Math.max(0, actor.whipTime / WHIP_SEQUENCE_CONFIG.duration));
    if (progress < WHIP_SEQUENCE_CONFIG.windupEndFrac) {
      const phaseProgress = progress / WHIP_SEQUENCE_CONFIG.windupEndFrac;
      return {
        phase: 'windup',
        victoryPhase: 'none',
        defeatPhase: 'none',
        progress,
        phaseProgress,
        armAngle: -2.25 * phaseProgress,
        bodyTilt: -actor.facing * 0.12 * phaseProgress,
        jumpOffset: attackLift(actor, progress),
        dizzyAngle: 0,
        squashX: 1 - 0.05 * phaseProgress,
        squashY: 1 + 0.06 * phaseProgress,
        isSpinningIdle: false,
        whipDropped: false,
      };
    }

    if (progress < WHIP_SEQUENCE_CONFIG.crackEndFrac) {
      const phaseProgress =
        (progress - WHIP_SEQUENCE_CONFIG.windupEndFrac) /
        (WHIP_SEQUENCE_CONFIG.crackEndFrac - WHIP_SEQUENCE_CONFIG.windupEndFrac);
      const snapEase = Math.min(1, phaseProgress * 1.45);
      return {
        phase: 'crack',
        victoryPhase: 'none',
        defeatPhase: 'none',
        progress,
        phaseProgress,
        armAngle: -2.25 + snapEase * 2.75,
        bodyTilt: actor.facing * 0.16 * snapEase,
        jumpOffset: attackLift(actor, progress),
        dizzyAngle: 0,
        squashX: 1 + 0.08 * Math.sin(phaseProgress * Math.PI),
        squashY: 1 - 0.06 * Math.sin(phaseProgress * Math.PI),
        isSpinningIdle: false,
        whipDropped: false,
      };
    }

    const phaseProgress =
      (progress - WHIP_SEQUENCE_CONFIG.crackEndFrac) /
      (1 - WHIP_SEQUENCE_CONFIG.crackEndFrac);
    return {
      phase: 'follow_through',
      victoryPhase: 'none',
      defeatPhase: 'none',
      progress,
      phaseProgress,
      armAngle: 0.5 * (1 - phaseProgress),
      bodyTilt: actor.facing * 0.16 * (1 - phaseProgress),
      jumpOffset: attackLift(actor, progress),
      dizzyAngle: 0,
      squashX: 1,
      squashY: 1,
      isSpinningIdle: false,
      whipDropped: false,
    };
  }

  if (actor.state === 'hit') {
    return {
      phase: 'none',
      victoryPhase: 'none',
      defeatPhase: 'none',
      progress: 0,
      phaseProgress: 0,
      armAngle: 0,
      bodyTilt: -actor.facing * 0.26,
      jumpOffset: 0,
      dizzyAngle: 0,
      squashX: 0.92,
      squashY: 1.09,
      isSpinningIdle: false,
      whipDropped: false,
    };
  }

  // Celebratory multi-phase Victory sequence: leap -> twirl -> bow
  if (actor.state === 'victory') {
    const t = actor.victoryTime;
    if (t < VICTORY_SEQUENCE_CONFIG.leapDuration) {
      const p = t / VICTORY_SEQUENCE_CONFIG.leapDuration;
      const arc = Math.sin(p * Math.PI);
      const stretch = Math.sin(p * Math.PI * 2) * 0.08;
      return {
        phase: 'none',
        victoryPhase: 'leap',
        defeatPhase: 'none',
        progress: p,
        phaseProgress: p,
        armAngle: -1.45 - arc * 0.45,
        bodyTilt: actor.facing * Math.sin(p * Math.PI * 2) * 0.14,
        jumpOffset: arc * VICTORY_SEQUENCE_CONFIG.maxJumpHeight,
        dizzyAngle: 0,
        squashX: 1 - stretch,
        squashY: 1 + stretch,
        isSpinningIdle: true,
        whipDropped: false,
      };
    }

    if (t < VICTORY_SEQUENCE_CONFIG.twirlEnd) {
      const p =
        (t - VICTORY_SEQUENCE_CONFIG.leapDuration) /
        (VICTORY_SEQUENCE_CONFIG.twirlEnd - VICTORY_SEQUENCE_CONFIG.leapDuration);
      const hop = Math.abs(Math.sin(p * Math.PI * 3));
      return {
        phase: 'none',
        victoryPhase: 'twirl',
        defeatPhase: 'none',
        progress: p,
        phaseProgress: p,
        armAngle: -1.25 + Math.sin(p * Math.PI * 6) * 0.28,
        bodyTilt: Math.sin(p * Math.PI * 6) * 0.16,
        jumpOffset: hop * 18,
        dizzyAngle: 0,
        squashX: 1 + (1 - hop) * 0.05,
        squashY: 1 - (1 - hop) * 0.05,
        isSpinningIdle: true,
        whipDropped: false,
      };
    }

    const bowT = t - VICTORY_SEQUENCE_CONFIG.twirlEnd;
    const bounce = Math.abs(Math.sin(bowT * 4.5));
    return {
      phase: 'none',
      victoryPhase: 'bow',
      defeatPhase: 'none',
      progress: 1,
      phaseProgress: (bowT % 1.4) / 1.4,
      armAngle: -1.05,
      bodyTilt: Math.sin(bowT * 3.2) * 0.08,
      jumpOffset: bounce * 10,
      dizzyAngle: 0,
      squashX: 1 + (1 - bounce) * 0.03,
      squashY: 1 - (1 - bounce) * 0.03,
      isSpinningIdle: true,
      whipDropped: false,
    };
  }

  // Expressive multi-phase Defeated reaction: stagger -> slump -> dizzy
  if (actor.state === 'defeated') {
    const t = actor.defeatTime;
    if (t < DEFEATED_SEQUENCE_CONFIG.staggerEnd) {
      const p = t / DEFEATED_SEQUENCE_CONFIG.staggerEnd;
      const shake = Math.sin(p * Math.PI * 5) * 0.12 * (1 - p);
      return {
        phase: 'none',
        victoryPhase: 'none',
        defeatPhase: 'stagger',
        progress: p,
        phaseProgress: p,
        armAngle: 0.45 * p,
        bodyTilt: -actor.facing * (0.18 + p * 0.2) + shake,
        jumpOffset: Math.sin(p * Math.PI) * 8,
        dizzyAngle: t * 5,
        squashX: 0.93,
        squashY: 1.07,
        isSpinningIdle: false,
        whipDropped: false,
      };
    }

    if (t < DEFEATED_SEQUENCE_CONFIG.slumpEnd) {
      const p =
        (t - DEFEATED_SEQUENCE_CONFIG.staggerEnd) /
        (DEFEATED_SEQUENCE_CONFIG.slumpEnd - DEFEATED_SEQUENCE_CONFIG.staggerEnd);
      const ease = 1 - Math.pow(1 - p, 2);
      return {
        phase: 'none',
        victoryPhase: 'none',
        defeatPhase: 'slump',
        progress: p,
        phaseProgress: p,
        armAngle: 0.45 + ease * 0.75,
        bodyTilt: -actor.facing * (0.38 + ease * 0.24),
        jumpOffset: -ease * 6,
        dizzyAngle: t * 5.2,
        squashX: 1 + ease * 0.12,
        squashY: 1 - ease * 0.14,
        isSpinningIdle: false,
        whipDropped: p >= 0.5,
      };
    }

    const dizzyT = t - DEFEATED_SEQUENCE_CONFIG.slumpEnd;
    const wobble = Math.sin(dizzyT * 4.2) * 0.06;
    return {
      phase: 'none',
      victoryPhase: 'none',
      defeatPhase: 'dizzy',
      progress: 1,
      phaseProgress: (dizzyT % 1.2) / 1.2,
      armAngle: 1.2,
      bodyTilt: -actor.facing * 0.58 + wobble,
      jumpOffset: -6,
      dizzyAngle: t * 5.2,
      squashX: 1.11,
      squashY: 0.87,
      isSpinningIdle: false,
      whipDropped: true,
    };
  }

  return {
    phase: 'none',
    victoryPhase: 'none',
    defeatPhase: 'none',
    progress: 0,
    phaseProgress: 0,
    armAngle: 0,
    bodyTilt: isMoving ? actor.facing * 0.06 : 0,
    jumpOffset: 0,
    dizzyAngle: 0,
    squashX: 1,
    squashY: 1,
    isSpinningIdle: !isMoving,
    whipDropped: false,
  };
}

export class RobotAnimationController {
  private actors: RobotActorState[] = [];
  private callbacks: AnimationControllerCallbacks;
  private exchangeTurnIdx = 0;
  private exchangeTimer = 0.7;
  private arenaWidth: number;
  private groundY: number;

  constructor(
    slotIds: readonly SlotId[],
    arenaWidth: number,
    groundY: number,
    callbacks: AnimationControllerCallbacks = {}
  ) {
    this.arenaWidth = Math.max(320, arenaWidth);
    this.groundY = groundY;
    this.callbacks = callbacks;
    this.initActors(slotIds);
  }

  public setCallbacks(callbacks: AnimationControllerCallbacks): void {
    this.callbacks = callbacks;
  }

  public getActors(): readonly RobotActorState[] {
    return this.actors;
  }

  public getActor(slotId: SlotId): RobotActorState | undefined {
    return this.actors.find((a) => a.slotId === slotId);
  }

  public resize(arenaWidth: number, groundY: number): void {
    const nextWidth = Math.max(320, arenaWidth);
    const scale = this.arenaWidth > 0 ? nextWidth / this.arenaWidth : 1;
    this.arenaWidth = nextWidth;
    this.groundY = groundY;
    for (const actor of this.actors) {
      actor.y = groundY;
      actor.x = this.clampX(actor.x * scale);
      actor.aiGoalX = this.clampX(actor.aiGoalX * scale);
    }
  }

  public setPlayerGoal(slotId: SlotId, targetX: number): void {
    const actor = this.getActor(slotId);
    if (!actor || actor.state === 'defeated' || actor.state === 'victory') return;
    actor.aiGoalX = this.clampX(targetX);
    actor.facing = targetX >= actor.x ? 1 : -1;
  }

  /**
   * Dispatch a battle event to trigger whipping, victory, or defeated action sequences.
   */
  public dispatch(event: ArenaBattleEvent): void {
    switch (event.type) {
      case 'reset': {
        this.actors.forEach((actor) => {
          actor.state = 'idle';
          actor.whipTime = 0;
          actor.hitTime = 0;
          actor.victoryTime = 0;
          actor.victoryBurstCount = 0;
          actor.defeatTime = 0;
          actor.defeatThudFired = false;
          actor.pendingStrike = false;
          actor.pendingTargetSlot = null;
          actor.counterTimer = 0;
          actor.counterTargetSlot = null;
          actor.cooldown = 0.25;
        });
        return;
      }

      case 'battle_start': {
        if (this.actors.length < 2) return;
        const center = this.arenaWidth * 0.5;
        this.actors.forEach((actor, idx) => {
          actor.state = 'idle';
          actor.hitTime = 0;
          actor.whipTime = 0;
          actor.victoryTime = 0;
          actor.victoryBurstCount = 0;
          actor.defeatTime = 0;
          actor.defeatThudFired = false;
          actor.cooldown = 0.2 + idx * 0.18;
          const offset =
            this.actors.length === 2
              ? idx === 0
                ? -82
                : 82
              : (idx - (this.actors.length - 1) / 2) * 95;
          actor.aiGoalX = this.clampX(center + offset);
        });
        this.exchangeTurnIdx = 0;
        this.exchangeTimer = 0.25;
        this.callbacks.onBanner?.('BATTLE START!', center, this.groundY - 108);

        this.triggerWhippingSequence(this.actors[0], this.actors[1]);
        return;
      }

      case 'token_burst': {
        const attacker = this.getActor(event.slotId);
        if (!attacker || attacker.state === 'defeated' || attacker.state === 'victory') return;
        if (attacker.cooldown > 0 || attacker.state === 'whipping' || attacker.hitTime > 0) return;

        const target =
          (event.targetSlotId ? this.getActor(event.targetSlotId) : null) ??
          this.findNearestOpponent(attacker);
        if (!target) return;

        this.triggerWhippingSequence(attacker, target);
        attacker.cooldown = 0.68;
        return;
      }

      case 'manual_whip': {
        const attacker = this.getActor(event.attackerSlotId);
        if (!attacker || attacker.state === 'defeated') return;
        const target =
          (event.targetSlotId ? this.getActor(event.targetSlotId) : null) ??
          this.findNearestOpponent(attacker);

        if (!target) {
          this.beginWhipNow(attacker, null);
          return;
        }

        this.triggerWhippingSequence(attacker, target);

        if (event.counterWhip && target.state !== 'defeated') {
          target.counterTimer = 0.44;
          target.counterTargetSlot = attacker.slotId;
        }
        return;
      }

      case 'fighter_finished': {
        const attacker = this.getActor(event.slotId);
        if (!attacker || attacker.state === 'defeated' || attacker.state === 'victory') return;
        const opp = this.findNearestOpponent(attacker);
        if (opp && attacker.state !== 'whipping') {
          this.triggerWhippingSequence(attacker, opp);
        }
        return;
      }

      case 'victory': {
        if (event.winnerSlotId === 'tie') {
          this.actors.forEach((a) => {
            a.state = 'idle';
            a.pendingStrike = false;
            a.counterTimer = 0;
            a.whipTime = 0;
            a.hitTime = 0;
          });
          this.callbacks.onBanner?.('DRAW!', this.arenaWidth * 0.5, this.groundY - 108);
          return;
        }

        if (event.winnerSlotId === 'both_bad') {
          this.actors.forEach((actor) => {
            actor.pendingStrike = false;
            actor.counterTimer = 0;
            actor.whipTime = 0;
            actor.hitTime = 0;
            actor.state = 'defeated';
            actor.defeatTime = 0;
            actor.defeatThudFired = false;
            actor.vx = -actor.facing * 110;
          });
          this.callbacks.onBanner?.('DOUBLE KO!', this.arenaWidth * 0.5, this.groundY - 108);
          return;
        }

        const winnerActor = this.getActor(event.winnerSlotId);
        this.actors.forEach((actor) => {
          actor.pendingStrike = false;
          actor.counterTimer = 0;
          actor.whipTime = 0;
          actor.hitTime = 0;
          if (actor.slotId === event.winnerSlotId) {
            actor.state = 'victory';
            actor.victoryTime = 0;
            actor.victoryBurstCount = 0;
            actor.vx = 0;
          } else {
            actor.state = 'defeated';
            actor.defeatTime = 0;
            actor.defeatThudFired = false;
            // Push loser slightly away from the winner on stagger
            const pushDir = winnerActor && actor.x < winnerActor.x ? -1 : 1;
            actor.facing = pushDir === 1 ? -1 : 1;
            actor.vx = pushDir * 140;
          }
        });

        if (winnerActor) {
          this.callbacks.onBanner?.(
            `WINNER · ${winnerActor.slotId}!`,
            winnerActor.x,
            this.groundY - 118
          );
        }
        return;
      }
    }
  }

  /**
   * Advance all robot animation states, whip/victory/defeat phase progression, and movement.
   */
  public step(dt: number, options: StepOptions): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    this.arenaWidth = Math.max(320, options.arenaWidth);
    this.groundY = options.groundY;

    const hasOutcome = this.actors.some(
      (a) => a.state === 'victory' || a.state === 'defeated'
    );
    const shouldAutoExchange = !hasOutcome && (options.isBattleStreaming || options.autoDuel);

    if (shouldAutoExchange && this.actors.length >= 2) {
      this.exchangeTimer -= clampedDt;
      if (this.exchangeTimer <= 0) {
        const attacker = this.actors[this.exchangeTurnIdx % this.actors.length];
        const opp = this.findNearestOpponent(attacker);
        if (
          attacker &&
          opp &&
          attacker.state !== 'defeated' &&
          attacker.state !== 'victory'
        ) {
          this.triggerWhippingSequence(attacker, opp);
        }
        this.exchangeTurnIdx = (this.exchangeTurnIdx + 1) % this.actors.length;
        this.exchangeTimer = options.isBattleStreaming
          ? 0.62 + Math.random() * 0.22
          : 1.35 + Math.random() * 0.45;
      }
    }

    this.actors.forEach((actor, idx) => {
      actor.y = this.groundY;
      actor.spinPhase += clampedDt * (actor.state === 'victory' ? 12.5 : 7.8);

      actor.blinkTimer -= clampedDt;
      if (actor.blinkTimer <= 0) {
        actor.blinkTimer = 2.2 + Math.random() * 2.4;
      }

      if (actor.cooldown > 0) {
        actor.cooldown = Math.max(0, actor.cooldown - clampedDt);
      }

      // Celebratory Victory state progression (leap -> twirl -> bow)
      if (actor.state === 'victory') {
        actor.victoryTime += clampedDt;
        actor.vx *= Math.pow(0.02, clampedDt);
        actor.x = this.clampX(actor.x + actor.vx * clampedDt);

        if (
          actor.victoryBurstCount === 0 &&
          actor.victoryTime >= VICTORY_SEQUENCE_CONFIG.leapBurstAt
        ) {
          actor.victoryBurstCount = 1;
          this.callbacks.onVictoryBurst?.(
            actor.slotId,
            actor.x,
            this.groundY - 72,
            'leap'
          );
        } else if (
          actor.victoryBurstCount === 1 &&
          actor.victoryTime >= VICTORY_SEQUENCE_CONFIG.twirlBurstAt
        ) {
          actor.victoryBurstCount = 2;
          this.callbacks.onVictoryBurst?.(
            actor.slotId,
            actor.x,
            this.groundY - 64,
            'twirl'
          );
        }
        return;
      }

      // Defeated loser reaction progression (stagger -> slump -> dizzy)
      if (actor.state === 'defeated') {
        actor.defeatTime += clampedDt;
        actor.vx *= Math.pow(0.03, clampedDt);
        actor.x = this.clampX(actor.x + actor.vx * clampedDt);

        if (
          !actor.defeatThudFired &&
          actor.defeatTime >= DEFEATED_SEQUENCE_CONFIG.thudAt
        ) {
          actor.defeatThudFired = true;
          this.callbacks.onDefeatThud?.(actor.slotId, actor.x, this.groundY - 12);
        }
        return;
      }

      // Scheduled counter-whip retaliation
      if (actor.counterTimer > 0) {
        actor.counterTimer -= clampedDt;
        if (actor.counterTimer <= 0) {
          const target =
            (actor.counterTargetSlot ? this.getActor(actor.counterTargetSlot) : null) ??
            this.findNearestOpponent(actor);
          actor.counterTargetSlot = null;
          if (target && actor.state !== 'whipping') {
            actor.hitTime = 0;
            this.triggerWhippingSequence(actor, target);
          }
        }
      }

      // Hitstun knockback
      if (actor.hitTime > 0) {
        actor.hitTime = Math.max(0, actor.hitTime - clampedDt);
        actor.vx *= Math.pow(0.05, clampedDt);
        actor.x += actor.vx * clampedDt;
        if (actor.hitTime <= 0) {
          actor.state = 'idle';
        }
      } else if (actor.state === 'whipping') {
        actor.whipTime += clampedDt;
        actor.x += actor.vx * clampedDt;
        actor.vx *= Math.pow(0.08, clampedDt);

        if (!actor.whipSoundFired && actor.whipTime >= WHIP_SEQUENCE_CONFIG.soundAt) {
          actor.whipSoundFired = true;
          this.callbacks.onWhipSound?.(actor.slotId, 0.92 + Math.random() * 0.18);
        }

        if (!actor.whipImpactFired && actor.whipTime >= WHIP_SEQUENCE_CONFIG.impactAt) {
          actor.whipImpactFired = true;
          this.resolveWhipImpact(actor);
        }

        if (actor.whipTime >= WHIP_SEQUENCE_CONFIG.duration) {
          actor.state = 'idle';
          actor.whipTime = 0;
        }
      } else {
        const moveDir = idx === 0 ? (options.playerMoveDir ?? 0) : 0;
        if (moveDir !== 0) {
          actor.vx = moveDir * 200;
          actor.facing = moveDir > 0 ? 1 : -1;
          actor.aiGoalX = actor.x;
          actor.pendingStrike = false;
          actor.state = 'walking';
        } else if (actor.pendingStrike) {
          const target =
            (actor.pendingTargetSlot ? this.getActor(actor.pendingTargetSlot) : null) ??
            this.findNearestOpponent(actor);
          if (!target) {
            actor.pendingStrike = false;
            actor.state = 'idle';
          } else {
            const dist = Math.abs(target.x - actor.x);
            if (dist <= WHIP_SEQUENCE_CONFIG.range - 14) {
              this.beginWhipNow(actor, target);
            } else {
              const dir: 1 | -1 = target.x >= actor.x ? 1 : -1;
              actor.vx = dir * (options.isBattleStreaming ? 235 : 175);
              actor.facing = dir;
              actor.state = 'walking';
            }
          }
        } else {
          const opp = this.findNearestOpponent(actor);
          const dx = actor.aiGoalX - actor.x;
          if (Math.abs(dx) > 12) {
            actor.vx = Math.sign(dx) * (shouldAutoExchange ? 145 : 85);
            actor.facing = dx > 0 ? 1 : -1;
            actor.state = 'walking';
          } else {
            actor.vx *= Math.pow(0.015, clampedDt);
            actor.state = 'idle';
            if (opp) actor.facing = opp.x >= actor.x ? 1 : -1;
          }
        }

        actor.x += actor.vx * clampedDt;
      }

      actor.x = this.clampX(actor.x);

      if (Math.abs(actor.vx) > 18) {
        const prevSin = Math.sin(actor.walkPhase);
        actor.walkPhase += clampedDt * (Math.abs(actor.vx) * 0.088);
        const currSin = Math.sin(actor.walkPhase);
        if ((prevSin <= 0 && currSin > 0) || (prevSin >= 0 && currSin < 0)) {
          this.callbacks.onFootstep?.(actor.slotId, actor.x, this.groundY + 2);
        }
      }
    });

    // Soft separation so round robots don't clip through each other
    for (let i = 0; i < this.actors.length; i += 1) {
      for (let j = i + 1; j < this.actors.length; j += 1) {
        const dx = this.actors[j].x - this.actors[i].x;
        const minSep = WHIP_SEQUENCE_CONFIG.minSeparation;
        if (Math.abs(dx) < minSep) {
          const push = (minSep - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
          this.actors[i].x = this.clampX(this.actors[i].x - push);
          this.actors[j].x = this.clampX(this.actors[j].x + push);
        }
      }
    }
  }

  private initActors(slotIds: readonly SlotId[]): void {
    const span = Math.min(this.arenaWidth - 220, 460);
    this.actors = slotIds.map((slotId, idx) => {
      const startX =
        slotIds.length === 2
          ? this.arenaWidth * 0.5 + (idx === 0 ? -135 : 135)
          : this.arenaWidth * 0.5 -
            span * 0.5 +
            (idx / Math.max(1, slotIds.length - 1)) * span;
      const clampedX = this.clampX(startX);
      return {
        slotId,
        x: clampedX,
        y: this.groundY,
        vx: 0,
        facing: idx % 2 === 0 ? 1 : -1,
        state: 'idle',
        attackKind: 'whip',
        walkPhase: idx * 1.4,
        spinPhase: idx * 2.1,
        whipTime: 0,
        whipSoundFired: false,
        whipImpactFired: false,
        whipTargetSlot: null,
        pendingStrike: false,
        pendingTargetSlot: null,
        counterTimer: 0,
        counterTargetSlot: null,
        hitTime: 0,
        victoryTime: 0,
        victoryBurstCount: 0,
        defeatTime: 0,
        defeatThudFired: false,
        cooldown: 0.4 + idx * 0.35,
        aiGoalX: clampedX,
        blinkTimer: 1.5 + idx * 0.8,
        whipTrail: Array.from({ length: 10 }, () => ({ x: clampedX, y: this.groundY - 38 })),
      };
    });
  }

  private triggerWhippingSequence(attacker: RobotActorState, target: RobotActorState): void {
    if (attacker.state === 'whipping' || attacker.hitTime > 0) return;
    const dist = Math.abs(target.x - attacker.x);
    if (dist <= WHIP_SEQUENCE_CONFIG.range - 14) {
      this.beginWhipNow(attacker, target);
    } else {
      attacker.pendingStrike = true;
      attacker.pendingTargetSlot = target.slotId;
      const approachDir = target.x >= attacker.x ? 1 : -1;
      attacker.aiGoalX = this.clampX(target.x - approachDir * WHIP_SEQUENCE_CONFIG.idealStrikeDist);
    }
  }

  private beginWhipNow(attacker: RobotActorState, target: RobotActorState | null): void {
    if (attacker.state === 'whipping' || attacker.hitTime > 0) return;
    if (target) {
      attacker.facing = target.x >= attacker.x ? 1 : -1;
    }
    attacker.state = 'whipping';
    attacker.attackKind = rollAttack();
    attacker.whipTime = 0;
    if (attacker.attackKind === 'ulti') {
      this.callbacks.onBanner?.('ULTI', attacker.x, this.groundY - 96);
    }
    attacker.whipSoundFired = false;
    attacker.whipImpactFired = false;
    attacker.whipTargetSlot = target?.slotId ?? null;
    attacker.pendingStrike = false;
    attacker.pendingTargetSlot = null;
    attacker.aiGoalX = attacker.x;
    attacker.vx *= 0.25;
  }

  private resolveWhipImpact(attacker: RobotActorState): void {
    const victim =
      (attacker.whipTargetSlot ? this.getActor(attacker.whipTargetSlot) : null) ??
      this.findNearestOpponent(attacker);

    if (!victim || victim.state === 'defeated') return;

    const dist = Math.abs(victim.x - attacker.x);
    const inFront = (victim.x - attacker.x) * attacker.facing >= -24;
    if (dist <= WHIP_SEQUENCE_CONFIG.range + 34 && inFront) {
      const ulti = attacker.attackKind === 'ulti';
      victim.hitTime = ulti ? 0.55 : WHIP_SEQUENCE_CONFIG.hitstunDuration;
      victim.state = 'hit';
      victim.vx = attacker.facing * (ulti ? 320 : 235);
      this.callbacks.onWhipImpact?.(
        attacker.slotId,
        victim.slotId,
        victim.x,
        this.groundY - 36
      );
    }
  }

  private findNearestOpponent(actor: RobotActorState): RobotActorState | null {
    let best: RobotActorState | null = null;
    let bestDist = Infinity;
    for (const other of this.actors) {
      if (other.slotId === actor.slotId) continue;
      const d = Math.abs(other.x - actor.x);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  private clampX(x: number): number {
    return Math.max(
      WHIP_SEQUENCE_CONFIG.edgePadding,
      Math.min(this.arenaWidth - WHIP_SEQUENCE_CONFIG.edgePadding, x)
    );
  }
}
