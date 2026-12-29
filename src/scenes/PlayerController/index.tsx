import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ENVIRONMENTS, EnvironmentId } from '../environmentRegistry';
import { PLAYER_RADIUS } from '../worldLayout';
import { getProcessMeta } from '../../algorithms/bankersAlgorithm';
import { NearbyInteractable, useGameStore } from '../../game/store';
import { getMissionById } from '../../game/CampaignManager';
import { audioEngine } from '../../game/audioEngine';
import { mobileInput } from '../../game/mobileInput';
import {
  computeMissionGuidance,
  createStuckTracker,
  evaluateStuckAssistance,
} from '../../game/guidanceEngine';
import {
  selectMovementAnimationState,
  type CharacterAnimationState,
} from '../../components/PlayerCharacter/animationController';

const CAMERA_DISTANCE = 4.2;
const CAMERA_LOOK_HEIGHT = 1.24;
const CAMERA_MIN_PITCH = -0.22;
const CAMERA_MAX_PITCH = 0.56;

function shortestAngleDiff(current: number, target: number): number {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

interface PlayerControllerProps {
  active: boolean;
  characterRef: React.RefObject<THREE.Group>;
  animationStateRef: React.MutableRefObject<CharacterAnimationState>;
  velocityRef: React.MutableRefObject<number>;
}

/**
 * Third-person character controller synced dynamically to the active Blender environment's
 * bounds, central collider, server coordinates, and utility terminals.
 */
export const PlayerController: React.FC<PlayerControllerProps> = ({
  active,
  characterRef,
  animationStateRef,
  velocityRef,
}) => {
  const { camera, gl } = useThree();
  const activeEnvironmentId = useGameStore((s) => s.activeEnvironmentId);

  const posRef = useRef(new THREE.Vector3(0, 0, ENVIRONMENTS.ops.spawn.z));
  const cameraYawRef = useRef(0);
  const cameraPitchRef = useRef(0.14);
  const characterYawRef = useRef(Math.PI);
  const lastEnvRef = useRef<EnvironmentId>(activeEnvironmentId);

  const keysRef = useRef<Set<string>>(new Set());
  const isDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const lastPublishRef = useRef(0);
  const lastNearbyIdRef = useRef<string | null>(null);
  const currentVelRef = useRef(new THREE.Vector2(0, 0));
  const stepTimerRef = useRef(0);
  const crouchRef = useRef(false);
  const stuckTrackerRef = useRef(createStuckTracker(Date.now(), 0, ENVIRONMENTS.ops.spawn.z));
  const lastStuckCheckRef = useRef(0);

  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const moveVec = useMemo(() => new THREE.Vector3(), []);
  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);

  // Reposition Alex & camera cleanly whenever the active Blender environment changes
  useEffect(() => {
    const cfg = ENVIRONMENTS[activeEnvironmentId];
    const spawnY = cfg.getFloorHeight ? cfg.getFloorHeight(cfg.spawn.x, cfg.spawn.z) : 0;
    posRef.current.set(cfg.spawn.x, spawnY, cfg.spawn.z);
    cameraYawRef.current = cfg.spawn.yaw;
    cameraPitchRef.current = cfg.defaultCamPitch ?? 0.14;
    characterYawRef.current = Math.PI + cfg.spawn.yaw;
    currentVelRef.current.set(0, 0);
    lastEnvRef.current = activeEnvironmentId;

    if (characterRef.current) {
      characterRef.current.position.set(cfg.spawn.x, spawnY, cfg.spawn.z);
      characterRef.current.rotation.set(0, characterYawRef.current, 0);
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const narrowBoost = camera.aspect < 1.15 ? 10 : 0;
      camera.fov = 62 + narrowBoost;
      camera.updateProjectionMatrix();
    }

    // Clear any stale touch-drag deltas so mobile always opens facing straight ahead like desktop
    mobileInput.lookDeltaX = 0;
    mobileInput.lookDeltaY = 0;

    const baseCamDist = cfg.defaultCamDistance ?? CAMERA_DISTANCE;
    const aspect = camera instanceof THREE.PerspectiveCamera ? camera.aspect : 1.6;
    const camDist = aspect < 1.0 ? Math.min(6.4, baseCamDist * (1.0 / Math.max(0.68, aspect))) : baseCamDist;
    const shoulder = aspect < 1.0 ? (cfg.shoulderOffset ?? 0.32) * 0.45 : (cfg.shoulderOffset ?? 0.32);
    const horizDist = Math.cos(cameraPitchRef.current) * camDist;
    const cb = cfg.camBounds ?? {
      minX: cfg.bounds.minX - 0.5,
      maxX: cfg.bounds.maxX + 0.5,
      minZ: cfg.bounds.minZ - 0.5,
      maxZ: cfg.bounds.maxZ + 0.5,
    };
    const camX = Math.max(cb.minX, Math.min(cb.maxX, cfg.spawn.x + Math.sin(cameraYawRef.current) * horizDist + Math.cos(cameraYawRef.current) * shoulder));
    const camZ = Math.max(cb.minZ, Math.min(cb.maxZ, cfg.spawn.z + Math.cos(cameraYawRef.current) * horizDist - Math.sin(cameraYawRef.current) * shoulder));
    const camY = Math.max(1.18, Math.min(cfg.camMaxY ?? 4.8, spawnY + CAMERA_LOOK_HEIGHT + 0.45 + Math.sin(cameraPitchRef.current) * camDist));
    camera.position.set(camX, camY, camZ);
    camera.lookAt(
      cfg.spawn.x - Math.sin(cameraYawRef.current) * 2.2 + Math.cos(cameraYawRef.current) * (shoulder * 0.4),
      spawnY + CAMERA_LOOK_HEIGHT + 0.08 - Math.sin(cameraPitchRef.current) * 0.55,
      cfg.spawn.z - Math.cos(cameraYawRef.current) * 2.2 - Math.sin(cameraYawRef.current) * (shoulder * 0.4),
    );
  }, [activeEnvironmentId, camera, characterRef]);

  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const code = e.code;
      const state = useGameStore.getState();

      if (code === 'Escape') {
        if (state.activeTerminal) {
          e.preventDefault();
          state.closeTerminal();
          return;
        }
        if (state.academicMode) {
          e.preventDefault();
          state.toggleAcademicMode();
          return;
        }
        if (state.showSettings) {
          state.setShowSettings(false);
          return;
        }
        if (state.showMissionSelect) {
          state.setShowMissionSelect(false);
          return;
        }
        if (state.showMap) {
          state.setShowMap(false);
          return;
        }
        if (state.showLearningReport) {
          state.setShowLearningReport(false);
          return;
        }
        if (state.showGuidanceHelp) {
          state.setShowGuidanceHelp(false);
          return;
        }
        if (state.chapterBriefingMissionId !== null) {
          state.dismissChapterBriefing();
          return;
        }
        if (state.showHowToPlay) {
          state.setShowHowToPlay(false);
          return;
        }
        if (state.showAchievements) {
          state.setShowAchievements(false);
          return;
        }
        if (state.screen === 'PLAYING') state.setPaused(!state.paused);
        return;
      }

      if (code === 'Tab' && state.screen === 'PLAYING') {
        e.preventDefault();
        if (document.pointerLockElement) document.exitPointerLock();
        state.toggleAcademicMode();
        return;
      }

      if (code === 'KeyH' && state.screen === 'PLAYING' && !state.paused && !state.activeTerminal && !state.academicMode) {
        e.preventDefault();
        state.toggleGuidanceHelp();
        return;
      }

      if (code === 'KeyC' && state.screen === 'PLAYING' && !state.activeTerminal && !state.academicMode) {
        crouchRef.current = !crouchRef.current;
        state.setCrouching(crouchRef.current);
        audioEngine.playClick();
        return;
      }

      if (code === 'KeyE' && state.screen === 'PLAYING' && !state.paused && !state.academicMode) {
        if (state.activeTerminal) {
          state.closeTerminal();
          return;
        }
        if (state.nearbyTarget) {
          state.openTerminal({
            kind: state.nearbyTarget.kind,
            processIndex: state.nearbyTarget.processIndex,
            doorId: state.nearbyTarget.doorId,
            portalTargetEnv: state.nearbyTarget.portalTargetEnv,
          });
        }
        return;
      }

      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onPointerLockChange = () => {
      useGameStore.getState().setPointerLocked(document.pointerLockElement === dom);
    };

    const onMouseMove = (e: MouseEvent) => {
      // Prevent synthetic mouse events from touch devices double-rotating alongside MobileControls drag surface
      if (mobileInput.active || window.matchMedia?.('(pointer: coarse)').matches) return;
      const state = useGameStore.getState();
      if (
        state.screen !== 'PLAYING' ||
        state.paused ||
        state.activeTerminal ||
        state.academicMode ||
        state.mode === 'TRAINING' ||
        state.missionCompleteData ||
        state.showSettings ||
        state.showMissionSelect ||
        state.showMap ||
        state.showLearningReport ||
        state.chapterBriefingMissionId !== null
      ) {
        return;
      }
      const sens = 0.0026;
      if (document.pointerLockElement === dom) {
        cameraYawRef.current -= e.movementX * sens;
        cameraPitchRef.current = Math.max(CAMERA_MIN_PITCH, Math.min(CAMERA_MAX_PITCH, cameraPitchRef.current + e.movementY * sens));
      } else if (isDraggingRef.current) {
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        cameraYawRef.current -= dx * sens * 1.45;
        cameraPitchRef.current = Math.max(CAMERA_MIN_PITCH, Math.min(CAMERA_MAX_PITCH, cameraPitchRef.current + dy * sens * 1.45));
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (mobileInput.active || window.matchMedia?.('(pointer: coarse)').matches) return;
      const state = useGameStore.getState();
      if (
        state.screen !== 'PLAYING' ||
        state.paused ||
        state.activeTerminal ||
        state.academicMode ||
        state.mode === 'TRAINING' ||
        state.missionCompleteData ||
        state.showSettings ||
        state.showMissionSelect ||
        state.showMap ||
        state.showLearningReport ||
        state.chapterBriefingMissionId !== null
      ) {
        return;
      }
      isDraggingRef.current = true;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      if (document.pointerLockElement !== dom && dom.requestPointerLock) {
        try {
          dom.requestPointerLock();
        } catch {
          // drag orbit fallback works
        }
      }
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };
    const onBlur = () => {
      keysRef.current.clear();
      isDraggingRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [gl]);

  useFrame(({ clock }, delta) => {
    if (!active) return;

    const dt = Math.min(delta, 0.05);
    const state = useGameStore.getState();
    const env = ENVIRONMENTS[state.activeEnvironmentId];
    const canMove =
      state.screen === 'PLAYING' &&
      !state.paused &&
      !state.activeTerminal &&
      !state.academicMode &&
      state.mode !== 'TRAINING' &&
      !state.missionCompleteData &&
      !state.showSettings &&
      !state.showMissionSelect;

    const keys = keysRef.current;
    let moveForward = 0;
    let moveRight = 0;
    if (canMove) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;
      // Blend virtual touch joystick cleanly alongside keyboard input
      if (Math.abs(mobileInput.moveY) > 0.06) moveForward += mobileInput.moveY;
      if (Math.abs(mobileInput.moveX) > 0.06) moveRight += mobileInput.moveX;
    }

    // Consume right-side multi-touch camera drag deltas smoothly
    if (canMove && (mobileInput.lookDeltaX !== 0 || mobileInput.lookDeltaY !== 0)) {
      const touchSens = 0.0048;
      cameraYawRef.current -= mobileInput.lookDeltaX * touchSens;
      cameraPitchRef.current = Math.max(
        CAMERA_MIN_PITCH,
        Math.min(CAMERA_MAX_PITCH, cameraPitchRef.current + mobileInput.lookDeltaY * touchSens),
      );
      mobileInput.lookDeltaX = 0;
      mobileInput.lookDeltaY = 0;
    }

    const crouching = crouchRef.current;
    const sprinting = !crouching && (keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileInput.sprint);
    const maxSpeed = crouching ? 1.85 : sprinting ? 6.2 : 3.2;

    const camYaw = cameraYawRef.current;
    forwardVec.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    rightVec.set(Math.cos(camYaw), 0, -Math.sin(camYaw));

    moveVec.set(0, 0, 0);
    moveVec.addScaledVector(forwardVec, moveForward);
    moveVec.addScaledVector(rightVec, moveRight);

    const prevX = posRef.current.x;
    const prevZ = posRef.current.z;

    let targetVx = 0;
    let targetVz = 0;
    if (moveVec.lengthSq() > 0.001) {
      moveVec.normalize();
      targetVx = moveVec.x * maxSpeed;
      targetVz = moveVec.z * maxSpeed;
    }
    const accel = moveVec.lengthSq() > 0.001 ? 14 : 16;
    const alpha = 1 - Math.exp(-accel * dt);
    currentVelRef.current.x += (targetVx - currentVelRef.current.x) * alpha;
    currentVelRef.current.y += (targetVz - currentVelRef.current.y) * alpha;

    const vx = currentVelRef.current.x;
    const vz = currentVelRef.current.y;
    if (Math.hypot(vx, vz) > 0.02) {
      posRef.current.x += vx * dt;
      posRef.current.z += vz * dt;
      const targetFacing = Math.atan2(vx, vz);
      characterYawRef.current += shortestAngleDiff(characterYawRef.current, targetFacing) * (1 - Math.exp(-12 * dt));
    }

    // Center structure & terminal pedestal colliders
    const colliders: { x: number; z: number; radius: number }[] = [];
    if (env.centerCollider) colliders.push(env.centerCollider);
    env.stationCoords.forEach((p) => colliders.push({ x: p.x, z: p.z, radius: 0.72 }));
    colliders.push({ x: env.briefingCoords.x, z: env.briefingCoords.z, radius: 0.65 });
    colliders.push({ x: env.resourceCoords.x, z: env.resourceCoords.z, radius: 0.65 });
    colliders.push({ x: env.securityCoords.x, z: env.securityCoords.z, radius: 0.65 });

    for (const c of colliders) {
      const dx = posRef.current.x - c.x;
      const dz = posRef.current.z - c.z;
      const dist = Math.hypot(dx, dz);
      const minDist = c.radius + PLAYER_RADIUS;
      if (dist < minDist) {
        if (dist > 0.0001) {
          const push = minDist - dist;
          posRef.current.x += (dx / dist) * push;
          posRef.current.z += (dz / dist) * push;
        } else {
          posRef.current.z += minDist;
        }
      }
    }

    // Oriented-box (OBB) collision against solid Blender desks & monoliths
    if (env.propColliders) {
      for (const box of env.propColliders) {
        const cos = Math.cos(box.rotZ);
        const sin = Math.sin(box.rotZ);
        const dx = posRef.current.x - box.x;
        const dz = posRef.current.z - box.z;
        // Transform player offset into desk local frame (Blender X, Blender Y mapped from Three.js -Z)
        const lx = dx * cos - dz * sin;
        const ly = -dx * sin - dz * cos;
        const cx = Math.max(-box.hx, Math.min(box.hx, lx));
        const cy = Math.max(-box.hz, Math.min(box.hz, ly));
        const rx = lx - cx;
        const ry = ly - cy;
        const dist = Math.hypot(rx, ry);
        if (dist < PLAYER_RADIUS) {
          let pushLx = 0;
          let pushLy = 0;
          if (dist > 0.0001) {
            const push = PLAYER_RADIUS - dist;
            pushLx = (rx / dist) * push;
            pushLy = (ry / dist) * push;
          } else {
            // Inside box interior: push out along nearest face
            const penX = box.hx - Math.abs(lx) + PLAYER_RADIUS;
            const penY = box.hz - Math.abs(ly) + PLAYER_RADIUS;
            if (penX < penY) {
              pushLx = (lx >= 0 ? 1 : -1) * penX;
            } else {
              pushLy = (ly >= 0 ? 1 : -1) * penY;
            }
          }
          // Inverse-transform local push vector back to Three.js world (X, Z)
          posRef.current.x += pushLx * cos - pushLy * sin;
          posRef.current.z += -pushLx * sin - pushLy * cos;
        }
      }
    }

    // Clamp strictly inside the active Blender room's walkable floor bounds
    posRef.current.x = Math.max(env.bounds.minX, Math.min(env.bounds.maxX, posRef.current.x));
    posRef.current.z = Math.max(env.bounds.minZ, Math.min(env.bounds.maxZ, posRef.current.z));

    // Align Alex's feet accurately to raised Blender floor tiers/dais/walkways (zero boot clipping!)
    const targetGroundY = env.getFloorHeight ? env.getFloorHeight(posRef.current.x, posRef.current.z) : 0;
    posRef.current.y += (targetGroundY - posRef.current.y) * (1 - Math.exp(-22 * dt));

    // Velocity-driven animation state
    const actualSpeed = dt > 0.0001 ? Math.hypot(posRef.current.x - prevX, posRef.current.z - prevZ) / dt : 0;
    velocityRef.current = actualSpeed;
    const moving = actualSpeed > 0.15;
    animationStateRef.current = selectMovementAnimationState(actualSpeed, sprinting, Boolean(state.activeTerminal));

    // Procedural cadence-synced footsteps
    if (moving && canMove) {
      stepTimerRef.current += dt;
      const interval = crouching ? 0.58 : sprinting ? 0.31 : 0.48;
      if (stepTimerRef.current >= interval) {
        stepTimerRef.current = 0;
        audioEngine.playFootstep(crouching ? 'crouch' : sprinting ? 'run' : 'walk');
      }
    } else {
      stepTimerRef.current = 0.25;
    }

    if (characterRef.current) {
      characterRef.current.position.set(posRef.current.x, posRef.current.y, posRef.current.z);
      characterRef.current.rotation.set(0, characterYawRef.current, 0);
      const targetScaleY = crouching ? 0.84 : 1.0;
      characterRef.current.scale.y += (targetScaleY - characterRef.current.scale.y) * 0.18;
    }

    // True AAA third-person over-the-shoulder follow camera: matches laptop 1:1 on desktop & mobile landscape;
    // gently pulls back on narrow portrait screens so the central dais & pedestals remain visible.
    const lookHeight = posRef.current.y + (crouching ? 0.96 : CAMERA_LOOK_HEIGHT);
    const camPitch = cameraPitchRef.current;
    const baseCamDist = env.defaultCamDistance ?? CAMERA_DISTANCE;
    const aspect = camera instanceof THREE.PerspectiveCamera ? camera.aspect : 1.6;
    const camDist = aspect < 1.0 ? Math.min(6.4, baseCamDist * (1.0 / Math.max(0.68, aspect))) : baseCamDist;
    const shoulder = aspect < 1.0 ? (env.shoulderOffset ?? 0.32) * 0.45 : (env.shoulderOffset ?? 0.32);
    const horizDist = Math.cos(camPitch) * camDist;
    const cb = env.camBounds ?? {
      minX: env.bounds.minX - 0.5,
      maxX: env.bounds.maxX + 0.5,
      minZ: env.bounds.minZ - 0.5,
      maxZ: env.bounds.maxZ + 0.5,
    };
    const camX = Math.max(cb.minX, Math.min(cb.maxX, posRef.current.x + Math.sin(camYaw) * horizDist + Math.cos(camYaw) * shoulder));
    const camZ = Math.max(cb.minZ, Math.min(cb.maxZ, posRef.current.z + Math.cos(camYaw) * horizDist - Math.sin(camYaw) * shoulder));
    const camY = Math.max(1.18, Math.min(env.camMaxY ?? 4.8, lookHeight + 0.45 + Math.sin(camPitch) * camDist));

    desiredCamPos.set(camX, camY, camZ);
    lookTarget.set(
      posRef.current.x + forwardVec.x * 2.2 + rightVec.x * (shoulder * 0.4),
      lookHeight + 0.08 - Math.sin(camPitch) * 0.55,
      posRef.current.z + forwardVec.z * 2.2 + rightVec.z * (shoulder * 0.4),
    );
    camera.position.lerp(desiredCamPos, 1 - Math.exp(-10 * dt));
    camera.lookAt(lookTarget);

    if (camera instanceof THREE.PerspectiveCamera) {
      const narrowBoost = camera.aspect < 1.15 ? 10 : 0;
      const targetFov = (moving && sprinting ? 66 : 62) + narrowBoost;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * 0.12;
        camera.updateProjectionMatrix();
      }
    }

    // Proximity targeting against active room's servers & utility kiosks
    const mission = getMissionById(state.currentMissionId);
    const pendingReqProcess =
      state.mode === 'CAMPAIGN' &&
      (mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE')
        ? mission.requests?.[state.currentRequestIndex]?.processIndex ?? null
        : null;

    let bestTarget: NearbyInteractable | null = null;
    let bestScore = Infinity;

    const consider = (cand: NearbyInteractable, x: number, z: number, radius: number) => {
      const dx = x - posRef.current.x;
      const dz = z - posRef.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist > radius) return;
      const dot = (dx * forwardVec.x + dz * forwardVec.z) / Math.max(0.001, dist);
      const score = dist - dot * 1.1;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = cand;
      }
    };

    const pCount = state.systemState.allocation.length;
    for (let i = 0; i < pCount; i++) {
      const coords = env.stationCoords[i];
      if (!coords) continue;
      const label = state.systemState.processLabels[i] ?? `P${i}`;
      const meta = getProcessMeta(i, label);
      const hasAlert = pendingReqProcess === i;
      consider(
        {
          id: `server-${i}`,
          kind: 'SERVER',
          processIndex: i,
          label: `${label}: ${meta.name}`,
          promptText: hasAlert
            ? `RESPOND TO ${meta.name.toUpperCase()} REQUEST (${label})`
            : `ACCESS ${meta.name.toUpperCase()} (${label})`,
          color: hasAlert ? '#fbbf24' : meta.accentColor,
          hasAlert,
        },
        coords.x,
        coords.z,
        3.2,
      );
    }

    consider(
      {
        id: 'briefing-terminal',
        kind: 'BRIEFING',
        label: 'MISSION BRIEFING TERMINAL',
        promptText: 'OPEN MISSION BRIEFING & SECTOR SELECT',
        color: '#38bdf8',
      },
      env.briefingCoords.x,
      env.briefingCoords.z,
      2.9,
    );
    consider(
      {
        id: 'resource-monitor',
        kind: 'RESOURCE_MONITOR',
        label: 'BANKER 3D VISUALIZER & SANDBOX',
        promptText: 'OPEN BANKER 3D LAB & SANDBOX',
        color: '#10b981',
      },
      env.resourceCoords.x,
      env.resourceCoords.z,
      2.9,
    );
    consider(
      {
        id: 'security-console',
        kind: 'SECURITY_CONSOLE',
        label: 'ACADEMIC SECURITY CONSOLE',
        promptText: 'OPEN ACADEMIC TRANSPARENCY MODE',
        color: '#c084fc',
      },
      env.securityCoords.x,
      env.securityCoords.z,
      2.9,
    );

    // Physical airlock doorway portals to adjacent Blender sectors
    for (const portal of env.portals) {
      consider(
        {
          id: portal.id,
          kind: 'PORTAL',
          portalTargetEnv: portal.targetEnv,
          label: portal.label,
          promptText: `ENTER ${portal.label}`,
          color: portal.color,
        },
        portal.x,
        portal.z,
        2.8,
      );
    }

    const bestId = bestTarget ? (bestTarget as NearbyInteractable).id : null;
    if (bestId !== lastNearbyIdRef.current) {
      lastNearbyIdRef.current = bestId;
      state.setNearbyTarget(bestTarget);
    }

    const now = clock.getElapsedTime();
    if (now - lastPublishRef.current > 0.05) {
      lastPublishRef.current = now;
      state.setPlayerPose(posRef.current.x, posRef.current.z, camYaw);
    }

    // 1 Hz cooldown-gated stuck detector for non-spammy ATLAS guidance nudges
    const nowMs = Date.now();
    if (
      canMove &&
      state.mode === 'CAMPAIGN' &&
      state.autoHintsEnabled &&
      state.helpLevel !== 'CHALLENGE' &&
      nowMs - lastStuckCheckRef.current > 1000
    ) {
      lastStuckCheckRef.current = nowMs;
      const isMobile = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      const guidance = computeMissionGuidance({
        mission,
        env,
        systemState: state.systemState,
        workVector: state.workVector,
        finishFlags: state.finishFlags,
        inspectedProcessIndices: state.inspectedProcessIndices,
        currentRequestIndex: state.currentRequestIndex,
        playerX: posRef.current.x,
        playerZ: posRef.current.z,
        playerYaw: camYaw,
        helpLevel: state.helpLevel,
        isMobile,
      });
      const completedCount =
        mission.kind === 'INSPECT_SYSTEMS'
          ? state.inspectedProcessIndices.length
          : mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE'
            ? state.resolvedRequestIndices.length
            : state.finishFlags.filter(Boolean).length;
      const alert = evaluateStuckAssistance({
        tracker: stuckTrackerRef.current,
        nowMs,
        playerX: posRef.current.x,
        playerZ: posRef.current.z,
        completedCount,
        mistakeCount: state.missionMistakes,
        guidance,
        isMobile,
      });
      if (alert) {
        state.setAiMessage(alert.message, 'INFO');
        if (state.atlasVoiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(alert.message.replace(/^ATLAS:\s*/, ''));
          u.rate = 1.04;
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(u);
        }
      }
    }
  });

  return null;
};
