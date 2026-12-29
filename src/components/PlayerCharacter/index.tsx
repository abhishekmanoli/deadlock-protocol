import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as THREE from 'three';
import {
  CHARACTER_ANIMATION_URLS,
  CharacterAnimationController,
  CharacterAnimationState,
  retargetMixamoClip,
} from './animationController';

export interface PlayerCharacterProps {
  /** Shared Three.js group ref controlled smoothly by PlayerController at 60 FPS */
  groupRef?: React.RefObject<THREE.Group>;
  /** Shared ref reporting desired animation state ('idle' | 'walk' | 'run' | 'sprint' | 'interact') */
  animationStateRef?: React.MutableRefObject<CharacterAnimationState>;
  /** Shared ref reporting current horizontal movement speed (m/s) for foot-slide sync */
  velocityRef?: React.MutableRefObject<number>;
  /** Initial world position (used when rendered statically, e.g., intro screen) */
  position?: [number, number, number];
  /** Initial Y rotation in radians (0 faces +Z, Math.PI faces -Z toward center) */
  rotationY?: number;
  /** Target world height in meters after auto-scaling Mixamo units */
  targetHeight?: number;
  /** Base character FBX URL served from public/ */
  url?: string;
  /** Idle animation FBX URL served from public/ */
  idleAnimationUrl?: string;
  /** Walking animation FBX URL served from public/ */
  walkAnimationUrl?: string;
  /** Running animation FBX URL served from public/ */
  runAnimationUrl?: string;
  /** Uses restrained fill/rim lighting for mobile / low-tier unshadowed scenes */
  lowPowerLighting?: boolean;
  /** Disables shadow casting when shadows are turned off */
  castShadows?: boolean;
}

const DEFAULT_MODEL_URL = '/assets/characters/ALEX.fbx';
const DEFAULT_IDLE_URL = CHARACTER_ANIMATION_URLS.idle ?? '/assets/animations/Alex_idle.fbx';
const DEFAULT_WALK_URL = CHARACTER_ANIMATION_URLS.walk ?? '/assets/animations/Alex_Walking.fbx';
const DEFAULT_RUN_URL = CHARACTER_ANIMATION_URLS.run ?? '/assets/animations/Alex_Running.fbx';

// Reference game movement speeds matching natural Mixamo strides (reduces foot sliding)
const REFERENCE_WALK_SPEED = 3.2;
const REFERENCE_RUN_SPEED = 6.2;

/**
 * Loads and displays the Mixamo FBX character model (ALEX.fbx) directly via Three.js FBXLoader,
 * then loads Alex_idle.fbx, Alex_Walking.fbx, and Alex_Running.fbx, retargets their AnimationClips
 * onto Alex's skeleton, and drives smooth velocity-based crossfades via CharacterAnimationController.
 * Never substitutes a primitive placeholder or loads a second visible character.
 */
export const PlayerCharacter: React.FC<PlayerCharacterProps> = ({
  groupRef,
  animationStateRef,
  velocityRef,
  position = [0, 0, 11.1],
  rotationY = Math.PI,
  targetHeight = 1.85,
  url = DEFAULT_MODEL_URL,
  idleAnimationUrl = DEFAULT_IDLE_URL,
  walkAnimationUrl = DEFAULT_WALK_URL,
  runAnimationUrl = DEFAULT_RUN_URL,
  lowPowerLighting = false,
  castShadows = true,
}) => {
  const [model, setModel] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const animControllerRef = useRef<CharacterAnimationController | null>(null);
  const ownedMaterialsRef = useRef<THREE.Material[]>([]);

  useEffect(() => {
    let cancelled = false;
    let loadedObject: THREE.Group | null = null;
    let controller: CharacterAnimationController | null = null;
    const loader = new FBXLoader();

    setLoadError(null);

    const loadAnimationClip = (
      stateName: CharacterAnimationState,
      animUrl: string,
      fbxTarget: THREE.Group,
      wrapper: THREE.Group,
      options?: { groundCheck?: boolean; timeScale?: number; onDone?: () => void },
    ) => {
      loader.load(
        animUrl,
        (animFbx) => {
          if (cancelled) {
            disposeObject(animFbx);
            return;
          }

          if (!animFbx.animations || animFbx.animations.length === 0) {
            console.error(`[PlayerCharacter] Animation FBX "${animUrl}" contains no AnimationClips.`);
            disposeObject(animFbx);
            options?.onDone?.();
            return;
          }

          // Select the clip with the most tracks (ignores empty "Take 001" clips in Mixamo FBX exports)
          const rawClip = animFbx.animations.reduce((best, clip) =>
            clip.tracks.length > best.tracks.length ? clip : best,
          );
          const { clip, stats } = retargetMixamoClip(rawClip, fbxTarget, {
            inPlace: true,
            clipName: stateName,
          });

          // Dispose temporary animation container immediately — keep only the single visible Alex model
          disposeObject(animFbx);

          if (stats.matchedTrackCount === 0) {
            console.error(
              `[PlayerCharacter] No animation tracks from "${animUrl}" matched Alex's skeleton.`,
              stats,
            );
            options?.onDone?.();
            return;
          }

          controller!.registerClip(stateName, clip, {
            loop: THREE.LoopRepeat,
            clampWhenFinished: false,
            timeScale: options?.timeScale ?? 1,
          });

          if (options?.groundCheck) {
            controller!.setState(stateName, 0);
            controller!.mixer.update(0);
            wrapper.updateMatrixWorld(true);
            const animatedBox = new THREE.Box3().setFromObject(wrapper);
            const feetOffsetY = animatedBox.min.y;
            if (Number.isFinite(feetOffsetY) && Math.abs(feetOffsetY) > 0.001) {
              fbxTarget.position.y -= feetOffsetY;
              wrapper.updateMatrixWorld(true);
            }
            const groundedBox = new THREE.Box3().setFromObject(wrapper);
            console.info(`[PlayerCharacter] ${stateName.toUpperCase()} animation active:`, {
              url: animUrl,
              ...stats,
              registeredStates: controller!.getRegisteredStates(),
              feetOffsetCorrectionY: Number((-feetOffsetY).toFixed(4)),
              groundedFeetMinY: Number(groundedBox.min.y.toFixed(4)),
            });
          } else {
            console.info(`[PlayerCharacter] ${stateName.toUpperCase()} animation registered:`, {
              url: animUrl,
              ...stats,
              registeredStates: controller!.getRegisteredStates(),
            });
          }
          options?.onDone?.();
        },
        undefined,
        (animErr) => {
          if (cancelled) return;
          console.error(`[PlayerCharacter] Failed to load ${stateName} animation "${animUrl}":`, animErr);
          options?.onDone?.();
        },
      );
    };

    loader.load(
      url,
      (fbx) => {
        if (cancelled) {
          disposeObject(fbx);
          return;
        }

        loadedObject = fbx;

        let meshCount = 0;
        let texturedMatCount = 0;
        let boneCount = 0;

        fbx.traverse((child) => {
          if (child instanceof THREE.Bone || child.type === 'Bone') {
            boneCount += 1;
          }
          if (child instanceof THREE.Mesh) {
            meshCount += 1;
            child.castShadow = true;
            child.receiveShadow = true;

            const materials = Array.isArray(child.material) ? child.material : [child.material];
            const nextMaterials = materials.map((mat) => {
              if (!mat) return mat;
              const typedMat = mat as THREE.MeshStandardMaterial | THREE.MeshPhongMaterial;
              if (typedMat.map) {
                texturedMatCount += 1;
                typedMat.map.colorSpace = THREE.SRGBColorSpace;
                typedMat.map.needsUpdate = true;
              }
              if ('normalMap' in typedMat && typedMat.normalMap) {
                typedMat.normalMap.colorSpace = THREE.NoColorSpace;
              }
              if ('specularMap' in typedMat && typedMat.specularMap) {
                typedMat.specularMap.colorSpace = THREE.NoColorSpace;
              }
              if ('emissiveMap' in typedMat && typedMat.emissiveMap) {
                typedMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
              }
              if (typedMat.opacity !== undefined && typedMat.opacity < 0.05) {
                typedMat.opacity = 1;
              }
              if (typedMat.transparent && typedMat.alphaTest === 0 && !typedMat.alphaMap) {
                typedMat.depthWrite = true;
              }

              // On mobile/low tier (no HDRI IBL), Mixamo's non-PBR MeshPhongMaterial (`Ch18_nonPBR`)
              // loses specular environment bounce and renders dark leather/hair almost pure black.
              // Convert a cloned copy to a balanced MeshStandardMaterial with zero emissive glow.
              if (lowPowerLighting) {
                const mobileMat = new THREE.MeshStandardMaterial({
                  name: `${typedMat.name || 'alex'}_mobile`,
                  map: typedMat.map ?? null,
                  normalMap: typedMat.normalMap ?? null,
                  normalScale: new THREE.Vector2(0.65, 0.65),
                  color: new THREE.Color('#ffffff'),
                  roughness: 0.56,
                  metalness: 0.1,
                  transparent: typedMat.transparent,
                  opacity: typedMat.opacity ?? 1,
                  depthWrite: typedMat.depthWrite,
                  alphaTest: typedMat.alphaTest ?? 0,
                  side: typedMat.side,
                });
                mobileMat.needsUpdate = true;
                ownedMaterialsRef.current.push(mobileMat);
                return mobileMat;
              }

              typedMat.needsUpdate = true;
              return typedMat;
            });
            child.material = Array.isArray(child.material) ? nextMaterials : nextMaterials[0];
          }
        });

        // Measure unscaled bounds and normalize height to targetHeight meters
        fbx.position.set(0, 0, 0);
        fbx.rotation.set(0, 0, 0);
        fbx.scale.set(1, 1, 1);
        fbx.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(fbx);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);

        const scaleFactor = rawSize.y > 0.0001 ? targetHeight / rawSize.y : 0.01;
        fbx.scale.setScalar(scaleFactor);
        fbx.updateMatrixWorld(true);

        // Ground feet precisely to y = 0 and center horizontally on X/Z
        const scaledBox = new THREE.Box3().setFromObject(fbx);
        const scaledCenter = new THREE.Vector3();
        const scaledSize = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getSize(scaledSize);

        fbx.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
        fbx.updateMatrixWorld(true);

        const wrapper = new THREE.Group();
        wrapper.name = 'PlayerCharacter_ALEX_Root';
        wrapper.add(fbx);

        const finalBox = new THREE.Box3().setFromObject(wrapper);
        console.info('[PlayerCharacter] Loaded FBX successfully:', {
          url,
          meshCount,
          boneCount,
          texturedMatCount,
          rawSize: rawSize.toArray().map((n) => Number(n.toFixed(3))),
          scaleFactor: Number(scaleFactor.toFixed(5)),
          finalHeight: Number(scaledSize.y.toFixed(3)),
          feetMinY: Number(finalBox.min.y.toFixed(4)),
        });

        controller = new CharacterAnimationController(fbx);
        animControllerRef.current = controller;
        setModel(wrapper);

        // Load Idle -> Walking -> Running sequentially to slash peak RAM/VRAM spikes on Android Chrome
        loadAnimationClip('idle', idleAnimationUrl, fbx, wrapper, {
          groundCheck: true,
          timeScale: 1,
          onDone: () => {
            if (cancelled) return;
            loadAnimationClip('walk', walkAnimationUrl, fbx, wrapper, {
              groundCheck: false,
              timeScale: 1,
              onDone: () => {
                if (cancelled) return;
                loadAnimationClip('run', runAnimationUrl, fbx, wrapper, {
                  groundCheck: false,
                  timeScale: 1,
                });
              },
            });
          },
        });
      },
      undefined,
      (error) => {
        if (cancelled) return;
        const message =
          error instanceof Error
            ? error.message
            : typeof error === 'string'
              ? error
              : 'Unknown FBXLoader error';
        console.error(`[PlayerCharacter] Failed to load "${url}":`, error);
        setLoadError(message);
      },
    );

    return () => {
      cancelled = true;
      if (controller) {
        controller.dispose();
        animControllerRef.current = null;
      }
      if (loadedObject) {
        disposeObject(loadedObject);
      }
      ownedMaterialsRef.current.forEach((m) => m.dispose());
      ownedMaterialsRef.current = [];
    };
  }, [url, idleAnimationUrl, walkAnimationUrl, runAnimationUrl, targetHeight, lowPowerLighting]);

  // Update shadow flags dynamically without ever reloading ALEX.fbx
  useEffect(() => {
    if (!model) return;
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = castShadows;
        child.receiveShadow = castShadows;
      }
    });
  }, [model, castShadows]);

  // Smoothly crossfade between idle, walk, and run based on velocity, and sync stride cadence to speed
  useFrame((_state, delta) => {
    const ctrl = animControllerRef.current;
    if (!ctrl) return;

    const desired: CharacterAnimationState = animationStateRef?.current ?? 'idle';
    ctrl.setState(desired, 0.2);

    const activeState = ctrl.getCurrentState();
    if (activeState === 'walk' && velocityRef) {
      ctrl.setActiveSpeedMultiplier(velocityRef.current / REFERENCE_WALK_SPEED);
    } else if (activeState === 'run' && velocityRef) {
      ctrl.setActiveSpeedMultiplier(velocityRef.current / REFERENCE_RUN_SPEED);
    } else {
      ctrl.setActiveSpeedMultiplier(1);
    }

    ctrl.update(delta);
  });

  if (loadError) {
    return null;
  }

  return (
    <group
      ref={groupRef}
      name="PlayerCharacter"
      position={position}
      rotation={[0, rotationY, 0]}
    >
      {model && <primitive object={model} />}
      {/* Subtle grounded contact shadow beneath Alex's boots (keeps feet anchored on unshadowed mobile floors) */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#02060f" transparent opacity={lowPowerLighting ? 0.36 : 0.24} depthWrite={false} />
      </mesh>
      {/* Desktop: exact original 4-light rig unchanged.
          Mobile/low tier: soft camera-facing back fill + neutral frontal key fill + controlled cyan rim
          (Remember Alex spawns with rotationY = PI, so local -Z faces the third-person camera!) */}
      {lowPowerLighting ? (
        <>
          <pointLight position={[1.05, 1.95, -1.85]} color="#f2f6fa" intensity={4.1} distance={6.0} decay={1.35} />
          <pointLight position={[-1.25, 2.05, 1.45]} color="#f5f7fa" intensity={3.45} distance={6.0} decay={1.35} />
          <pointLight position={[1.15, 1.75, 1.35]} color="#7dd3fc" intensity={1.95} distance={5.2} decay={1.45} />
        </>
      ) : (
        <>
          <pointLight position={[1.2, 2.3, 1.8]} color="#e6f4ff" intensity={6.5} distance={7.5} />
          <pointLight position={[-1.4, 2.2, -1.8]} color="#c8e6ff" intensity={5.5} distance={7.5} />
          <pointLight position={[1.1, 1.9, -1.8]} color="#67e8f9" intensity={3.8} distance={6.5} />
          <pointLight position={[0, 0.7, -1.5]} color="#bae6fd" intensity={3.2} distance={5.0} />
        </>
      )}
    </group>
  );
};

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        const mat = m as THREE.MeshStandardMaterial;
        mat.map?.dispose();
        mat.normalMap?.dispose();
        mat.roughnessMap?.dispose();
        mat.metalnessMap?.dispose();
        mat.emissiveMap?.dispose();
        mat.dispose();
      });
    }
  });
}
