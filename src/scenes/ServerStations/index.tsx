import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getProcessMeta, Vector } from '../../algorithms/bankersAlgorithm';
import { getServerCoords } from '../worldLayout';
import { StationPulse } from '../../game/store';

interface StationNodeProps {
  index: number;
  label: string;
  x: number;
  z: number;
  allocation: Vector;
  max: Vector;
  need: Vector;
  isNearby: boolean;
  isFinished: boolean;
  hasPendingRequest: boolean;
  pulse: StationPulse | null;
  showLabels: boolean;
}

const StationArchitecture: React.FC<{
  index: number;
  color: string;
  accent: string;
  isFinished: boolean;
}> = ({ index, color, accent, isFinished }) => {
  const spinRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const displayColor = isFinished ? '#10b981' : color;
  const displayAccent = isFinished ? '#6ee7b7' : accent;

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (spinRef.current) {
      spinRef.current.rotation.y += delta * (index === 3 ? 1.15 : 0.45);
    }
    if (pulseRef.current) {
      const s = 1 + Math.sin(t * 3 + index) * 0.08;
      pulseRef.current.scale.set(s, s, s);
    }
  });

  // P0: Authentication Server
  if (index === 0) {
    return (
      <group>
        <mesh position={[0, 1.45, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.85, 2.35, 8]} />
          <meshStandardMaterial color="#0c1c3b" metalness={0.82} roughness={0.26} />
        </mesh>
        {[0.85, 1.4, 1.95].map((y) => (
          <mesh key={y} position={[0, y, 0.66]}>
            <boxGeometry args={[0.52, 0.16, 0.14]} />
            <meshBasicMaterial color={displayAccent} />
          </mesh>
        ))}
        <group ref={spinRef} position={[0, 3.05, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.66, 0.05, 8, 24]} />
            <meshBasicMaterial color={displayAccent} />
          </mesh>
          <mesh ref={pulseRef}>
            <octahedronGeometry args={[0.3, 0]} />
            <meshBasicMaterial color={displayColor} />
          </mesh>
        </group>
      </group>
    );
  }

  // P1: Database Server
  if (index === 1) {
    return (
      <group>
        {[0.7, 1.32, 1.94].map((y, idx) => (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.88 - idx * 0.06, 0.92 - idx * 0.06, 0.44, 24]} />
              <meshStandardMaterial color="#0a2038" metalness={0.86} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.23, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.82 - idx * 0.06, 0.04, 8, 32]} />
              <meshBasicMaterial color={displayAccent} />
            </mesh>
          </group>
        ))}
        <mesh ref={pulseRef} position={[0, 2.75, 0]}>
          <cylinderGeometry args={[0.25, 0.25, 0.62, 16]} />
          <meshBasicMaterial color={displayColor} transparent opacity={0.88} />
        </mesh>
        <group ref={spinRef} position={[0, 2.8, 0]}>
          <mesh>
            <torusGeometry args={[0.62, 0.032, 8, 24]} />
            <meshBasicMaterial color={displayAccent} />
          </mesh>
        </group>
      </group>
    );
  }

  // P2: Firewall Server
  if (index === 2) {
    return (
      <group>
        <mesh position={[0, 1.5, 0]} castShadow>
          <boxGeometry args={[1.38, 2.4, 0.85]} />
          <meshStandardMaterial color="#230d16" metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.55, 0.5]}>
          <boxGeometry args={[1.1, 1.95, 0.06]} />
          <meshBasicMaterial color={displayColor} transparent opacity={0.55} />
        </mesh>
        {[-0.8, 0.8].map((x) => (
          <mesh key={x} position={[x, 1.48, 0]} castShadow>
            <boxGeometry args={[0.18, 2.1, 0.52]} />
            <meshStandardMaterial color="#1a1224" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <group ref={spinRef} position={[0, 3.15, 0]}>
          <mesh ref={pulseRef} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.48, 0.48, 0.16]} />
            <meshBasicMaterial color={displayAccent} />
          </mesh>
        </group>
      </group>
    );
  }

  // P3: Network Monitoring Server
  if (index === 3) {
    return (
      <group>
        <mesh position={[0, 1.45, 0]} castShadow>
          <cylinderGeometry args={[0.44, 0.78, 2.3, 6]} />
          <meshStandardMaterial color="#1c1233" metalness={0.84} roughness={0.24} />
        </mesh>
        <group ref={spinRef} position={[0, 2.9, 0]}>
          <mesh rotation={[Math.PI / 2.6, 0, 0]}>
            <torusGeometry args={[0.85, 0.04, 8, 28]} />
            <meshBasicMaterial color={displayAccent} />
          </mesh>
          <mesh position={[0.85, 0, 0]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[-0.85, 0, 0]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshBasicMaterial color={displayColor} />
          </mesh>
        </group>
        <mesh ref={pulseRef} position={[0, 2.9, 0]}>
          <icosahedronGeometry args={[0.28, 0]} />
          <meshBasicMaterial color={displayColor} wireframe />
        </mesh>
      </group>
    );
  }

  // P4: Backup & Recovery Server
  if (index === 4) {
    return (
      <group>
        {[-0.44, 0.44].map((x) => (
          <mesh key={x} position={[x, 1.42, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.4, 2.18, 16]} />
            <meshStandardMaterial color="#0b2421" metalness={0.84} roughness={0.24} />
          </mesh>
        ))}
        {[0.58, 2.45].map((y) => (
          <mesh key={y} position={[0, y, 0]} castShadow>
            <boxGeometry args={[1.45, 0.24, 0.8]} />
            <meshStandardMaterial color="#102e2a" metalness={0.86} roughness={0.22} />
          </mesh>
        ))}
        <mesh ref={pulseRef} position={[0, 1.5, 0]}>
          <capsuleGeometry args={[0.24, 0.96, 8, 16]} />
          <meshBasicMaterial color={displayAccent} transparent opacity={0.9} />
        </mesh>
        <group ref={spinRef} position={[0, 3.05, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.58, 0.036, 8, 24]} />
            <meshBasicMaterial color={displayColor} />
          </mesh>
        </group>
      </group>
    );
  }

  // Dynamic Free Play stations (P5+)
  return (
    <group>
      <mesh position={[0, 1.38, 0]} castShadow>
        <cylinderGeometry args={[0.52, 0.72, 2.15, 6]} />
        <meshStandardMaterial color="#13223b" metalness={0.8} roughness={0.3} />
      </mesh>
      <group ref={spinRef} position={[0, 2.85, 0]}>
        <mesh ref={pulseRef}>
          <octahedronGeometry args={[0.34, 0]} />
          <meshBasicMaterial color={displayAccent} wireframe />
        </mesh>
      </group>
    </group>
  );
};

const ServerStation: React.FC<StationNodeProps> = ({
  index,
  label,
  x,
  z,
  allocation,
  max,
  need,
  isNearby,
  isFinished,
  hasPendingRequest,
  pulse,
  showLabels,
}) => {
  const ringRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const meta = getProcessMeta(index, label);

  const isPulsingNow = pulse && pulse.processIndex === index && Date.now() - pulse.ts < 1400;
  const pulseColor =
    isPulsingNow && pulse
      ? pulse.kind === 'DENIED'
        ? '#ef4444'
        : pulse.kind === 'COMPLETE' || pulse.kind === 'SAFE'
          ? '#10b981'
          : '#22d3ee'
      : null;

  const faceCenterAngle = Math.atan2(-x, -z);
  const totalMax = max.reduce((a, b) => a + b, 0) || 1;
  const totalAlloc = allocation.reduce((a, b) => a + b, 0);
  const allocRatio = Math.min(1, totalAlloc / totalMax);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const s = isNearby ? 1.15 + Math.sin(t * 5) * 0.05 : hasPendingRequest ? 1.08 + Math.sin(t * 4) * 0.08 : 1;
      ringRef.current.scale.set(s, s, 1);
    }
    if (beaconRef.current) {
      const mat = beaconRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.25 + Math.sin(t * 5) * 0.16;
    }
  });

  const ringColor = pulseColor
    ? pulseColor
    : hasPendingRequest
      ? '#fbbf24'
      : isFinished
        ? '#10b981'
        : isNearby
          ? '#ffffff'
          : meta.accentColor;

  return (
    <group position={[x, 0, z]} rotation={[0, faceCenterAngle, 0]}>
      {/* Raised physical bay pedestal */}
      <mesh position={[0, 0.16, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.45, 1.68, 0.32, 24]} />
        <meshStandardMaterial color="#09152c" metalness={0.86} roughness={0.28} />
      </mesh>

      {/* Floor interaction zone halo */}
      <mesh ref={ringRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.82, isNearby ? 2.15 : 1.98, 40]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={isNearby || hasPendingRequest || isPulsingNow ? 0.94 : 0.48}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Tall vertical amber request alert beacon column */}
      {hasPendingRequest && (
        <mesh ref={beaconRef} position={[0, 4.4, 0]}>
          <cylinderGeometry args={[0.25, 1.15, 7.6, 16, 1, true]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}

      {/* Physical front resource utilization gauge bar */}
      <group position={[0, 0.45, 1.48]}>
        <mesh>
          <boxGeometry args={[1.38, 0.12, 0.1]} />
          <meshBasicMaterial color="#0f2544" />
        </mesh>
        <mesh position={[-0.69 + allocRatio * 0.69, 0, 0.03]}>
          <boxGeometry args={[Math.max(0.05, allocRatio * 1.38), 0.1, 0.08]} />
          <meshBasicMaterial color={isFinished ? '#10b981' : meta.accentColor} />
        </mesh>
      </group>

      {/* Station point light */}
      <pointLight
        position={[0, 2.6, 1.0]}
        color={pulseColor ?? (hasPendingRequest ? '#fbbf24' : isFinished ? '#10b981' : meta.color)}
        intensity={isNearby || hasPendingRequest ? 4.2 : 2.1}
        distance={7.5}
      />

      {/* Station Architecture */}
      <StationArchitecture
        index={index}
        color={meta.color}
        accent={pulseColor ?? (hasPendingRequest ? '#fbbf24' : meta.accentColor)}
        isFinished={isFinished}
      />

      {/* Compact diegetic floating holographic status badge */}
      {showLabels && (
        <Html position={[0, 4.05, 0]} center distanceFactor={16} zIndexRange={[8, 0]}>
          <div
            style={{
              background: hasPendingRequest
                ? 'rgba(66, 32, 6, 0.92)'
                : isNearby
                  ? 'rgba(6, 30, 62, 0.95)'
                  : isFinished
                    ? 'rgba(5, 42, 32, 0.88)'
                    : 'rgba(4, 12, 28, 0.82)',
              border: `1.5px solid ${ringColor}`,
              borderRadius: '6px',
              padding: '4px 10px',
              color: '#f0f9ff',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '10px',
              letterSpacing: '0.07em',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              textAlign: 'center',
              boxShadow: isNearby || hasPendingRequest ? `0 0 18px ${ringColor}` : undefined,
            }}
          >
            <div style={{ fontWeight: 800, color: hasPendingRequest ? '#fde68a' : isFinished ? '#6ee7b7' : meta.accentColor }}>
              {hasPendingRequest ? '⚠ REQUEST · ' : ''}
              {label} · {meta.shortName}
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '9px', color: '#e2f1ff', marginTop: 1 }}>
              {isFinished ? 'COMPLETE ✓' : `NEED [${need.join(', ')}]`}
            </div>
            {isNearby && (
              <div style={{ fontFamily: 'Orbitron, sans-serif', fontSize: '8.5px', color: '#22d3ee', marginTop: 2, fontWeight: 700 }}>
                [E] ACCESS TERMINAL
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
};

interface ServerStationsProps {
  processLabels: string[];
  allocation: Vector[];
  max: Vector[];
  need: Vector[];
  finishFlags: boolean[];
  nearbyId: string | null;
  pendingRequestIndex: number | null;
  pulse: StationPulse | null;
  showLabels: boolean;
}

export const ServerStations: React.FC<ServerStationsProps> = ({
  processLabels,
  allocation,
  max,
  need,
  finishFlags,
  nearbyId,
  pendingRequestIndex,
  pulse,
  showLabels,
}) => {
  const n = processLabels.length;
  return (
    <group>
      {processLabels.map((lbl, idx) => {
        const coords = getServerCoords(idx, n);
        return (
          <ServerStation
            key={lbl}
            index={idx}
            label={lbl}
            x={coords.x}
            z={coords.z}
            allocation={allocation[idx] ?? []}
            max={max[idx] ?? []}
            need={need[idx] ?? []}
            isNearby={nearbyId === `server-${idx}`}
            isFinished={Boolean(finishFlags[idx])}
            hasPendingRequest={pendingRequestIndex === idx}
            pulse={pulse}
            showLabels={showLabels}
          />
        );
      })}
    </group>
  );
};
