import { getProcessMeta, SystemState, Vector } from '../algorithms/bankersAlgorithm';
import { HelpLevel, MissionDefinition } from '../data/missions';
import { EnvironmentConfig } from '../scenes/environmentRegistry';

export interface GuidanceTarget {
  id: string;
  label: string;
  shortLabel: string;
  x: number;
  z: number;
  color: string;
  processIndex?: number;
  kind: 'SERVER' | 'BRIEFING' | 'RESOURCE_MONITOR' | 'PORTAL';
}

export interface HintLadder {
  subtle: string;
  detailed: string;
  stepByStep: string;
}

export interface GuidanceSnapshot {
  target: GuidanceTarget | null;
  distanceMeters: number;
  relativeBearingRad: number; // 0 = straight ahead, + = right, - = left
  isOffscreen: boolean;
  actionInstruction: string;
  atlasTip: string;
  conceptTag: string;
  hints: HintLadder;
}

export interface StuckTrackerState {
  lastMoveAt: number;
  lastProgressAt: number;
  lastHintFiredAt: number;
  lastPlayerX: number;
  lastPlayerZ: number;
  lastCompletedCount: number;
  lastMistakeCount: number;
  firedKeys: Set<string>;
}

export function createStuckTracker(nowMs: number, x: number, z: number): StuckTrackerState {
  return {
    lastMoveAt: nowMs,
    lastProgressAt: nowMs,
    lastHintFiredAt: -Infinity,
    lastPlayerX: x,
    lastPlayerZ: z,
    lastCompletedCount: 0,
    lastMistakeCount: 0,
    firedKeys: new Set(),
  };
}

/**
 * Pure, deterministic guidance solver driven 100% by the real Banker's Algorithm state.
 * Never hardcodes safe sequences or predetermined answers.
 */
export function computeMissionGuidance(params: {
  mission: MissionDefinition;
  env: EnvironmentConfig;
  systemState: SystemState;
  workVector: Vector;
  finishFlags: boolean[];
  inspectedProcessIndices: number[];
  currentRequestIndex: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  helpLevel: HelpLevel;
  isMobile: boolean;
}): GuidanceSnapshot {
  const {
    mission,
    env,
    systemState,
    workVector,
    finishFlags,
    inspectedProcessIndices,
    currentRequestIndex,
    playerX,
    playerZ,
    playerYaw,
    isMobile,
  } = params;

  const interactVerb = isMobile ? 'Tap INTERACT' : 'Press [E]';
  const moveVerb = isMobile ? 'Use the touch joystick' : 'Use W / A / S / D';

  let target: GuidanceTarget | null = null;
  let conceptTag = mission.conceptFocus[0] ?? 'Banker’s Algorithm';
  let atlasTip = 'Explore the facility and follow the glowing waypoint.';
  let hints: HintLadder = {
    subtle: 'Follow the glowing waypoint marker on the floor and radar.',
    detailed: `${moveVerb} to reach the highlighted station, then ${interactVerb} to inspect it.`,
    stepByStep: 'Open the station terminal to inspect Allocation, Max, Need = Max − Allocation, and Available.',
  };

  if (mission.kind === 'INSPECT_SYSTEMS') {
    const nextIdx = systemState.allocation.findIndex((_, i) => !inspectedProcessIndices.includes(i));
    if (nextIdx >= 0) {
      const c = env.stationCoords[nextIdx] ?? { x: 0, z: 0 };
      const lbl = systemState.processLabels[nextIdx] ?? `P${nextIdx}`;
      const meta = getProcessMeta(nextIdx, lbl);
      const alloc = systemState.allocation[nextIdx] ?? [];
      const max = systemState.max[nextIdx] ?? [];
      const need = systemState.need[nextIdx] ?? [];
      target = {
        id: `server-${nextIdx}`,
        label: `${lbl}: ${meta.name}`,
        shortLabel: `${lbl} · ${meta.shortName}`,
        x: c.x,
        z: c.z,
        color: meta.accentColor,
        processIndex: nextIdx,
        kind: 'SERVER',
      };
      conceptTag = nextIdx === 0 ? 'Processes & Allocation' : nextIdx === 1 ? 'Maximum Matrix' : 'Need = Max − Allocation';
      atlasTip = `Alex, approach ${lbl} (${meta.name}) and ${interactVerb.toLowerCase()} to inspect its resource allocation.`;
      hints = {
        subtle: `Station ${lbl} still needs inspection (${inspectedProcessIndices.length}/${mission.requiredInspections ?? 5} done).`,
        detailed: `Follow the glowing path to ${lbl} (${meta.shortName}) and ${interactVerb.toLowerCase()}. Look at what it holds (Allocation) vs its limit (Max).`,
        stepByStep: `At ${lbl}: Allocation=[${alloc.join(', ')}], Max=[${max.join(', ')}]. Compute Need = Max − Allocation = [${max.map((m, j) => `${m}−${alloc[j]}`).join(', ')}] = [${need.join(', ')}].`,
      };
    }
  } else if (mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE') {
    const req = mission.requests?.[currentRequestIndex];
    if (req) {
      const idx = req.processIndex;
      const c = env.stationCoords[idx] ?? { x: 0, z: 0 };
      const lbl = systemState.processLabels[idx] ?? `P${idx}`;
      const meta = getProcessMeta(idx, lbl);
      const need = systemState.need[idx] ?? [];
      const avail = systemState.available;
      const passNeed = req.request.every((v, j) => v <= (need[j] ?? 0));
      const passAvail = req.request.every((v, j) => v <= (avail[j] ?? 0));
      target = {
        id: `server-${idx}`,
        label: `${lbl}: ${meta.name}`,
        shortLabel: `⚠ ${lbl} REQUEST`,
        x: c.x,
        z: c.z,
        color: '#fbbf24',
        processIndex: idx,
        kind: 'SERVER',
      };
      conceptTag = 'Resource-Request Algorithm';
      atlasTip = `Urgent request at ${lbl}! ${interactVerb} at the amber beacon to validate [${req.request.join(', ')}].`;
      hints = {
        subtle: `${lbl} requests [${req.request.join(', ')}]. Check Need and Available before granting.`,
        detailed: `First verify Request [${req.request.join(', ')}] ≤ Need [${need.join(', ')}] AND ≤ Available [${avail.join(', ')}]. Remember: passing both still requires a safety check!`,
        stepByStep:
          `Step 1 (Need): [${req.request.join(',')}] ≤ [${need.join(',')}] → ${passNeed ? 'PASS' : 'FAIL (exceeds declared Need — DENY!)'}. ` +
          `Step 2 (Available): [${req.request.join(',')}] ≤ [${avail.join(',')}] → ${passAvail ? 'PASS' : 'FAIL (insufficient Available — WAIT!)'}. ` +
          (passNeed && passAvail
            ? `Step 3 (Safety): Subtract from Available → [${avail.map((a, j) => a - req.request[j]).join(', ')}] and check whether every unfinished process can still finish (press [TAB] to inspect full trace).`
            : 'Because an initial check failed, choose DENY / ROLLBACK.'),
      };
    }
  } else if (mission.kind === 'SAFE_SEQUENCE_PUZZLE' || mission.kind === 'FINAL_CHALLENGE') {
    // Dynamically find ANY mathematically eligible unfinished process (Need <= Work)
    const eligibleIdx = systemState.need.findIndex(
      (n, i) => !finishFlags[i] && n.every((val, j) => val <= (workVector[j] ?? 0)),
    );
    if (eligibleIdx >= 0) {
      const c = env.stationCoords[eligibleIdx] ?? { x: 0, z: 0 };
      const lbl = systemState.processLabels[eligibleIdx] ?? `P${eligibleIdx}`;
      const meta = getProcessMeta(eligibleIdx, lbl);
      const need = systemState.need[eligibleIdx] ?? [];
      const alloc = systemState.allocation[eligibleIdx] ?? [];
      const nextWork = workVector.map((w, j) => w + (alloc[j] ?? 0));
      target = {
        id: `server-${eligibleIdx}`,
        label: `${lbl}: ${meta.name}`,
        shortLabel: `${lbl} · ELIGIBLE`,
        x: c.x,
        z: c.z,
        color: '#34d399',
        processIndex: eligibleIdx,
        kind: 'SERVER',
      };
      conceptTag = 'Safety Algorithm & Work';
      atlasTip = `Find a station where Need ≤ Work [${workVector.join(', ')}]. One valid option is ahead.`;
      hints = {
        subtle: `Compare each unfinished server's Need against Work = [${workVector.join(', ')}].`,
        detailed: `Look for an unfinished process whose CPU, RAM, and BW Need are ALL less than or equal to [${workVector.join(', ')}].`,
        stepByStep: `${lbl} satisfies Need [${need.join(', ')}] ≤ Work [${workVector.join(', ')}]. Execute ${lbl} to release Allocation [${alloc.join(', ')}] → new Work = [${nextWork.join(', ')}].`,
      };
    }
  }

  if (!target) {
    return {
      target: null,
      distanceMeters: 0,
      relativeBearingRad: 0,
      isOffscreen: false,
      actionInstruction: 'Chapter objectives cleared.',
      atlasTip: 'All required subsystems verified. Great work, Alex!',
      conceptTag,
      hints,
    };
  }

  const dx = target.x - playerX;
  const dz = target.z - playerZ;
  const distanceMeters = Math.hypot(dx, dz);

  // Camera forward vector matches PlayerController: (-sin(yaw), -cos(yaw))
  const worldAngle = Math.atan2(-dx, -dz);
  const rawDiff = Math.atan2(Math.sin(worldAngle - playerYaw), Math.cos(worldAngle - playerYaw));
  const isOffscreen = Math.abs(rawDiff) > 0.78 && distanceMeters > 2.4;

  const actionInstruction =
    distanceMeters <= 3.1
      ? `${interactVerb} to access ${target.shortLabel}`
      : `${moveVerb} → ${target.shortLabel} (${distanceMeters.toFixed(1)}m)`;

  return {
    target,
    distanceMeters,
    relativeBearingRad: rawDiff,
    isOffscreen,
    actionInstruction,
    atlasTip,
    conceptTag,
    hints,
  };
}

export interface StuckAlert {
  key: string;
  message: string;
}

/**
 * Cooldown-gated detector so players who get stuck receive gentle, non-spammy ATLAS nudges.
 */
export function evaluateStuckAssistance(params: {
  tracker: StuckTrackerState;
  nowMs: number;
  playerX: number;
  playerZ: number;
  completedCount: number;
  mistakeCount: number;
  guidance: GuidanceSnapshot;
  isMobile: boolean;
  cooldownMs?: number;
}): StuckAlert | null {
  const {
    tracker,
    nowMs,
    playerX,
    playerZ,
    completedCount,
    mistakeCount,
    guidance,
    isMobile,
    cooldownMs = 22000,
  } = params;

  const movedDist = Math.hypot(playerX - tracker.lastPlayerX, playerZ - tracker.lastPlayerZ);
  if (movedDist > 0.25) {
    tracker.lastMoveAt = nowMs;
    tracker.lastPlayerX = playerX;
    tracker.lastPlayerZ = playerZ;
  }

  if (completedCount > tracker.lastCompletedCount) {
    tracker.lastProgressAt = nowMs;
    tracker.lastCompletedCount = completedCount;
    tracker.firedKeys.clear();
  }

  if (mistakeCount >= tracker.lastMistakeCount + 2) {
    tracker.lastMistakeCount = mistakeCount;
    if (nowMs - tracker.lastHintFiredAt > 6000) {
      tracker.lastHintFiredAt = nowMs;
      return {
        key: `mistakes-${mistakeCount}`,
        message: isMobile
          ? 'ATLAS: Need a hand? Tap HELP for a step-by-step worked example.'
          : 'ATLAS: Need a hand? Press [H] for a step-by-step worked example.',
      };
    }
  }

  if (!guidance.target) return null;
  if (nowMs - tracker.lastHintFiredAt < cooldownMs) return null;

  // Standing right next to target without interacting
  if (guidance.distanceMeters <= 3.0 && nowMs - tracker.lastProgressAt > 8000 && !tracker.firedKeys.has('near')) {
    tracker.firedKeys.add('near');
    tracker.lastHintFiredAt = nowMs;
    return {
      key: 'near',
      message: isMobile
        ? `ATLAS: You're right beside ${guidance.target.shortLabel}. Tap INTERACT to open it.`
        : `ATLAS: You're right beside ${guidance.target.shortLabel}. Press [E] to open it.`,
    };
  }

  // Hasn't moved yet after entering chapter
  if (nowMs - tracker.lastMoveAt > 9000 && !tracker.firedKeys.has('idle-move')) {
    tracker.firedKeys.add('idle-move');
    tracker.lastHintFiredAt = nowMs;
    return {
      key: 'idle-move',
      message: isMobile
        ? 'ATLAS: Use the virtual joystick to move toward the glowing waypoint.'
        : 'ATLAS: Use W, A, S, D (hold Shift to sprint) to move toward the glowing waypoint.',
    };
  }

  return null;
}
