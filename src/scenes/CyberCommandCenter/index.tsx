import React, { Component, ErrorInfo, lazy, ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BlenderWorld } from '../BlenderWorld';
import { PlayerController } from '../PlayerController';
import { PlayerCharacter } from '../../components/PlayerCharacter';
import { GRAPHICS_PRESETS } from '../graphicsConfig';
import { ENVIRONMENTS } from '../environmentRegistry';
import { PostEffects } from '../PostEffects';

const isDevBuild = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
const DevPerfMonitor = isDevBuild
  ? lazy(() => import('r3f-perf').then((m) => ({ default: m.Perf })))
  : null;
import type { CharacterAnimationState } from '../../components/PlayerCharacter/animationController';
import { getProcessMeta } from '../../algorithms/bankersAlgorithm';
import { useGameStore } from '../../game/store';
import { getMissionById } from '../../game/CampaignManager';
import { computeMissionGuidance } from '../../game/guidanceEngine';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // fallback gracefully
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

// Keeps renderer toneMappingExposure and color space synced cleanly across environments & tiers
const ToneMappingSync: React.FC<{ exposure: number }> = ({ exposure }) => {
  const { gl } = useThree();
  useEffect(() => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
  return null;
};

// Smooth architectural orbit during Title/Intro screen showcasing the real Blender environment
const IntroCameraOrbit: React.FC = () => {
  const { camera } = useThree();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    camera.position.set(
      Math.sin(t * 0.18) * 7.8,
      3.4 + Math.sin(t * 0.24) * 0.35,
      Math.cos(t * 0.18) * 7.8,
    );
    camera.lookAt(0, 1.8, -1.2);
  });
  return null;
};

// Lightweight 2D SVG Fallback if WebGL unavailable
const FallbackTacticalMap: React.FC = () => {
  const { systemState, finishFlags, activeEnvironmentId, openTerminal } = useGameStore();
  const cfg = ENVIRONMENTS[activeEnvironmentId];
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 50% 45%, #193052 0%, #0b1628 55%, #060e1c 100%)',
      }}
    >
      <svg viewBox="0 0 800 560" style={{ width: '100%', height: '100%', maxWidth: '1024px' }}>
        <text x="400" y="60" textAnchor="middle" fill="#e0f2fe" fontFamily="Orbitron" fontSize="16" fontWeight="700">
          {cfg.name.toUpperCase()}
        </text>
        {systemState.allocation.map((_, i) => {
          const c = cfg.stationCoords[i] ?? { x: (i - 2) * 3, z: 0 };
          const x = 400 + c.x * 32;
          const y = 300 + c.z * 26;
          const meta = getProcessMeta(i, systemState.processLabels[i]);
          const finished = finishFlags[i];
          return (
            <g key={i} onClick={() => openTerminal({ kind: 'SERVER', processIndex: i })} style={{ cursor: 'pointer' }}>
              <circle cx={x} cy={y} r="32" fill="#0d2244" stroke={finished ? '#10b981' : meta.accentColor} strokeWidth="2.5" />
              <text x={x} y={y - 2} textAnchor="middle" fill="#fff" fontFamily="Orbitron" fontSize="12" fontWeight="700">{meta.id}</text>
              <text x={x} y={y + 13} textAnchor="middle" fill={finished ? '#6ee7b7' : '#93c5fd'} fontFamily="JetBrains Mono" fontSize="9">
                {finished ? 'DONE' : meta.shortName}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const CyberCommandCenter: React.FC = () => {
  const [webglOk, setWebglOk] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const characterRef = useRef<THREE.Group>(null);
  const animationStateRef = useRef<CharacterAnimationState>('idle');
  const velocityRef = useRef<number>(0);
  const caps = useDeviceCapabilities();
  const isMobileDevice = caps.deviceClass === 'mobile';
  const isTouchDevice = caps.hasTouch;

  const screen = useGameStore((s) => s.screen);
  const mode = useGameStore((s) => s.mode);
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const currentRequestIndex = useGameStore((s) => s.currentRequestIndex);
  const systemState = useGameStore((s) => s.systemState);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const nearbyTarget = useGameStore((s) => s.nearbyTarget);
  const activeTerminal = useGameStore((s) => s.activeTerminal);
  const stationPulse = useGameStore((s) => s.stationPulse);
  const academicMode = useGameStore((s) => s.academicMode);
  const energyTransfers = useGameStore((s) => s.energyTransfers);
  const graphicsTier = useGameStore((s) => s.graphicsTier);
  const activeEnvironmentId = useGameStore((s) => s.activeEnvironmentId);
  const inspectedProcessIndices = useGameStore((s) => s.inspectedProcessIndices);
  const workVector = useGameStore((s) => s.workVector);
  const playerX = useGameStore((s) => s.playerX);
  const playerZ = useGameStore((s) => s.playerZ);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const helpLevel = useGameStore((s) => s.helpLevel);

  // Never allow legacy saved 'high'/'balanced' presets to exhaust mobile GPU VRAM or blow out unshadowed rooms.
  const effectiveTier = isMobileDevice && graphicsTier === 'high' ? 'balanced' : graphicsTier;
  const gfx = GRAPHICS_PRESETS[effectiveTier];
  const isLowTier = effectiveTier === 'low' || isMobileDevice;
  const envConfig = ENVIRONMENTS[activeEnvironmentId];
  const envLight = envConfig.lighting;

  // Mobile/low-tier lighting calibration prevents whiteout while lifting dark walls & character contrast
  // across ALL 4 rooms (Ch.1–5). Desktop balanced/high presets remain 100% untouched (multiplier = 1.0).
  const ambientIntensity = isLowTier ? envLight.ambientIntensity * 0.72 : envLight.ambientIntensity;
  const hemiIntensity = isLowTier ? envLight.hemiIntensity * 0.68 : envLight.hemiIntensity;
  const keyIntensity = isLowTier ? envLight.keyIntensity * 0.78 : envLight.keyIntensity;
  const rimIntensity = isLowTier ? 0.48 : 0.7;
  const accentIntensity = isLowTier ? envLight.accentIntensity * 0.42 : envLight.accentIntensity;
  const exposure = isLowTier ? Number((envLight.exposure * 0.88).toFixed(2)) : envLight.exposure;
  const canvasDpr: [number, number] = isMobileDevice ? [1, 1.25] : gfx.dpr;
  const shadowsEnabled = isMobileDevice ? false : gfx.shadowsEnabled;
  const useHdri = !isMobileDevice && effectiveTier !== 'low';
  const showPerfMonitor =
    Boolean(DevPerfMonitor) &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('perf');
  const glCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
    return () => {
      glCleanupRef.current?.();
      glCleanupRef.current = null;
    };
  }, []);

  if (!webglOk) return <FallbackTacticalMap />;

  if (contextLost) {
    return (
      <div
        role="alert"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100dvh',
          background: 'radial-gradient(circle at 50% 45%, #11223b 0%, #060d1c 65%, #020611 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          zIndex: 5,
        }}
      >
        <div
          className="hud-panel-solid"
          style={{
            maxWidth: 380,
            width: '100%',
            borderRadius: '10px',
            padding: '1.25rem',
            textAlign: 'center',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.88rem', color: '#7dd3fc', marginBottom: '0.45rem' }}>
            3D ENGINE INTERRUPTED
          </div>
          <p style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.45, marginBottom: '0.9rem' }}>
            Android paused the WebGL graphics context to free memory. Tap below to restore the scene cleanly.
          </p>
          <button
            type="button"
            className="cyber-btn cyber-btn-primary"
            onClick={() => {
              setContextLost(false);
              setCanvasKey((k) => k + 1);
            }}
          >
            RESTORE 3D VIEW
          </button>
        </div>
      </div>
    );
  }

  const mission = getMissionById(currentMissionId);
  const pendingRequestIndex =
    screen === 'PLAYING' &&
    mode === 'CAMPAIGN' &&
    (mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE')
      ? mission.requests?.[currentRequestIndex]?.processIndex ?? null
      : null;

  const showWorldLabels =
    screen === 'PLAYING' && !academicMode && !activeTerminal && mode !== 'TRAINING';

  const guidance =
    mode === 'CAMPAIGN' && screen === 'PLAYING'
      ? computeMissionGuidance({
          mission,
          env: envConfig,
          systemState,
          workVector,
          finishFlags,
          inspectedProcessIndices,
          currentRequestIndex,
          playerX,
          playerZ,
          playerYaw,
          helpLevel,
          isMobile: false,
        })
      : null;

  return (
    <CanvasErrorBoundary fallback={<FallbackTacticalMap />}>
      <div
        className="viewport-fill"
        style={{
          position: 'fixed',
          inset: 0,
          background: envLight.bgColor,
          zIndex: 0,
        }}
      >
        <Canvas
          key={canvasKey}
          shadows={shadowsEnabled}
          dpr={canvasDpr}
          style={{ width: '100%', height: '100%', display: 'block', background: envLight.bgColor }}
          camera={{ position: [envConfig.spawn.x + 0.35, 2.05, envConfig.spawn.z + 4.1], fov: 62, near: 0.1, far: 140 }}
          gl={{
            antialias: !isMobileDevice && effectiveTier !== 'low',
            outputColorSpace: THREE.SRGBColorSpace,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: exposure,
            powerPreference: isMobileDevice ? 'default' : 'high-performance',
            failIfMajorPerformanceCaveat: false,
          }}
          onCreated={({ gl }) => {
            glCleanupRef.current?.();
            const dom = gl.domElement;
            const handleLost = (event: Event) => {
              event.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
            };
            dom.addEventListener('webglcontextlost', handleLost, false);
            dom.addEventListener('webglcontextrestored', handleRestored, false);
            glCleanupRef.current = () => {
              dom.removeEventListener('webglcontextlost', handleLost);
              dom.removeEventListener('webglcontextrestored', handleRestored);
            };
          }}
        >
          <ToneMappingSync exposure={exposure} />
          <color attach="background" args={[envLight.bgColor]} />
          <fog attach="fog" args={[envLight.fogColor, envLight.fogNear, envLight.fogFar]} />

          {/* Architectural Environment Lighting (calibrated per room; mobile whiteout fixes preserved) */}
          <ambientLight intensity={ambientIntensity} color={envLight.ambientColor} />
          <hemisphereLight
            args={[envLight.hemiSky, envLight.hemiGround, hemiIntensity]}
          />
          <directionalLight
            position={envLight.keyPosition ?? [7, 14, 9]}
            intensity={keyIntensity}
            color={envLight.keyColor}
            castShadow={shadowsEnabled}
            shadow-mapSize-width={gfx.shadowMapSize}
            shadow-mapSize-height={gfx.shadowMapSize}
            shadow-camera-left={-13}
            shadow-camera-right={13}
            shadow-camera-top={13}
            shadow-camera-bottom={-13}
            shadow-camera-near={2}
            shadow-camera-far={38}
            shadow-bias={-0.0004}
            shadow-normalBias={0.035}
            shadow-radius={3}
          />
          <directionalLight
            position={envLight.rimPosition ?? [-8, 9, -6]}
            intensity={rimIntensity}
            color={envLight.rimColor ?? envLight.accentColor}
          />
          <pointLight position={[0, 5.2, 0]} color={envLight.accentColor} intensity={accentIntensity} distance={22} decay={1.6} />
          {/* Secondary atmospheric color-contrast fill (desktop balanced/high only to keep mobile GPU lean) */}
          {!isLowTier && envLight.secondaryAccentColor && envLight.secondaryAccentIntensity ? (
            <pointLight
              position={[0, 2.8, -5.8]}
              color={envLight.secondaryAccentColor}
              intensity={envLight.secondaryAccentIntensity}
              distance={18}
              decay={1.8}
            />
          ) : null}

          {/* Playable Mixamo 3D Character (ALEX.fbx) + Idle / Walk / Run AnimationMixer */}
          <PlayerCharacter
            groupRef={characterRef}
            animationStateRef={animationStateRef}
            velocityRef={velocityRef}
            position={[
              envConfig.spawn.x,
              envConfig.getFloorHeight ? envConfig.getFloorHeight(envConfig.spawn.x, envConfig.spawn.z) : 0,
              envConfig.spawn.z,
            ]}
            rotationY={Math.PI}
            targetHeight={1.85}
            lowPowerLighting={isLowTier}
            castShadows={shadowsEnabled}
          />

          {screen === 'INTRO' ? (
            <IntroCameraOrbit />
          ) : (
            <PlayerController
              active={screen === 'PLAYING'}
              characterRef={characterRef}
              animationStateRef={animationStateRef}
              velocityRef={velocityRef}
            />
          )}

          {/* Real Blender-Authored GLB World + Interactive Banker's Algorithm Beacons */}
          <BlenderWorld
            environmentId={activeEnvironmentId}
            processLabels={systemState.processLabels}
            need={systemState.need}
            finishFlags={finishFlags}
            nearbyId={nearbyTarget?.id ?? null}
            pendingRequestIndex={pendingRequestIndex}
            pulse={stationPulse}
            energyTransfers={energyTransfers}
            showLabels={showWorldLabels}
            useHdri={useHdri}
            lowPowerLighting={isLowTier}
            isTouchDevice={isTouchDevice}
            waypointTarget={
              guidance?.target
                ? { x: guidance.target.x, z: guidance.target.z, color: guidance.target.color }
                : null
            }
            playerX={playerX}
            playerZ={playerZ}
          />

          {/* Tier-adaptive post-processing (desktop balanced/high only; null on low/mobile) */}
          <PostEffects tier={effectiveTier} disabled={isMobileDevice} />

          {/* Optional dev-only live profiler (?perf=1 in dev mode; zero production UI) */}
          {showPerfMonitor && DevPerfMonitor && (
            <Suspense fallback={null}>
              <DevPerfMonitor position="bottom-left" />
            </Suspense>
          )}
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
};
