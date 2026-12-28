import React, { Component, ErrorInfo, ReactNode, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BlenderWorld } from '../BlenderWorld';
import { PlayerController } from '../PlayerController';
import { PlayerCharacter } from '../../components/PlayerCharacter';
import { GRAPHICS_PRESETS } from '../graphicsConfig';
import { ENVIRONMENTS } from '../environmentRegistry';
import type { CharacterAnimationState } from '../../components/PlayerCharacter/animationController';
import { getProcessMeta } from '../../algorithms/bankersAlgorithm';
import { useGameStore } from '../../game/store';
import { getMissionById } from '../../game/CampaignManager';
import { computeMissionGuidance } from '../../game/guidanceEngine';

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

// Keeps renderer toneMappingExposure synced cleanly when switching environments or graphics tiers
const ToneMappingSync: React.FC<{ exposure: number }> = ({ exposure }) => {
  const { gl } = useThree();
  useEffect(() => {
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
  const characterRef = useRef<THREE.Group>(null);
  const animationStateRef = useRef<CharacterAnimationState>('idle');
  const velocityRef = useRef<number>(0);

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

  const gfx = GRAPHICS_PRESETS[graphicsTier];
  const isLowTier = graphicsTier === 'low';
  const envConfig = ENVIRONMENTS[activeEnvironmentId];
  const envLight = envConfig.lighting;

  // Mobile/low-tier lighting calibration prevents whiteout on unshadowed non-HDRI scenes.
  // Desktop balanced/high presets remain 100% untouched (multiplier = 1.0).
  const ambientIntensity = isLowTier ? envLight.ambientIntensity * 0.52 : envLight.ambientIntensity;
  const hemiIntensity = isLowTier ? envLight.hemiIntensity * 0.5 : envLight.hemiIntensity;
  const keyIntensity = isLowTier ? envLight.keyIntensity * 0.72 : envLight.keyIntensity;
  const rimIntensity = isLowTier ? 0.35 : 0.7;
  const accentIntensity = isLowTier ? envLight.accentIntensity * 0.45 : envLight.accentIntensity;
  const exposure = isLowTier ? Number((envLight.exposure * 0.78).toFixed(2)) : envLight.exposure;

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  if (!webglOk) return <FallbackTacticalMap />;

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
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          background: envLight.bgColor,
          zIndex: 0,
        }}
      >
        <Canvas
          shadows={gfx.shadowsEnabled}
          dpr={gfx.dpr}
          style={{ width: '100%', height: '100%', display: 'block' }}
          camera={{ position: [envConfig.spawn.x + 0.35, 2.05, envConfig.spawn.z + 4.1], fov: 62, near: 0.1, far: 140 }}
          gl={{
            antialias: graphicsTier !== 'low',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: exposure,
          }}
        >
          <ToneMappingSync exposure={exposure} />
          <color attach="background" args={[envLight.bgColor]} />
          <fog attach="fog" args={[envLight.fogColor, envLight.fogNear, envLight.fogFar]} />

          {/* Architectural Environment Lighting (calibrated on low/mobile; unchanged on desktop balanced/high) */}
          <ambientLight intensity={ambientIntensity} color={envLight.ambientColor} />
          <hemisphereLight
            args={[envLight.hemiSky, envLight.hemiGround, hemiIntensity]}
          />
          <directionalLight
            position={[7, 14, 9]}
            intensity={keyIntensity}
            color={envLight.keyColor}
            castShadow={gfx.shadowsEnabled}
            shadow-mapSize-width={gfx.shadowMapSize}
            shadow-mapSize-height={gfx.shadowMapSize}
          />
          <directionalLight position={[-8, 9, -6]} intensity={rimIntensity} color={envLight.accentColor} />
          <pointLight position={[0, 5.2, 0]} color={envLight.accentColor} intensity={accentIntensity} distance={22} />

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
            useHdri={graphicsTier !== 'low'}
            lowPowerLighting={isLowTier}
            waypointTarget={
              guidance?.target
                ? { x: guidance.target.x, z: guidance.target.z, color: guidance.target.color }
                : null
            }
            playerX={playerX}
            playerZ={playerZ}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
};
