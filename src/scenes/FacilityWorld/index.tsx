import React, { Component, ErrorInfo, ReactNode, Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  GENERATOR_COORDS,
  SECURITY_DOORS,
  SecurityDoorDef,
} from '../worldLayout';

class AssetErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error, _info: ErrorInfo) {
    console.warn('[FacilityWorld] Optional GLB asset failed to render:', err.message);
  }
  render() {
    return this.state.hasError ? (this.props.fallback ?? null) : this.props.children;
  }
}

/** Loads our Blender-authored Phase 3 modular server room (`server_room_v2.glb`) inside the Main Server Hall */
const ServerHallModel: React.FC = () => {
  const { scene } = useGLTF('/assets/environment/server-rooms/server_room_v2.glb');
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.receiveShadow = true;
        obj.castShadow = false; // keep shadow pass fast on 8 GB MacBook Air
      }
    });
    return c;
  }, [scene]);

  return (
    <primitive
      object={cloned}
      position={[0, 0.01, -15.6]}
      scale={[1.45, 1.15, 1.1]}
    />
  );
};

/** Loads our CC0 Poly Haven `portable_generator_1k.gltf` prop inside the Maintenance Area */
const GeneratorModel: React.FC<{ restored: boolean }> = ({ restored }) => {
  const { scene } = useGLTF('/assets/environment/props/portable_generator/portable_generator_1k.gltf');
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);

  const beaconRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (beaconRef.current) {
      const m = beaconRef.current.material as THREE.MeshBasicMaterial;
      m.opacity = restored ? 0.85 : 0.45 + Math.sin(clock.getElapsedTime() * 5) * 0.35;
    }
  });

  return (
    <group position={[GENERATOR_COORDS.x, 0, GENERATOR_COORDS.z]} rotation={[0, Math.PI * 0.5, 0]}>
      <primitive object={cloned} scale={[1.35, 1.35, 1.35]} />
      <mesh ref={beaconRef} position={[0, 1.55, 0]}>
        <octahedronGeometry args={[0.18, 0]} />
        <meshBasicMaterial color={restored ? '#10b981' : '#fbbf24'} transparent opacity={0.85} />
      </mesh>
      <pointLight
        position={[0, 2.0, 0]}
        color={restored ? '#10b981' : '#fbbf24'}
        intensity={restored ? 2.6 : 3.2}
        distance={7}
      />
    </group>
  );
};

/** Animated sliding Security Door with collision sync and glowing status frame */
const SlidingSecurityDoor: React.FC<{
  def: SecurityDoorDef;
  isOpen: boolean;
  isNearby: boolean;
  showLabels: boolean;
}> = ({ def, isOpen, isNearby, showLabels }) => {
  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);

  useFrame((_s, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetOffset = isOpen ? def.width * 0.46 : def.width * 0.24;
    if (leftRef.current && rightRef.current) {
      leftRef.current.position.x += (-targetOffset - leftRef.current.position.x) * (1 - Math.exp(-8 * dt));
      rightRef.current.position.x += (targetOffset - rightRef.current.position.x) * (1 - Math.exp(-8 * dt));
    }
  });

  const statusColor = isOpen ? '#10b981' : '#ef4444';

  return (
    <group position={[def.x, 0, def.z]}>
      {/* Frame pillars */}
      {[-def.width * 0.55, def.width * 0.55].map((x) => (
        <mesh key={x} position={[x, 1.9, 0]}>
          <boxGeometry args={[0.42, 3.8, 0.55]} />
          <meshStandardMaterial color="#0b172e" metalness={0.82} roughness={0.32} />
        </mesh>
      ))}
      {/* Top lintel & status light bar */}
      <mesh position={[0, 3.7, 0]}>
        <boxGeometry args={[def.width * 1.25, 0.42, 0.6]} />
        <meshStandardMaterial color="#0a162c" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 3.48, 0.31]}>
        <boxGeometry args={[def.width * 0.88, 0.08, 0.05]} />
        <meshBasicMaterial color={statusColor} />
      </mesh>
      <mesh position={[0, 3.48, -0.31]}>
        <boxGeometry args={[def.width * 0.88, 0.08, 0.05]} />
        <meshBasicMaterial color={statusColor} />
      </mesh>

      {/* Sliding door leaves */}
      <mesh ref={leftRef} position={[-def.width * 0.24, 1.72, 0]}>
        <boxGeometry args={[def.width * 0.48, 3.42, 0.22]} />
        <meshStandardMaterial color="#101f3b" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh ref={rightRef} position={[def.width * 0.24, 1.72, 0]}>
        <boxGeometry args={[def.width * 0.48, 3.42, 0.22]} />
        <meshStandardMaterial color="#101f3b" metalness={0.8} roughness={0.3} />
      </mesh>

      {showLabels && isNearby && (
        <Html position={[0, 2.75, 0]} center distanceFactor={10} zIndexRange={[5, 0]}>
          <div
            style={{
              background: 'rgba(4, 14, 30, 0.92)',
              border: `1px solid ${statusColor}`,
              borderRadius: '5px',
              padding: '3px 9px',
              color: '#f0f9ff',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '9px',
              whiteSpace: 'nowrap',
            }}
          >
            [E] {isOpen ? 'CLOSE' : 'OPEN'} {def.label}
          </div>
        </Html>
      )}
    </group>
  );
};

/** Instanced perimeter bollards for outdoor courtyard (minimal draw calls!) */
const OutdoorBollards: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const positions = useMemo<[number, number, number][]>(
    () => [
      [-6.5, 0.45, 21.8],
      [-3.5, 0.45, 21.8],
      [3.5, 0.45, 21.8],
      [6.5, 0.45, 21.8],
      [-8.5, 0.45, 19.2],
      [8.5, 0.45, 19.2],
      [-8.5, 0.45, 16.8],
      [8.5, 0.45, 16.8],
    ],
    [],
  );

  useMemo(() => {
    // populated via ref effect below
  }, []);

  React.useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    positions.forEach((p, idx) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, positions.length]}>
      <cylinderGeometry args={[0.14, 0.18, 0.9, 8]} />
      <meshStandardMaterial color="#0f223d" emissive="#22d3ee" emissiveIntensity={0.25} metalness={0.8} roughness={0.3} />
    </instancedMesh>
  );
};

interface FacilityWorldProps {
  unlockedDoorIds: string[];
  generatorRestored: boolean;
  nearbyId: string | null;
  showLabels: boolean;
}

/**
 * Connected 7-Zone Cyber-Defence Complex:
 *   - Outdoor Facility Courtyard (South)
 *   - Security Checkpoint + Door #1
 *   - Central Control Room (existing NetworkEnvironment core)
 *   - North Corridor + Door #2 -> Main Server Hall (server_room_v2.glb!)
 *   - West Corridor -> Maintenance Area (portable_generator_1k.gltf + P2!)
 *   - East Corridor -> Network Operations Center (telemetry desks + P3!)
 */
export const FacilityWorld: React.FC<FacilityWorldProps> = ({
  unlockedDoorIds,
  generatorRestored,
  nearbyId,
  showLabels,
}) => {
  const floorMat = { color: '#061020', metalness: 0.72, roughness: 0.42 };
  const wallMat = { color: '#071429', metalness: 0.78, roughness: 0.36 };

  return (
    <group name="ConnectedFacilityWorld">
      {/* === 1. NORTH CORRIDOR & MAIN SERVER HALL (hosts server_room_v2.glb!) === */}
      <mesh position={[0, -0.025, -14.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[11.2, 8.2]} />
        <meshStandardMaterial {...floorMat} />
      </mesh>
      {/* Corridor floor guidance strips */}
      {[-1.2, 1.2].map((x) => (
        <mesh key={x} position={[x, 0.015, -12.6]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.1, 4.4]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.55} />
        </mesh>
      ))}
      <AssetErrorBoundary>
        <Suspense fallback={null}>
          <ServerHallModel />
        </Suspense>
      </AssetErrorBoundary>

      {/* === 2. WEST CORRIDOR & MAINTENANCE AREA (hosts portable_generator_1k.gltf!) === */}
      <mesh position={[-16.2, -0.025, 0.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9.2, 11.4]} />
        <meshStandardMaterial color="#0b111c" metalness={0.62} roughness={0.52} />
      </mesh>
      {/* West corridor back & side containment walls */}
      <mesh position={[-20.6, 2.6, 0.1]}>
        <boxGeometry args={[0.45, 5.2, 11.6]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      <mesh position={[-16.2, 2.6, -5.6]}>
        <boxGeometry args={[9.2, 5.2, 0.45]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      <mesh position={[-16.2, 2.6, 5.8]}>
        <boxGeometry args={[9.2, 5.2, 0.45]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      {/* Industrial amber floor guide strip */}
      <mesh position={[-14.2, 0.018, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 0.14]} />
        <meshBasicMaterial color={generatorRestored ? '#10b981' : '#fbbf24'} transparent opacity={0.62} />
      </mesh>
      <AssetErrorBoundary>
        <Suspense fallback={null}>
          <GeneratorModel restored={generatorRestored} />
        </Suspense>
      </AssetErrorBoundary>
      {showLabels && (
        <Html position={[GENERATOR_COORDS.x, 2.3, GENERATOR_COORDS.z]} center distanceFactor={11} zIndexRange={[5, 0]}>
          <div
            style={{
              background: 'rgba(8,18,34,0.88)',
              border: `1px solid ${generatorRestored ? '#10b981' : '#fbbf24'}`,
              borderRadius: '5px',
              padding: '2px 8px',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '9px',
              color: generatorRestored ? '#6ee7b7' : '#fde68a',
              whiteSpace: 'nowrap',
            }}
          >
            {generatorRestored ? 'GENERATOR: ONLINE' : 'GENERATOR: STANDBY [E]'}
          </div>
        </Html>
      )}

      {/* === 3. EAST CORRIDOR & NETWORK OPERATIONS CENTER (NOC) === */}
      <mesh position={[16.2, -0.025, 0.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9.2, 11.4]} />
        <meshStandardMaterial {...floorMat} />
      </mesh>
      <mesh position={[20.6, 2.6, 0.1]}>
        <boxGeometry args={[0.45, 5.2, 11.6]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      <mesh position={[16.2, 2.6, -5.6]}>
        <boxGeometry args={[9.2, 5.2, 0.45]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      <mesh position={[16.2, 2.6, 5.8]}>
        <boxGeometry args={[9.2, 5.2, 0.45]} />
        <meshStandardMaterial {...wallMat} />
      </mesh>
      {/* NOC glowing telemetry wall monitors */}
      {[-2.2, 1.8].map((zOff, idx) => (
        <group key={zOff} position={[19.8, 2.1, zOff]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[2.9, 1.5, 0.12]} />
            <meshStandardMaterial color="#0b172e" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <planeGeometry args={[2.68, 1.28]} />
            <meshStandardMaterial
              color="#04192e"
              emissive={idx === 0 ? '#a855f7' : '#22d3ee'}
              emissiveIntensity={0.55}
            />
          </mesh>
        </group>
      ))}
      {/* NOC desk bank */}
      <mesh position={[16.4, 0.55, 3.0]}>
        <boxGeometry args={[3.4, 1.1, 0.9]} />
        <meshStandardMaterial color="#0d1e3a" metalness={0.8} roughness={0.32} />
      </mesh>
      <mesh position={[16.4, 1.12, 3.0]}>
        <boxGeometry args={[3.42, 0.05, 0.92]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.45} />
      </mesh>

      {/* === 4. SECURITY CHECKPOINT & OUTDOOR FACILITY COURTYARD (SOUTH) === */}
      <mesh position={[0, -0.025, 17.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[20.5, 12.2]} />
        <meshStandardMaterial color="#050b16" metalness={0.35} roughness={0.78} />
      </mesh>
      {/* Exterior entrance archway */}
      <group position={[0, 0, 16.4]}>
        {[-4.4, 4.4].map((x) => (
          <mesh key={x} position={[x, 2.2, 0]}>
            <boxGeometry args={[0.8, 4.4, 0.8]} />
            <meshStandardMaterial color="#0b172c" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 4.3, 0]}>
          <boxGeometry args={[9.6, 0.72, 0.9]} />
          <meshStandardMaterial color="#0d1e38" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0, 3.92, 0.46]}>
          <boxGeometry args={[8.4, 0.08, 0.06]} />
          <meshBasicMaterial color="#22d3ee" />
        </mesh>
      </group>
      {/* Outdoor entrance lamp posts */}
      {[-5.5, 5.5].map((x) => (
        <group key={x} position={[x, 0, 20.5]}>
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.08, 0.11, 4.2, 8]} />
            <meshStandardMaterial color="#12243e" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 4.2, 0]}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshBasicMaterial color="#7dd3fc" />
          </mesh>
          <pointLight position={[0, 4.0, 0]} color="#38bdf8" intensity={2.0} distance={9} />
        </group>
      ))}
      <OutdoorBollards />

      {/* Floor guidance strip straight from Courtyard -> Checkpoint -> Control Room */}
      <mesh position={[0, 0.015, 16.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.22, 11.4]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.4} />
      </mesh>

      {/* === 5. ANIMATED SLIDING SECURITY DOORS === */}
      {SECURITY_DOORS.map((door) => (
        <SlidingSecurityDoor
          key={door.id}
          def={door}
          isOpen={unlockedDoorIds.includes(door.id)}
          isNearby={nearbyId === `door-${door.id}`}
          showLabels={showLabels}
        />
      ))}
    </group>
  );
};
