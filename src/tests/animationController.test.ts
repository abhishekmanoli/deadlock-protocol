import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CharacterAnimationController,
  selectMovementAnimationState,
} from '../components/PlayerCharacter/animationController';

function makeDummyClip(name: string, duration = 1.0): THREE.AnimationClip {
  const track = new THREE.QuaternionKeyframeTrack(
    'mixamorigHips.quaternion',
    [0, duration],
    [0, 0, 0, 1, 0, 0.2, 0, 0.98],
  );
  return new THREE.AnimationClip(name, duration, [track]);
}

function setupController() {
  const root = new THREE.Group();
  const bone = new THREE.Bone();
  bone.name = 'mixamorigHips';
  root.add(bone);

  const ctrl = new CharacterAnimationController(root);
  const idle = ctrl.registerClip('idle', makeDummyClip('idle', 6));
  const walk = ctrl.registerClip('walk', makeDummyClip('walk', 1.033));
  const run = ctrl.registerClip('run', makeDummyClip('run', 0.633));
  return { ctrl, idle, walk, run };
}

function assertCrossfadeNeverZero(
  ctrl: CharacterAnimationController,
  actions: THREE.AnimationAction[],
  fadeDuration = 0.2,
) {
  for (let i = 0; i < 6; i++) {
    ctrl.update(fadeDuration / 5);
    const totalWeight = actions.reduce((sum, a) => sum + a.getEffectiveWeight(), 0);
    expect(totalWeight).toBeGreaterThan(0.8);
  }
  for (let i = 0; i < 8; i++) ctrl.update(0.04);
}

describe('CharacterAnimationController', () => {
  it('transitions smoothly: idle -> walk -> idle -> run -> walk -> run -> idle without dropping combined weight to 0', () => {
    const { ctrl, idle, walk, run } = setupController();
    const all = [idle, walk, run];

    // Initial idle
    ctrl.setState('idle', 0);
    ctrl.update(0.016);
    expect(ctrl.getCurrentState()).toBe('idle');
    expect(idle.getEffectiveWeight()).toBeCloseTo(1, 3);

    // Idle -> Walk
    ctrl.setState('walk', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    expect(ctrl.getCurrentState()).toBe('walk');
    expect(walk.getEffectiveWeight()).toBeCloseTo(1, 2);
    expect(idle.getEffectiveWeight()).toBeCloseTo(0, 2);

    // Walk -> Idle
    ctrl.setState('idle', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    expect(ctrl.getCurrentState()).toBe('idle');
    expect(idle.getEffectiveWeight()).toBeCloseTo(1, 2);
    expect(walk.getEffectiveWeight()).toBeCloseTo(0, 2);

    // Idle -> Walk -> Run
    ctrl.setState('walk', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    ctrl.setState('run', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    expect(ctrl.getCurrentState()).toBe('run');
    expect(run.getEffectiveWeight()).toBeCloseTo(1, 2);
    expect(walk.getEffectiveWeight()).toBeCloseTo(0, 2);

    // Run -> Walk
    ctrl.setState('walk', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    expect(ctrl.getCurrentState()).toBe('walk');
    expect(walk.getEffectiveWeight()).toBeCloseTo(1, 2);
    expect(run.getEffectiveWeight()).toBeCloseTo(0, 2);

    // Walk -> Run -> Idle
    ctrl.setState('run', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    ctrl.setState('idle', 0.2);
    assertCrossfadeNeverZero(ctrl, all);
    expect(ctrl.getCurrentState()).toBe('idle');
    expect(idle.getEffectiveWeight()).toBeCloseTo(1, 2);
    expect(run.getEffectiveWeight()).toBeCloseTo(0, 2);

    ctrl.dispose();
  });

  it('does not restart or disrupt loop when setState is called repeatedly with same state', () => {
    const { ctrl, run } = setupController();
    ctrl.setState('run', 0);
    ctrl.update(0.05);
    ctrl.update(0.05);
    const timeBefore = run.time;
    ctrl.setState('run', 0.2);
    ctrl.update(0.05);
    expect(run.time).toBeGreaterThan(timeBefore);
    ctrl.dispose();
  });

  it('selects idle, walk, run, and interact accurately from velocity and sprint input', () => {
    expect(selectMovementAnimationState(0, false)).toBe('idle');
    expect(selectMovementAnimationState(0.05, true)).toBe('idle'); // blocked by wall with Shift held
    expect(selectMovementAnimationState(3.2, false)).toBe('walk');
    expect(selectMovementAnimationState(6.2, true)).toBe('run');
    expect(selectMovementAnimationState(3.2, true)).toBe('run');
    expect(selectMovementAnimationState(6.2, false)).toBe('walk');
    expect(selectMovementAnimationState(0, false, true)).toBe('interact');
    expect(selectMovementAnimationState(3.0, true, true)).toBe('interact');
  });

  it('resolves reserved sprint state cleanly to run when run clip is loaded', () => {
    const { ctrl } = setupController();
    expect(ctrl.resolveState('sprint')).toBe('run');
    expect(ctrl.resolveState('interact')).toBe('idle');
    ctrl.dispose();
  });
});
