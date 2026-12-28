import * as THREE from 'three';

/**
 * Reusable character animation states supported by the controller.
 * Currently implemented Mixamo FBX assets: 'idle', 'walk', and 'run'.
 * Future states ('sprint', 'interact') are reserved without refactoring.
 */
export type CharacterAnimationState = 'idle' | 'walk' | 'run' | 'sprint' | 'interact';

export const CHARACTER_ANIMATION_URLS: Partial<Record<CharacterAnimationState, string>> = {
  idle: '/assets/animations/Alex_idle.fbx',
  walk: '/assets/animations/Alex_Walking.fbx',
  run: '/assets/animations/Alex_Running.fbx',
  // Future states (not yet downloaded from Mixamo):
  // sprint: '/assets/animations/Alex_sprint.fbx',
  // interact: '/assets/animations/Alex_interact.fbx',
};

export const MOVEMENT_SPEED_THRESHOLD = 0.15;

/**
 * Determines desired character animation state from actual post-collision horizontal velocity
 * and sprint input (never solely from keyboard events).
 */
export function selectMovementAnimationState(
  horizontalSpeed: number,
  isSprinting: boolean,
  isInteracting = false,
): CharacterAnimationState {
  if (isInteracting) return 'interact';
  if (horizontalSpeed <= MOVEMENT_SPEED_THRESHOLD) return 'idle';
  return isSprinting ? 'run' : 'walk';
}

export interface RetargetStats {
  clipName: string;
  duration: number;
  originalTrackCount: number;
  matchedTrackCount: number;
  droppedTrackCount: number;
  droppedPositionTracks: number;
  droppedScaleTracks: number;
  hipsTrackRetargeted: boolean;
  sampleMatchedBones: string[];
  targetBoneCount: number;
}

/**
 * Strips Mixamo namespace prefixes such as "mixamorig:", "mixamorig1:", or "Armature|"
 * so animation tracks from separate Mixamo FBX exports match reliably.
 */
export function normalizeBoneName(name: string): string {
  return name
    .replace(/^.*\|/, '')
    .replace(/^mixamorig\d*:?/i, '')
    .trim();
}

/**
 * Builds a lookup map of normalized bone name -> exact target Object3D in the loaded character.
 */
export function buildTargetBoneMap(root: THREE.Object3D): Map<string, THREE.Object3D> {
  const boneMap = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Bone || obj.type === 'Bone' || obj.name.toLowerCase().includes('hips')) {
      const exact = obj.name;
      const norm = normalizeBoneName(exact);
      if (exact && !boneMap.has(exact)) boneMap.set(exact, obj);
      if (norm && !boneMap.has(norm)) boneMap.set(norm, obj);
    }
  });
  return boneMap;
}

/**
 * Retargets a Mixamo AnimationClip onto the target character skeleton:
 *  - Remaps track node names to the exact bone names on the target model.
 *  - Locks Hips X/Z translation in-place so the clip cannot drift Alex away from game position.
 *  - Preserves natural vertical Hips Y motion relative to the target's rest-pose Hips Y.
 *  - Drops non-hip position tracks and bone scale tracks to avoid distorted limbs or scaling bugs.
 */
export function retargetMixamoClip(
  sourceClip: THREE.AnimationClip,
  targetRoot: THREE.Object3D,
  options?: {
    inPlace?: boolean;
    clipName?: string;
  },
): { clip: THREE.AnimationClip; stats: RetargetStats } {
  const inPlace = options?.inPlace ?? true;
  const boneMap = buildTargetBoneMap(targetRoot);
  const newTracks: THREE.KeyframeTrack[] = [];

  let droppedTrackCount = 0;
  let droppedPositionTracks = 0;
  let droppedScaleTracks = 0;
  let hipsTrackRetargeted = false;
  const sampleMatchedBones: string[] = [];

  for (const track of sourceClip.tracks) {
    const lastDot = track.name.lastIndexOf('.');
    if (lastDot === -1) {
      droppedTrackCount += 1;
      continue;
    }

    const rawNodeName = track.name.slice(0, lastDot);
    const property = track.name.slice(lastDot + 1); // quaternion | position | scale
    const normName = normalizeBoneName(rawNodeName);

    const targetBone = boneMap.get(rawNodeName) ?? boneMap.get(normName);
    if (!targetBone) {
      droppedTrackCount += 1;
      continue;
    }

    const isHips = normName.toLowerCase() === 'hips';

    if (property === 'scale') {
      droppedScaleTracks += 1;
      droppedTrackCount += 1;
      continue;
    }

    if (property === 'position' && !isHips) {
      droppedPositionTracks += 1;
      droppedTrackCount += 1;
      continue;
    }

    const remappedName = `${targetBone.name}.${property}`;

    if (property === 'position' && isHips) {
      hipsTrackRetargeted = true;
      const cloned = track.clone();
      cloned.name = remappedName;

      if (inPlace) {
        // Anchor X & Z to rest-pose hips X/Z to remove unwanted horizontal root motion.
        // Preserve natural vertical hip bob centered on target rest Y.
        const values = new Float32Array(cloned.values.length);
        const restX = targetBone.position.x;
        const restY = targetBone.position.y;
        const restZ = targetBone.position.z;
        const firstSourceY = cloned.values.length >= 2 ? cloned.values[1] : restY;

        const sourceRestRatio =
          Math.abs(firstSourceY) > 0.0001 && Math.abs(restY) > 0.0001
            ? restY / firstSourceY
            : 1;
        const clampedRatio = sourceRestRatio > 0.25 && sourceRestRatio < 4 ? sourceRestRatio : 1;

        for (let i = 0; i < cloned.values.length; i += 3) {
          values[i] = restX;
          values[i + 1] = restY + (cloned.values[i + 1] - firstSourceY) * clampedRatio;
          values[i + 2] = restZ;
        }
        cloned.values = values;
      }

      newTracks.push(cloned);
      if (sampleMatchedBones.length < 8) sampleMatchedBones.push(remappedName);
      continue;
    }

    const cloned = track.clone();
    cloned.name = remappedName;
    newTracks.push(cloned);
    if (sampleMatchedBones.length < 8) sampleMatchedBones.push(remappedName);
  }

  const clipName = options?.clipName ?? sourceClip.name ?? 'animation';
  const retargeted = new THREE.AnimationClip(clipName, sourceClip.duration, newTracks);

  return {
    clip: retargeted,
    stats: {
      clipName,
      duration: Number(sourceClip.duration.toFixed(3)),
      originalTrackCount: sourceClip.tracks.length,
      matchedTrackCount: newTracks.length,
      droppedTrackCount,
      droppedPositionTracks,
      droppedScaleTracks,
      hipsTrackRetargeted,
      sampleMatchedBones,
      targetBoneCount: boneMap.size,
    },
  };
}

/**
 * Reusable AnimationMixer state controller supporting idle, walk, run, sprint, and interact.
 * Implements smooth, reversal-safe fadeIn/fadeOut crossfades with zero T-pose snaps.
 */
export class CharacterAnimationController {
  public readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<CharacterAnimationState, THREE.AnimationAction>();
  private readonly baseTimeScales = new Map<CharacterAnimationState, number>();
  private currentState: CharacterAnimationState | null = null;

  constructor(targetRoot: THREE.Object3D) {
    this.mixer = new THREE.AnimationMixer(targetRoot);
  }

  public registerClip(
    state: CharacterAnimationState,
    clip: THREE.AnimationClip,
    options?: {
      loop?: THREE.AnimationActionLoopStyles;
      clampWhenFinished?: boolean;
      timeScale?: number;
    },
  ): THREE.AnimationAction {
    const action = this.mixer.clipAction(clip);
    action.setLoop(options?.loop ?? THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = options?.clampWhenFinished ?? false;
    const baseScale = options?.timeScale ?? 1;
    action.timeScale = baseScale;
    action.enabled = false;
    action.weight = 1; // Keep target weight at 1 so fadeIn(d) interpolates 0 -> 1 properly!
    this.actions.set(state, action);
    this.baseTimeScales.set(state, baseScale);
    return action;
  }

  public hasState(state: CharacterAnimationState): boolean {
    return this.actions.has(state);
  }

  public getCurrentState(): CharacterAnimationState | null {
    return this.currentState;
  }

  public getRegisteredStates(): CharacterAnimationState[] {
    return Array.from(this.actions.keys());
  }

  /**
   * Resolves a requested state to the best currently loaded clip without fabricating animations:
   *  - 'idle' -> 'idle'
   *  - 'walk' -> 'walk' (fallback 'idle')
   *  - 'run' -> 'run' (fallback 'walk', then 'idle')
   *  - 'sprint' -> 'sprint' (fallback 'run', then 'walk', then 'idle')
   *  - 'interact' -> 'interact' (fallback 'idle')
   */
  public resolveState(requestedState: CharacterAnimationState): CharacterAnimationState | null {
    if (this.actions.has(requestedState)) return requestedState;
    if (requestedState === 'sprint' && this.actions.has('run')) return 'run';
    if ((requestedState === 'run' || requestedState === 'sprint') && this.actions.has('walk')) {
      return 'walk';
    }
    if (this.actions.has('idle')) return 'idle';
    return null;
  }

  /**
   * Smoothly crossfades to the target animation state without restarting already-active loops.
   */
  public setState(requestedState: CharacterAnimationState, fadeDuration = 0.22): boolean {
    const resolvedState = this.resolveState(requestedState);
    if (!resolvedState) return false;
    if (this.currentState === resolvedState) return true;

    const nextAction = this.actions.get(resolvedState)!;
    const baseScale = this.baseTimeScales.get(resolvedState) ?? 1;

    // Fade out every other running action smoothly so rapid reversals never snap to T-pose
    for (const [stateKey, action] of this.actions.entries()) {
      if (stateKey !== resolvedState) {
        if (fadeDuration > 0 && action.isRunning()) {
          action.fadeOut(fadeDuration);
        } else {
          action.stop();
          action.enabled = false;
        }
      }
    }

    if (fadeDuration > 0 && this.currentState !== null) {
      // Only reset when fully faded out; otherwise resume smoothly mid-blend
      if (!nextAction.isRunning() || nextAction.getEffectiveWeight() < 0.05) {
        nextAction.reset();
      }
      nextAction.enabled = true;
      nextAction.setEffectiveTimeScale(baseScale);
      nextAction.setEffectiveWeight(1); // Target weight MUST be 1 before fadeIn()!
      nextAction.fadeIn(fadeDuration);
      nextAction.play();
    } else {
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveTimeScale(baseScale);
      nextAction.setEffectiveWeight(1);
      nextAction.play();
    }

    this.currentState = resolvedState;
    return true;
  }

  /**
   * Adjusts playback speed multiplier for the currently active state (e.g. matching walk stride to velocity).
   */
  public setActiveSpeedMultiplier(multiplier: number): void {
    if (!this.currentState) return;
    const action = this.actions.get(this.currentState);
    if (!action) return;
    const base = this.baseTimeScales.get(this.currentState) ?? 1;
    const clamped = Math.max(0.6, Math.min(1.65, multiplier));
    action.setEffectiveTimeScale(base * clamped);
  }

  public update(delta: number): void {
    const dt = Math.min(Math.max(delta, 0), 0.05);
    this.mixer.update(dt);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.actions.clear();
    this.baseTimeScales.clear();
    this.currentState = null;
  }
}
