import { describe, expect, it, vi } from 'vitest';
import {
  getWhipPose,
  RobotAnimationController,
  WHIP_SEQUENCE_CONFIG,
} from './robotAnimationController';

describe('RobotAnimationController', () => {
  it('starts in idle with spinning idle whip enabled', () => {
    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320);
    const [a, b] = ctrl.getActors();

    expect(a.state).toBe('idle');
    expect(b.state).toBe('idle');
    expect(getWhipPose(a).isSpinningIdle).toBe(true);
    expect(getWhipPose(a).phase).toBe('none');
  });

  it('keeps the two fighters on opposite sides when the arena narrows', () => {
    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320);
    ctrl.resize(356, 280);
    const [a, b] = ctrl.getActors();
    expect(a.x).toBeLessThan(178);
    expect(b.x).toBeGreaterThan(178);
    expect(b.x - a.x).toBeGreaterThan(80);
  });

  it('lifts a leaping or ultimate strike off the ground', () => {
    const ctrl = new RobotAnimationController(['A'], 900, 320);
    const actor = ctrl.getActors()[0];
    actor.state = 'whipping';
    actor.whipTime = WHIP_SEQUENCE_CONFIG.duration * 0.5;
    actor.attackKind = 'leap';
    expect(getWhipPose(actor).jumpOffset).toBeGreaterThan(30);
    actor.attackKind = 'ulti';
    expect(getWhipPose(actor).jumpOffset).toBeGreaterThan(50);
    actor.attackKind = 'whip';
    expect(getWhipPose(actor).jumpOffset).toBe(0);
  });

  it('triggers a full whipping sequence on battle_start and progresses through windup -> crack -> follow_through -> idle', () => {
    const onWhipSound = vi.fn();
    const onWhipImpact = vi.fn();
    const onBanner = vi.fn();

    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320, {
      onWhipSound,
      onWhipImpact,
      onBanner,
    });

    const [a, b] = ctrl.getActors();
    a.x = 390;
    b.x = 510;

    ctrl.dispatch({ type: 'battle_start' });
    expect(onBanner).toHaveBeenCalledWith('BATTLE START!', 450, 212);
    expect(a.state).toBe('whipping');
    expect(getWhipPose(a).phase).toBe('windup');

    for (let i = 0; i < 4; i += 1) {
      ctrl.step(0.045, { arenaWidth: 900, groundY: 320, autoDuel: false, isBattleStreaming: false });
    }
    expect(onWhipSound).toHaveBeenCalledTimes(1);
    expect(getWhipPose(a).phase).toBe('crack');

    for (let i = 0; i < 3; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: false, isBattleStreaming: false });
    }
    expect(onWhipImpact).toHaveBeenCalledTimes(1);
    expect(onWhipImpact.mock.calls[0][0]).toBe('A');
    expect(onWhipImpact.mock.calls[0][1]).toBe('B');
    expect(b.state).toBe('hit');

    for (let i = 0; i < 3; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: false, isBattleStreaming: false });
    }
    expect(getWhipPose(a).phase).toBe('follow_through');

    for (let i = 0; i < 6; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: false, isBattleStreaming: false });
    }
    expect(a.state).toBe('idle');
    expect(getWhipPose(a).phase).toBe('none');
  });

  it('dashes into range and triggers whipping when token_burst occurs while out of range', () => {
    const onWhipImpact = vi.fn();
    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320, { onWhipImpact });
    const [a, b] = ctrl.getActors();
    a.x = 120;
    b.x = 640;
    a.cooldown = 0;

    ctrl.dispatch({ type: 'token_burst', slotId: 'A', targetSlotId: 'B' });
    expect(a.pendingStrike).toBe(true);

    for (let i = 0; i < 70; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: false, isBattleStreaming: true });
    }

    expect(Math.abs(b.x - a.x)).toBeLessThanOrEqual(WHIP_SEQUENCE_CONFIG.range + 60);
    expect(onWhipImpact).toHaveBeenCalled();
  });

  it('executes manual_whip with counter-whip retaliation from the opponent', () => {
    const onWhipSound = vi.fn();
    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320, { onWhipSound });
    const [a, b] = ctrl.getActors();
    a.x = 390;
    b.x = 510;

    ctrl.dispatch({ type: 'manual_whip', attackerSlotId: 'A', counterWhip: true });
    expect(a.state).toBe('whipping');

    for (let i = 0; i < 20; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: false, isBattleStreaming: false });
    }

    expect(onWhipSound.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(onWhipSound.mock.calls.map((c) => c[0])).toContain('A');
    expect(onWhipSound.mock.calls.map((c) => c[0])).toContain('B');
  });

  it('runs the full victory celebration (leap -> twirl -> bow) and defeated reaction (stagger -> slump -> dizzy)', () => {
    const onVictoryBurst = vi.fn();
    const onDefeatThud = vi.fn();
    const onBanner = vi.fn();

    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320, {
      onVictoryBurst,
      onDefeatThud,
      onBanner,
    });

    ctrl.dispatch({ type: 'victory', winnerSlotId: 'B' });

    const winner = ctrl.getActor('B')!;
    const loser = ctrl.getActor('A')!;

    expect(winner.state).toBe('victory');
    expect(loser.state).toBe('defeated');
    expect(onBanner).toHaveBeenCalledWith('WINNER · B!', expect.any(Number), expect.any(Number));
    expect(getWhipPose(winner).victoryPhase).toBe('leap');
    expect(getWhipPose(loser).defeatPhase).toBe('stagger');

    // Step to ~0.28s: winner mid-leap with leap confetti burst + positive jump elevation
    for (let i = 0; i < 7; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: true, isBattleStreaming: false });
    }
    expect(getWhipPose(winner).victoryPhase).toBe('leap');
    expect(getWhipPose(winner).jumpOffset).toBeGreaterThan(20);
    expect(onVictoryBurst).toHaveBeenCalledWith('B', expect.any(Number), expect.any(Number), 'leap');

    // Step to ~0.72s: winner enters twirl, loser slumps & triggers defeat thud
    for (let i = 0; i < 11; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: true, isBattleStreaming: false });
    }
    expect(getWhipPose(winner).victoryPhase).toBe('twirl');
    expect(getWhipPose(loser).defeatPhase).toBe('slump');
    expect(onDefeatThud).toHaveBeenCalledWith('A', expect.any(Number), expect.any(Number));

    // Step to ~1.72s: winner fires twirl burst and enters bow, loser enters dizzy with whip dropped
    for (let i = 0; i < 25; i += 1) {
      ctrl.step(0.04, { arenaWidth: 900, groundY: 320, autoDuel: true, isBattleStreaming: false });
    }
    expect(onVictoryBurst).toHaveBeenCalledWith('B', expect.any(Number), expect.any(Number), 'twirl');
    expect(getWhipPose(winner).victoryPhase).toBe('bow');
    expect(getWhipPose(loser).defeatPhase).toBe('dizzy');
    expect(getWhipPose(loser).whipDropped).toBe(true);
    expect(getWhipPose(loser).dizzyAngle).toBeGreaterThan(0);
  });

  it('transitions all robots to defeated on both_bad outcome and resets cleanly', () => {
    const ctrl = new RobotAnimationController(['A', 'B'], 900, 320);
    ctrl.dispatch({ type: 'victory', winnerSlotId: 'both_bad' });

    expect(ctrl.getActor('A')?.state).toBe('defeated');
    expect(ctrl.getActor('B')?.state).toBe('defeated');

    ctrl.dispatch({ type: 'reset' });
    expect(ctrl.getActor('A')?.state).toBe('idle');
    expect(ctrl.getActor('B')?.state).toBe('idle');
  });
});
