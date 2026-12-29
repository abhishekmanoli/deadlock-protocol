import React, { Component, ErrorInfo, ReactNode, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Html, useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import { EnvironmentConfig, EnvironmentId, ENVIRONMENTS, SectorPortal } from '../environmentRegistry';
import { EnergyTransfer } from '../../game/store';
import { getProcessMeta, Vector } from '../../algorithms/bankersAlgorithm';
import { StationPulse } from '../../game/store';

class WorldErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error, _info: ErrorInfo) {
    console.error('[BlenderWorld] Failed to load Blender environment:', err);
  }
  render() {
    return this.state.hasError ? (this.props.fallback ?? null) : this.props.children;
  }
}

const DYNAMIC_OR_INTERACTIVE_RE = /ui|sign|hazard|screen|door|portal|terminal|beacon|glass|monitor|display|decal/i;

interface StaticBatchResult {
  group: THREE.Group;
  mergedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
  beforeMeshes: number;
  afterMeshes: number;
  triangles: number;
}

/**
 * Safely merges static opaque meshes sharing the exact same material into batched draw calls.
 * Preserves transparent/glass, signs, screens, UI, doors, portals, terminals, and skinned/morph
 * meshes as independently addressable scene objects. Falls back cleanly per mesh on any mismatch.
 */
function buildBatchedEnvironment(
  sourceScene: THREE.Group,
  lowPowerLighting: boolean,
): StaticBatchResult {
  const root = sourceScene.clone(true);
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const matCache = new Map<THREE.Material, THREE.Material>();
  const ownedMaterials: THREE.Material[] = [];
  const mergedGeometries: THREE.BufferGeometry[] = [];
  const batchBuckets = new Map<THREE.Material, THREE.Mesh[]>();
  let beforeMeshes = 0;
  let totalTriangles = 0;

  const prepareMaterial = (orig: THREE.Material, objName: string): THREE.Material => {
    if (matCache.has(orig)) return matCache.get(orig)!;
    const m = lowPowerLighting ? orig.clone() : orig;
    if (lowPowerLighting) ownedMaterials.push(m);
    const std = m as THREE.MeshStandardMaterial;

    if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;
    if (std.emissiveMap) std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    if (std.normalMap) std.normalMap.colorSpace = THREE.NoColorSpace;
    if (std.roughnessMap) std.roughnessMap.colorSpace = THREE.NoColorSpace;
    if (std.metalnessMap) std.metalnessMap.colorSpace = THREE.NoColorSpace;

    // Mobile/low-tier PBR balance (no HDRI IBL):
    if (lowPowerLighting) {
      const matName = std.name || '';
      const isScreen = /screen|sign/i.test(matName);
      const isWhiteLight = /lightwhite/i.test(matName);
      if (typeof std.emissiveIntensity === 'number') {
        const maxEmissive = isWhiteLight ? 0.78 : isScreen ? 0.92 : 0.94;
        if (std.emissiveIntensity > maxEmissive) {
          std.emissiveIntensity = maxEmissive;
        }
      }
      if (typeof std.metalness === 'number' && std.metalness > 0.35) {
        std.metalness = 0.24 + (std.metalness - 0.35) * 0.2;
      }
      if (typeof std.roughness === 'number' && !std.transparent && std.roughness < 0.42) {
        std.roughness = 0.42;
      }
      if (
        std.color &&
        !isScreen &&
        !/light/i.test(matName) &&
        Math.max(std.color.r, std.color.g, std.color.b) > 0.65
      ) {
        std.color.multiplyScalar(0.8);
      }
    }

    if (std.transparent || /ui|sign|hazard/i.test(objName)) {
      std.side = THREE.DoubleSide;
    }
    std.needsUpdate = true;
    matCache.set(orig, m);
    return m;
  };

  const candidates: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    beforeMeshes += 1;
    obj.receiveShadow = !lowPowerLighting;
    obj.castShadow = false;

    const geom = obj.geometry;
    if (geom.index) totalTriangles += geom.index.count / 3;
    else if (geom.attributes.position) totalTriangles += geom.attributes.position.count / 3;

    const originalMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats = originalMats.map((orig) => (orig ? prepareMaterial(orig, obj.name) : orig));
    obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];

    // Never batch multi-material, skinned, morph-target, transparent, or interactive/sign objects.
    if (
      Array.isArray(obj.material) ||
      obj instanceof THREE.SkinnedMesh ||
      obj instanceof THREE.InstancedMesh ||
      !obj.material ||
      Boolean((obj.material as THREE.MeshStandardMaterial).transparent) ||
      Boolean((obj as THREE.Mesh).morphTargetInfluences?.length) ||
      DYNAMIC_OR_INTERACTIVE_RE.test(obj.name || '') ||
      DYNAMIC_OR_INTERACTIVE_RE.test(obj.material.name || '')
    ) {
      return;
    }
    candidates.push(obj);
  });

  candidates.forEach((mesh) => {
    const mat = mesh.material as THREE.Material;
    const list = batchBuckets.get(mat);
    if (list) list.push(mesh);
    else batchBuckets.set(mat, [mesh]);
  });

  const batchedGroup = new THREE.Group();
  batchedGroup.name = 'BatchedStaticGeometry';

  let keptStandalone = 0;
  batchBuckets.forEach((meshes, mat) => {
    if (meshes.length < 2) {
      keptStandalone += meshes.length;
      return;
    }

    // Group compatible attribute signatures so mergeGeometries never drops UVs or normals.
    const subBuckets = new Map<string, THREE.Mesh[]>();
    meshes.forEach((m) => {
      const attrs = Object.keys(m.geometry.attributes).sort().join('|');
      const group = subBuckets.get(attrs);
      if (group) group.push(m);
      else subBuckets.set(attrs, [m]);
    });

    subBuckets.forEach((bucket, sig) => {
      if (bucket.length < 2) {
        keptStandalone += bucket.length;
        return;
      }

      const baked: THREE.BufferGeometry[] = [];
      const mat4 = new THREE.Matrix4();
      const anyIndexed = bucket.some((m) => Boolean(m.geometry.index));
      const allIndexed = bucket.every((m) => Boolean(m.geometry.index));

      try {
        for (const m of bucket) {
          let g = m.geometry.clone();
          if (anyIndexed && !allIndexed && g.index) {
            const nonIdx = g.toNonIndexed();
            g.dispose();
            g = nonIdx;
          }
          mat4.multiplyMatrices(inverseRoot, m.matrixWorld);
          g.applyMatrix4(mat4);
          baked.push(g);
        }

        const merged = mergeGeometries(baked, false);
        baked.forEach((g) => g.dispose());

        if (!merged) {
          keptStandalone += bucket.length;
          return;
        }

        mergedGeometries.push(merged);
        const mergedMesh = new THREE.Mesh(merged, mat);
        mergedMesh.name = `Batch_${(mat.name || 'mat').replace(/\s+/g, '_')}_${sig}`;
        mergedMesh.receiveShadow = !lowPowerLighting;
        mergedMesh.castShadow = false;
        batchedGroup.add(mergedMesh);

        // Hide original meshes (leave node transforms intact; remove from draw list).
        bucket.forEach((m) => {
          m.parent?.remove(m);
        });
      } catch (err) {
        baked.forEach((g) => g.dispose());
        keptStandalone += bucket.length;
        console.warn('[BlenderWorld] Skipped batch bucket:', mat.name, err);
      }
    });
  });

  if (batchedGroup.children.length > 0) {
    root.add(batchedGroup);
  }

  let afterMeshes = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) afterMeshes += 1;
  });
  void keptStandalone;

  return {
    group: root,
    mergedGeometries,
    ownedMaterials,
    beforeMeshes,
    afterMeshes,
    triangles: Math.round(totalTriangles),
  };
}

const LoadedBlenderEnvironment: React.FC<{
  config: EnvironmentConfig;
  lowPowerLighting: boolean;
}> = ({ config, lowPowerLighting }) => {
  const { scene } = useGLTF(config.glbUrl);

  const batch = useMemo(
    () => buildBatchedEnvironment(scene, lowPowerLighting),
    [scene, lowPowerLighting],
  );

  useEffect(() => {
    const info = {
      env: config.id,
      glb: config.glbUrl,
      beforeMeshes: batch.beforeMeshes,
      afterMeshes: batch.afterMeshes,
      savedDrawCalls: batch.beforeMeshes - batch.afterMeshes,
      triangles: batch.triangles,
      lowPowerLighting,
    };
    console.info('[BlenderWorld] Batched environment:', info);
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__DEADLOCK_RENDER_STATS__ = info;
    }
    return () => {
      batch.mergedGeometries.forEach((g) => g.dispose());
      batch.ownedMaterials.forEach((m) => m.dispose());
    };
  }, [config.id, config.glbUrl, batch, lowPowerLighting]);

  return <primitive object={batch.group} position={[0, 0, 0]} />;
};

const RESOURCE_ORB_COLORS = ['#38bdf8', '#c084fc', '#34d399', '#fbbf24', '#f43f5e'];

const EnergyTransferBurst: React.FC<{
  transfer: EnergyTransfer;
  targetX: number;
  targetZ: number;
}> = ({ transfer, targetX, targetZ }) => {
  const orbsRef = useRef<(THREE.Mesh | null)[]>([]);
  const orbs = useMemo(() => {
    const list: { color: string; offset: number; arcLift: number }[] = [];
    transfer.counts.forEach((count, resIdx) => {
      const capped = Math.min(4, Math.max(0, count));
      for (let k = 0; k < capped; k++) {
        list.push({
          color: RESOURCE_ORB_COLORS[resIdx % RESOURCE_ORB_COLORS.length],
          offset: (list.length * 0.085) % 0.45,
          arcLift: 1.8 + resIdx * 0.45,
        });
      }
    });
    if (list.length === 0) list.push({ color: '#22d3ee', offset: 0, arcLift: 2.0 });
    return list;
  }, [transfer.counts]);

  const start = useMemo(
    () =>
      transfer.direction === 'TO_SERVER'
        ? new THREE.Vector3(0, 2.6, 0)
        : new THREE.Vector3(targetX, 1.8, targetZ),
    [transfer.direction, targetX, targetZ],
  );
  const end = useMemo(
    () =>
      transfer.direction === 'TO_SERVER'
        ? new THREE.Vector3(targetX, 1.8, targetZ)
        : new THREE.Vector3(0, 2.6, 0),
    [transfer.direction, targetX, targetZ],
  );

  useFrame(() => {
    const ageSec = (Date.now() - transfer.createdAt) / 1000;
    orbs.forEach((orb, idx) => {
      const mesh = orbsRef.current[idx];
      if (!mesh) return;
      const raw = (ageSec - orb.offset) / 1.65;
      if (raw < 0 || raw > 1) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const t = raw * raw * (3 - 2 * raw);
      mesh.position.lerpVectors(start, end, t);
      mesh.position.y += Math.sin(t * Math.PI) * orb.arcLift;
    });
  });

  return (
    <group>
      {orbs.map((orb, idx) => (
        <mesh key={idx} ref={(el) => { orbsRef.current[idx] = el; }}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshBasicMaterial color={orb.color} />
        </mesh>
      ))}
    </group>
  );
};

/** Compact, crisp interactive holographic pedestal node placed inside each Blender room */
const InteractiveTerminalBeacon: React.FC<{
  label: string;
  subLabel: string;
  color: string;
  x: number;
  y?: number;
  z: number;
  isNearby: boolean;
  isFinished?: boolean;
  hasAlert?: boolean;
  showLabel: boolean;
  isServer?: boolean;
  pulse?: boolean;
  lowPowerLighting?: boolean;
}> = ({ label, subLabel, color, x, y = 0, z, isNearby, isFinished, hasAlert, showLabel, isServer, pulse, lowPowerLighting = false }) => {
  const ringRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const gyroRef = useRef<THREE.Mesh>(null);
  const displayColor = hasAlert ? '#fbbf24' : isFinished ? '#10b981' : color;
  const plinthColor = lowPowerLighting ? '#41536b' : '#263449';
  const plinthMetal = lowPowerLighting ? 0.34 : 0.78;
  const plinthRough = lowPowerLighting ? 0.48 : 0.32;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const s = isNearby || hasAlert ? 1.12 + Math.sin(t * 4.5) * 0.06 : 1;
      ringRef.current.scale.set(s, s, 1);
    }
    if (coreRef.current) {
      coreRef.current.rotation.y = t * 1.1;
      coreRef.current.position.y = 1.72 + Math.sin(t * 2.4) * 0.07;
    }
    if (gyroRef.current) {
      gyroRef.current.rotation.z = -t * 1.35;
      gyroRef.current.rotation.x = Math.PI * 0.38 + Math.sin(t * 1.1) * 0.14;
      gyroRef.current.position.y = 1.72 + Math.sin(t * 2.4) * 0.07;
    }
  });

  return (
    <group position={[x, y, z]}>
      {/* Grounded contact shadow disc keeps plinth anchored on unshadowed mobile floors */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.72, 20]} />
        <meshBasicMaterial color="#02060f" transparent opacity={0.42} depthWrite={false} />
      </mesh>

      {/* Multi-tier tactical cyber-pedestal (exact original footprint preserved) */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.16, 8]} />
        <meshStandardMaterial color={lowPowerLighting ? '#334155' : '#182230'} metalness={plinthMetal} roughness={plinthRough + 0.08} />
      </mesh>
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.44, 0.84, 8]} />
        <meshStandardMaterial color={plinthColor} metalness={plinthMetal} roughness={plinthRough} />
      </mesh>
      {/* Brushed emitter collar & recessed dark projector dish */}
      <mesh position={[0, 1.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.43, 0.36, 0.12, 16]} />
        <meshStandardMaterial color={lowPowerLighting ? '#64748b' : '#4b5c73'} metalness={lowPowerLighting ? 0.38 : 0.82} roughness={0.34} />
      </mesh>
      <mesh position={[0, 1.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.4, 0.028, 8, 24]} />
        <meshBasicMaterial color={displayColor} />
      </mesh>
      {/* 2 subtle vertical status edge fins */}
      <mesh position={[0, 0.56, 0.38]}>
        <boxGeometry args={[0.045, 0.62, 0.03]} />
        <meshBasicMaterial color={displayColor} transparent opacity={0.82} />
      </mesh>
      <mesh position={[0, 0.56, -0.38]}>
        <boxGeometry args={[0.045, 0.62, 0.03]} />
        <meshBasicMaterial color={displayColor} transparent opacity={0.82} />
      </mesh>

      {/* Floor interaction halo */}
      <mesh ref={ringRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.85, isNearby ? 1.06 : 0.96, 32]} />
        <meshBasicMaterial color={displayColor} transparent opacity={isNearby || hasAlert || pulse ? 0.95 : 0.55} side={THREE.DoubleSide} />
      </mesh>

      {/* Floating holographic diamond core + rotating gyro ring */}
      <mesh ref={coreRef} position={[0, 1.72, 0]}>
        <octahedronGeometry args={[isServer ? 0.22 : 0.17, 0]} />
        <meshStandardMaterial color={displayColor} emissive={displayColor} emissiveIntensity={lowPowerLighting ? 0.92 : 1.45} roughness={0.2} metalness={0.1} />
      </mesh>
      <mesh ref={gyroRef} position={[0, 1.72, 0]}>
        <torusGeometry args={[isServer ? 0.34 : 0.27, 0.016, 6, 28]} />
        <meshBasicMaterial color={displayColor} transparent opacity={0.72} />
      </mesh>

      {/* Alert beam column for pending resource requests */}
      {hasAlert && (
        <mesh position={[0, 3.2, 0]}>
          <cylinderGeometry args={[0.14, 0.65, 6.2, 12, 1, true]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.24} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}

      {/* Fixed-pixel crisp label ONLY when player is nearby or station has an alert (zero screen-edge clutter!) */}
      {showLabel && (isNearby || hasAlert) && (
        <Html position={[0, 2.24, 0]} center zIndexRange={[6, 0]}>
          <div
            style={{
              background: hasAlert
                ? 'rgba(56, 26, 4, 0.9)'
                : 'rgba(5, 16, 32, 0.88)',
              border: `1px solid ${displayColor}`,
              borderRadius: '4px',
              padding: '2px 8px',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '9px',
              letterSpacing: '0.06em',
              color: '#f0f9ff',
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontWeight: 700, color: displayColor }}>
              {hasAlert ? '⚠ ' : ''}{label}
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '8px', color: '#e2f1ff' }}>
              {subLabel}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};

/** Diegetic glowing airlock doorway connecting the 4 Blender environments physically */
const AirlockPortal: React.FC<{
  portal: SectorPortal;
  isNearby: boolean;
  showLabel: boolean;
  isTouchDevice?: boolean;
}> = ({ portal, isNearby, showLabel, isTouchDevice = false }) => {
  const glowRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!glowRef.current) return;
    const mat = glowRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = (isNearby ? 0.34 : 0.16) + Math.sin(clock.getElapsedTime() * 2.8) * 0.05;
  });

  return (
    <group position={[portal.x, 0, portal.z]} rotation={[0, portal.rotY, 0]}>
      {/* Left & Right brushed-graphite portal pilasters */}
      <mesh position={[-1.15, 1.45, 0]}>
        <boxGeometry args={[0.24, 2.9, 0.32]} />
        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[1.15, 1.45, 0]}>
        <boxGeometry args={[0.24, 2.9, 0.32]} />
        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.34} />
      </mesh>
      {/* Lintel crossbar */}
      <mesh position={[0, 2.88, 0]}>
        <boxGeometry args={[2.54, 0.24, 0.36]} />
        <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.32} />
      </mesh>
      {/* Subtle emissive edge strips */}
      <mesh position={[-1.0, 1.4, 0.14]}>
        <boxGeometry args={[0.045, 2.6, 0.04]} />
        <meshBasicMaterial color={portal.color} />
      </mesh>
      <mesh position={[1.0, 1.4, 0.14]}>
        <boxGeometry args={[0.045, 2.6, 0.04]} />
        <meshBasicMaterial color={portal.color} />
      </mesh>
      <mesh position={[0, 2.74, 0.14]}>
        <boxGeometry args={[2.04, 0.045, 0.04]} />
        <meshBasicMaterial color={portal.color} />
      </mesh>
      {/* Translucent energy threshold */}
      <mesh ref={glowRef} position={[0, 1.36, 0]}>
        <planeGeometry args={[1.96, 2.68]} />
        <meshBasicMaterial color={portal.color} transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {showLabel && isNearby && (
        <Html position={[0, 3.18, 0]} center zIndexRange={[6, 0]}>
          <div
            style={{
              background: 'rgba(4, 14, 28, 0.9)',
              border: `1px solid ${portal.color}`,
              borderRadius: '4px',
              padding: '3px 9px',
              whiteSpace: 'nowrap',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '9px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: portal.color,
              pointerEvents: 'none',
            }}
          >
            {isTouchDevice ? `→ ${portal.label}` : `[E] → ${portal.label}`}
          </div>
        </Html>
      )}
    </group>
  );
};

/** Subtle 3D world-space waypoint chevron + animated floor breadcrumb trail toward the live objective */
const MissionWaypointGuide: React.FC<{
  targetX: number;
  targetZ: number;
  color: string;
  config: EnvironmentConfig;
  playerX: number;
  playerZ: number;
}> = ({ targetX, targetZ, color, config, playerX, playerZ }) => {
  const chevronRef = useRef<THREE.Mesh>(null);
  const dotRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dotCount = 6;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const targetGround = config.getFloorHeight ? config.getFloorHeight(targetX, targetZ) : 0;
    if (chevronRef.current) {
      chevronRef.current.position.set(targetX, targetGround + 2.85 + Math.sin(t * 3.6) * 0.14, targetZ);
      chevronRef.current.rotation.y = t * 1.8;
    }

    const dx = targetX - playerX;
    const dz = targetZ - playerZ;
    const dist = Math.hypot(dx, dz);
    for (let i = 0; i < dotCount; i++) {
      const dot = dotRefs.current[i];
      if (!dot) continue;
      if (dist < 2.2) {
        dot.visible = false;
        continue;
      }
      dot.visible = true;
      const frac = ((i + (t * 0.85) % 1) / dotCount);
      const px = playerX + dx * (0.12 + frac * 0.78);
      const pz = playerZ + dz * (0.12 + frac * 0.78);
      const py = (config.getFloorHeight ? config.getFloorHeight(px, pz) : 0) + 0.05;
      dot.position.set(px, py, pz);
      const scale = 0.75 + Math.sin(frac * Math.PI) * 0.5;
      dot.scale.setScalar(scale);
    }
  });

  return (
    <group>
      <mesh ref={chevronRef} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.2, 0.42, 4]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} />
      </mesh>
      {Array.from({ length: dotCount }).map((_, idx) => (
        <mesh key={idx} ref={(el) => { dotRefs.current[idx] = el; }} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.09, 12]} />
          <meshBasicMaterial color={color} transparent opacity={0.52} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

interface BlenderWorldProps {
  environmentId: EnvironmentId;
  processLabels: string[];
  need: Vector[];
  finishFlags: boolean[];
  nearbyId: string | null;
  pendingRequestIndex: number | null;
  pulse: StationPulse | null;
  energyTransfers: EnergyTransfer[];
  showLabels: boolean;
  useHdri: boolean;
  lowPowerLighting?: boolean;
  isTouchDevice?: boolean;
  waypointTarget?: { x: number; z: number; color: string } | null;
  playerX?: number;
  playerZ?: number;
}

export const BlenderWorld: React.FC<BlenderWorldProps> = ({
  environmentId,
  processLabels,
  need,
  finishFlags,
  nearbyId,
  pendingRequestIndex,
  pulse,
  energyTransfers,
  showLabels,
  useHdri,
  lowPowerLighting = false,
  isTouchDevice = false,
  waypointTarget,
  playerX = 0,
  playerZ = 0,
}) => {
  const config = ENVIRONMENTS[environmentId];
  const activeTransfers = energyTransfers.filter((t) => Date.now() - t.createdAt < 2400);

  return (
    <group name={`BlenderWorld_${config.id}`}>
      {/* Real 1K CC0 HDRI lighting (Poly Haven) so brushed steel, concrete & Alex gleam naturally */}
      {useHdri && (
        <WorldErrorBoundary>
          <Suspense fallback={null}>
            <Environment files={config.hdriUrl} environmentIntensity={config.lighting.hdriIntensity} />
          </Suspense>
        </WorldErrorBoundary>
      )}

      {/* Actual Blender 4.5 LTS Exported GLB Architecture */}
      <WorldErrorBoundary>
        <Suspense fallback={null}>
          <LoadedBlenderEnvironment
            key={`${config.glbUrl}:${lowPowerLighting ? 'low' : 'std'}`}
            config={config}
            lowPowerLighting={lowPowerLighting}
          />
        </Suspense>
      </WorldErrorBoundary>

      {/* Interactive P0–P4 Server Beacons positioned precisely inside this room */}
      {processLabels.map((lbl, idx) => {
        const coords = config.stationCoords[idx] ?? {
          x: Math.cos((idx / Math.max(1, processLabels.length)) * Math.PI * 2) * 5.2,
          z: Math.sin((idx / Math.max(1, processLabels.length)) * Math.PI * 2) * 5.2,
        };
        const meta = getProcessMeta(idx, lbl);
        const done = Boolean(finishFlags[idx]);
        const isAlert = pendingRequestIndex === idx;
        const isPulse = Boolean(pulse && pulse.processIndex === idx && Date.now() - pulse.ts < 1400);
        return (
          <InteractiveTerminalBeacon
            key={lbl}
            label={`${lbl} · ${meta.shortName}`}
            subLabel={done ? 'COMPLETE ✓' : `NEED [${(need[idx] ?? []).join(',')}]`}
            color={meta.accentColor}
            x={coords.x}
            y={config.getFloorHeight ? config.getFloorHeight(coords.x, coords.z) : 0}
            z={coords.z}
            isNearby={nearbyId === `server-${idx}`}
            isFinished={done}
            hasAlert={isAlert}
            showLabel={showLabels}
            isServer
            pulse={isPulse}
            lowPowerLighting={lowPowerLighting}
          />
        );
      })}

      {/* 3 Compact Facility Utility Beacons */}
      <InteractiveTerminalBeacon
        label="BRIEFING"
        subLabel="Missions"
        color="#38bdf8"
        x={config.briefingCoords.x}
        y={config.getFloorHeight ? config.getFloorHeight(config.briefingCoords.x, config.briefingCoords.z) : 0}
        z={config.briefingCoords.z}
        isNearby={nearbyId === 'briefing-terminal'}
        showLabel={showLabels}
        lowPowerLighting={lowPowerLighting}
      />
      <InteractiveTerminalBeacon
        label="BANKER LAB"
        subLabel="Graph & Sandbox"
        color="#10b981"
        x={config.resourceCoords.x}
        y={config.getFloorHeight ? config.getFloorHeight(config.resourceCoords.x, config.resourceCoords.z) : 0}
        z={config.resourceCoords.z}
        isNearby={nearbyId === 'resource-monitor'}
        showLabel={showLabels}
        lowPowerLighting={lowPowerLighting}
      />
      <InteractiveTerminalBeacon
        label="ACADEMIC"
        subLabel={isTouchDevice ? 'Trace Data' : 'Trace [TAB]'}
        color="#c084fc"
        x={config.securityCoords.x}
        y={config.getFloorHeight ? config.getFloorHeight(config.securityCoords.x, config.securityCoords.z) : 0}
        z={config.securityCoords.z}
        isNearby={nearbyId === 'security-console'}
        showLabel={showLabels}
        lowPowerLighting={lowPowerLighting}
      />

      {/* Physical Airlock Doorway Portals connecting the 4 Blender sectors */}
      {config.portals.map((portal) => (
        <AirlockPortal
          key={portal.id}
          portal={portal}
          isNearby={nearbyId === portal.id}
          showLabel={showLabels}
          isTouchDevice={isTouchDevice}
        />
      ))}

      {/* Subtle world-space objective waypoint & animated floor breadcrumb trail */}
      {waypointTarget && showLabels && (
        <MissionWaypointGuide
          targetX={waypointTarget.x}
          targetZ={waypointTarget.z}
          color={waypointTarget.color}
          config={config}
          playerX={playerX}
          playerZ={playerZ}
        />
      )}

      {/* Animated Resource Transfer Orbs (CPU Blue, RAM Purple, BW Green) */}
      {activeTransfers.map((tr) => {
        const coords = config.stationCoords[tr.processIndex] ?? { x: 0, z: -4 };
        return <EnergyTransferBurst key={tr.id} transfer={tr} targetX={coords.x} targetZ={coords.z} />;
      })}
    </group>
  );
};
