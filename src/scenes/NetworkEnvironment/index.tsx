import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  FACILITY_BOUNDARY_RADIUS,
  getServerCoords,
  UTILITY_TERMINALS,
} from '../worldLayout';
import { EnergyTransfer } from '../../game/store';

interface NetworkEnvironmentProps {
  processCount: number;
  stationColors: string[];
  finishFlags: boolean[];
  selectedIndex: number;
  nearbyId: string | null;
  globalAlertState: 'NORMAL' | 'SAFE' | 'UNSAFE';
  energyTransfers: EnergyTransfer[];
  showUtilityLabels: boolean;
}

const ALERT_COLORS = {
  NORMAL: '#22d3ee',
  SAFE: '#10b981',
  UNSAFE: '#ef4444',
};

const RESOURCE_ORB_COLORS = ['#38bdf8', '#c084fc', '#34d399', '#fbbf24', '#f43f5e'];

const EnergyTransferBurst: React.FC<{
  transfer: EnergyTransfer;
  targetX: number;
  targetZ: number;
}> = ({ transfer, targetX, targetZ }) => {
  const groupRef = useRef<THREE.Group>(null);
  const orbsRef = useRef<(THREE.Mesh | null)[]>([]);

  const orbs = useMemo(() => {
    const list: { color: string; offset: number; arcLift: number }[] = [];
    transfer.counts.forEach((count, resIdx) => {
      const capped = Math.min(4, Math.max(0, count));
      for (let k = 0; k < capped; k++) {
        list.push({
          color: RESOURCE_ORB_COLORS[resIdx % RESOURCE_ORB_COLORS.length],
          offset: (list.length * 0.085) % 0.45,
          arcLift: 1.5 + resIdx * 0.45 + (k % 2) * 0.25,
        });
      }
    });
    if (list.length === 0) {
      list.push({ color: '#22d3ee', offset: 0, arcLift: 1.8 });
    }
    return list;
  }, [transfer.counts]);

  const start = useMemo(
    () =>
      transfer.direction === 'TO_SERVER'
        ? new THREE.Vector3(0, 2.5, 0)
        : new THREE.Vector3(targetX, 1.9, targetZ),
    [transfer.direction, targetX, targetZ],
  );
  const end = useMemo(
    () =>
      transfer.direction === 'TO_SERVER'
        ? new THREE.Vector3(targetX, 1.9, targetZ)
        : new THREE.Vector3(0, 2.5, 0),
    [transfer.direction, targetX, targetZ],
  );

  useFrame(() => {
    const ageSec = (Date.now() - transfer.createdAt) / 1000;
    const duration = 1.65;
    orbs.forEach((orb, idx) => {
      const mesh = orbsRef.current[idx];
      if (!mesh) return;
      const raw = (ageSec - orb.offset) / duration;
      if (raw < 0 || raw > 1) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const t = raw * raw * (3 - 2 * raw); // smoothstep
      mesh.position.lerpVectors(start, end, t);
      mesh.position.y += Math.sin(t * Math.PI) * orb.arcLift;
      const scale = 1 - Math.abs(t - 0.5) * 0.55;
      mesh.scale.setScalar(scale);
    });
  });

  return (
    <group ref={groupRef}>
      {orbs.map((orb, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            orbsRef.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[0.2, 0]} />
          <meshBasicMaterial color={orb.color} />
        </mesh>
      ))}
    </group>
  );
};

const FloorConduit: React.FC<{
  targetX: number;
  targetZ: number;
  color: string;
  isFinished: boolean;
}> = ({ targetX, targetZ, color, isFinished }) => {
  const pulseRef = useRef<THREE.Mesh>(null);
  const curve = useMemo(
    () =>
      new THREE.LineCurve3(
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(targetX, 0.04, targetZ),
      ),
    [targetX, targetZ],
  );
  const length = Math.hypot(targetX, targetZ);
  const angle = Math.atan2(targetX, targetZ);

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    const t = (clock.getElapsedTime() * 0.35 + angle) % 1;
    pulseRef.current.position.copy(curve.getPointAt(t));
  });

  const activeColor = isFinished ? '#10b981' : color;

  return (
    <group>
      <mesh position={[targetX / 2, 0.025, targetZ / 2]} rotation={[0, angle, 0]}>
        <boxGeometry args={[0.24, 0.025, length]} />
        <meshBasicMaterial color={activeColor} transparent opacity={0.42} />
      </mesh>
      <mesh ref={pulseRef}>
        <boxGeometry args={[0.32, 0.055, 0.55]} />
        <meshBasicMaterial color="#e0f2fe" />
      </mesh>
    </group>
  );
};

const UtilityTerminalMesh: React.FC<{
  id: string;
  label: string;
  subLabel: string;
  color: string;
  x: number;
  z: number;
  highlighted: boolean;
  showLabel: boolean;
}> = ({ label, subLabel, color, x, z, highlighted, showLabel }) => {
  const screenRef = useRef<THREE.Mesh>(null);
  const yawToCenter = Math.atan2(-x, -z);

  useFrame(({ clock }) => {
    if (screenRef.current) {
      const mat = screenRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = (highlighted ? 0.95 : 0.48) + Math.sin(clock.getElapsedTime() * 3) * 0.1;
    }
  });

  return (
    <group position={[x, 0, z]} rotation={[0, yawToCenter, 0]}>
      {/* Base */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.45, 1.1, 0.65]} />
        <meshStandardMaterial color="#0b1a34" metalness={0.84} roughness={0.28} />
      </mesh>
      {/* Angled console lip */}
      <mesh position={[0, 1.16, 0.12]} rotation={[-0.45, 0, 0]}>
        <boxGeometry args={[1.38, 0.12, 0.58]} />
        <meshStandardMaterial color="#102548" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* Floating hologram display */}
      <mesh ref={screenRef} position={[0, 1.78, -0.05]}>
        <boxGeometry args={[1.65, 0.88, 0.05]} />
        <meshStandardMaterial
          color="#04182e"
          emissive={color}
          emissiveIntensity={0.5}
          transparent
          opacity={0.86}
        />
      </mesh>
      {/* Floor interaction halo */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.25, highlighted ? 1.5 : 1.38, 28]} />
        <meshBasicMaterial color={color} transparent opacity={highlighted ? 0.92 : 0.38} side={THREE.DoubleSide} />
      </mesh>
      {showLabel && (
        <Html position={[0, 2.55, 0]} center distanceFactor={10} zIndexRange={[5, 0]}>
          <div
            style={{
              background: highlighted ? 'rgba(8,28,58,0.94)' : 'rgba(4,12,28,0.78)',
              border: `1px solid ${color}`,
              borderRadius: '5px',
              padding: '3px 8px',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '9px',
              letterSpacing: '0.06em',
              color: '#f0f9ff',
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontWeight: 700, color }}>{label}</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '8px', color: '#bae6fd' }}>
              {highlighted ? '[E] INTERACT' : subLabel}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};

export const NetworkEnvironment: React.FC<NetworkEnvironmentProps> = ({
  processCount,
  stationColors,
  finishFlags,
  nearbyId,
  globalAlertState,
  energyTransfers,
  showUtilityLabels,
}) => {
  const globeGroupRef = useRef<THREE.Group>(null);
  const aiHoloRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const alertHex = ALERT_COLORS[globalAlertState];

  // Perimeter Control Room wall segments (16-sided hub with 4 open corridor portals!)
  const CONTROL_ROOM_RADIUS = 12.6;
  const wallPanels = useMemo(() => {
    const count = 16;
    const r = CONTROL_ROOM_RADIUS;
    const segWidth = (2 * Math.PI * r) / count + 0.15;
    // Skip cardinal segments (0=East NOC, 4=South Checkpoint, 8=West Maintenance, 12=North Server Hall)
    const portalIndices = new Set([0, 4, 8, 12]);
    return Array.from({ length: count }, (_, i) => {
      if (portalIndices.has(i)) return null;
      const a = (i / count) * Math.PI * 2;
      return {
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        rotY: -a + Math.PI / 2,
        width: segWidth,
        hasScreen: i % 2 === 0,
      };
    }).filter((p): p is NonNullable<typeof p> => p !== null);
  }, []);

  const particleGeometry = useMemo(() => {
    const count = 340;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 3.2 + Math.random() * 12;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = 0.8 + Math.random() * 6.5;
      positions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (globeGroupRef.current) {
      globeGroupRef.current.rotation.y += delta * 0.25;
      globeGroupRef.current.position.y = 2.4 + Math.sin(t * 1.1) * 0.08;
    }
    if (aiHoloRef.current) {
      aiHoloRef.current.rotation.y -= delta * 0.5;
      aiHoloRef.current.position.y = 4.55 + Math.sin(t * 1.8) * 0.14;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.35;
      ring1Ref.current.rotation.x = Math.PI / 2 + Math.sin(t * 0.5) * 0.14;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y = -t * 0.55;
      ring2Ref.current.rotation.x = 0.6;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.015;
    }
  });

  const activeTransfers = energyTransfers.filter((tr) => Date.now() - tr.createdAt < 2500);

  return (
    <group>
      {/* Main Control Room Reflective Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[14.2, 48]} />
        <meshStandardMaterial color="#040b18" metalness={0.8} roughness={0.34} />
      </mesh>
      <gridHelper args={[28, 28, '#0ea5e9', '#0f2544']} position={[0, 0.005, 0]} />

      {/* Tactical Concentric Floor Rings */}
      {[3.8, 7.6, 11.4].map((radius, idx) => (
        <mesh key={radius} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
          <ringGeometry args={[radius - 0.04, radius + 0.04, 64]} />
          <meshBasicMaterial
            color={idx === 0 || idx === 3 ? alertHex : '#1d4ed8'}
            transparent
            opacity={idx === 0 ? 0.65 : 0.28}
          />
        </mesh>
      ))}

      {/* Enclosed Futuristic Bunker Perimeter Walls */}
      {wallPanels.map((p, idx) => (
        <group key={idx} position={[p.x, 0, p.z]} rotation={[0, p.rotY, 0]}>
          {/* Main Armored Wall Panel */}
          <mesh position={[0, 4.1, 0]} receiveShadow>
            <boxGeometry args={[p.width, 8.2, 0.5]} />
            <meshStandardMaterial color="#061124" metalness={0.82} roughness={0.34} />
          </mesh>
          {/* Base Glowing Skirting Strip */}
          <mesh position={[0, 0.14, 0.28]}>
            <boxGeometry args={[p.width - 0.3, 0.12, 0.08]} />
            <meshBasicMaterial color={idx % 3 === 0 ? '#a855f7' : alertHex} transparent opacity={0.7} />
          </mesh>
          {/* Vertical Pillar Trim */}
          <mesh position={[p.width / 2 - 0.12, 4.1, 0.3]}>
            <boxGeometry args={[0.14, 8.0, 0.16]} />
            <meshBasicMaterial color={idx % 2 === 0 ? alertHex : '#1d4ed8'} transparent opacity={0.5} />
          </mesh>
          {/* Recessed Diagnostic Wall Display */}
          {p.hasScreen && (
            <mesh position={[0, 3.6, 0.28]}>
              <planeGeometry args={[p.width * 0.65, 2.4]} />
              <meshStandardMaterial
                color="#030d1f"
                emissive={idx % 4 === 0 ? alertHex : '#1d4ed8'}
                emissiveIntensity={0.22}
                roughness={0.2}
                metalness={0.7}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* Overhead Ceiling Ring Truss & Light Halo */}
      <mesh position={[0, 7.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[12.2, 0.28, 8, 32]} />
        <meshStandardMaterial color="#0a1830" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 7.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[8.2, 0.08, 8, 48]} />
        <meshBasicMaterial color={alertHex} />
      </mesh>
      <mesh position={[0, 7.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[13.6, 32]} />
        <meshStandardMaterial color="#020714" roughness={0.9} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>

      {/* CENTRAL COMMAND TABLE */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.55, 2.95, 0.5, 32]} />
          <meshStandardMaterial color="#0b1830" metalness={0.8} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.6, 0.05, 12, 48]} />
          <meshBasicMaterial color={alertHex} />
        </mesh>
        <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.0, 2.3, 0.56, 16]} />
          <meshStandardMaterial color="#0f2144" metalness={0.86} roughness={0.22} />
        </mesh>
        <mesh position={[0, 1.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.88, 32]} />
          <meshStandardMaterial
            color="#04243e"
            emissive={alertHex}
            emissiveIntensity={0.5}
            transparent
            opacity={0.78}
            metalness={0.9}
            roughness={0.1}
          />
        </mesh>
      </group>

      {/* HOLOGRAPHIC GLOBAL NETWORK GLOBE */}
      <group ref={globeGroupRef} position={[0, 2.4, 0]}>
        <mesh>
          <icosahedronGeometry args={[1.22, 1]} />
          <meshBasicMaterial color={alertHex} wireframe transparent opacity={0.42} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.98, 20, 20]} />
          <meshBasicMaterial
            color={globalAlertState === 'UNSAFE' ? '#7f1d1d' : '#082f49'}
            transparent
            opacity={0.34}
          />
        </mesh>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[1.65, 0.025, 8, 56]} />
          <meshBasicMaterial color={alertHex} transparent opacity={0.78} />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.92, 0.018, 8, 56]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.58} />
        </mesh>
      </group>

      {/* CENTRAL AI HOLOGRAM CORE (floating above globe) */}
      <group ref={aiHoloRef} position={[0, 4.55, 0]}>
        <mesh>
          <octahedronGeometry args={[0.48, 0]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.72, 0]} />
          <meshBasicMaterial color={alertHex} wireframe transparent opacity={0.7} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.95, 0.026, 8, 32]} />
          <meshBasicMaterial color={globalAlertState === 'UNSAFE' ? '#ef4444' : '#38bdf8'} />
        </mesh>
      </group>

      {/* Floor Energy Conduits connecting central core to every server bay */}
      {Array.from({ length: processCount }, (_, idx) => {
        const coords = getServerCoords(idx, processCount);
        return (
          <FloorConduit
            key={idx}
            targetX={coords.x}
            targetZ={coords.z}
            color={stationColors[idx] ?? '#38bdf8'}
            isFinished={Boolean(finishFlags[idx])}
          />
        );
      })}

      {/* 3 Walk-Up Facility Utility Terminals */}
      {UTILITY_TERMINALS.map((t) => (
        <UtilityTerminalMesh
          key={t.id}
          id={t.id}
          label={t.label}
          subLabel={t.subLabel}
          color={t.color}
          x={t.x}
          z={t.z}
          highlighted={nearbyId === t.id}
          showLabel={showUtilityLabels}
        />
      ))}

      {/* Live Physical Resource Orb Transfers (CPU Blue, RAM Purple, BW Green) */}
      {activeTransfers.map((tr) => {
        const coords = getServerCoords(tr.processIndex, processCount);
        return (
          <EnergyTransferBurst
            key={tr.id}
            transfer={tr}
            targetX={coords.x}
            targetZ={coords.z}
          />
        );
      })}

      {/* Ambient floating data particles */}
      <points ref={particlesRef} geometry={particleGeometry}>
        <pointsMaterial color={alertHex} size={0.075} transparent opacity={0.5} sizeAttenuation />
      </points>
    </group>
  );
};
