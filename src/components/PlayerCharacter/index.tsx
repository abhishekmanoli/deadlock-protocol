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
}) => {
  const [model, setModel] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const animControllerRef = useRef<CharacterAnimationController | null>(null);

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
      options?: { groundCheck?: boolean; timeScale?: number },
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
        },
        undefined,
        (animErr) => {
          if (cancelled) return;
          console.error(`[PlayerCharacter] Failed to load ${stateName} animation "${animUrl}":`, animErr);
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
            materials.forEach((mat) => {
              if (!mat) return;
              const typedMat = mat as THREE.MeshStandardMaterial | THREE.MeshPhongMaterial;
              if (typedMat.map) {
                texturedMatCount += 1;
                typedMat.map.colorSpace = THREE.SRGBColorSpace;
                typedMat.map.needsUpdate = true;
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
              typedMat.needsUpdate = true;
            });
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

        // Load Idle, Walking & Running clips onto the existing Alex skeleton
        loadAnimationClip('idle', idleAnimationUrl, fbx, wrapper, {
          groundCheck: true,
          timeScale: 1,
        });
        loadAnimationClip('walk', walkAnimationUrl, fbx, wrapper, {
          groundCheck: false,
          timeScale: 1,
        });
        loadAnimationClip('run', runAnimationUrl, fbx, wrapper, {
          groundCheck: false,
          timeScale: 1,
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
    };
  }, [url, idleAnimationUrl, walkAnimationUrl, runAnimationUrl, targetHeight]);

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
      {/* Balanced 3-point character lighting on desktop; restrained 2-light fill/rim on mobile/low tier so bright unshadowed rooms never wash out */}
      {lowPowerLighting ? (
        <>
          <pointLight position={[1.2, 2.2, 1.8]} color="#dceeff" intensity={1.35} distance={4.8} />
          <pointLight position={[-1.2, 2.0, -1.6]} color="#67e8f9" intensity={0.85} distance={4.5} />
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
