import { useEffect, useState } from 'react';
import type { GraphicsQualityTier } from '../scenes/graphicsConfig';

export type DeviceClass = 'desktop' | 'tablet' | 'mobile';

export interface DeviceCapabilities {
  deviceClass: DeviceClass;
  hasTouch: boolean;
  isPortrait: boolean;
  width: number;
  height: number;
  dpr: number;
  webglSupported: boolean;
  recommendedTier: GraphicsQualityTier;
}

/** Pure classifier so detection logic is 100% unit-testable without relying solely on userAgent. */
export function classifyDeviceCapabilities(input: {
  width: number;
  height: number;
  hasTouch: boolean;
  coarsePointer: boolean;
  dpr: number;
  webglSupported: boolean;
  userAgent?: string;
}): DeviceCapabilities {
  const { width, height, hasTouch, coarsePointer, dpr, webglSupported, userAgent = '' } = input;
  const shortest = Math.min(width, height);
  const longest = Math.max(width, height);
  const isPortrait = height > width;

  const uaPhone = /Android.*Mobile|iPhone|iPod/i.test(userAgent);
  const uaTablet = /iPad|Android(?!.*Mobile)|Tablet/i.test(userAgent);

  let deviceClass: DeviceClass = 'desktop';
  if ((hasTouch && coarsePointer && shortest < 600) || (uaPhone && shortest < 768)) {
    deviceClass = 'mobile';
  } else if (
    (hasTouch && coarsePointer && shortest >= 600 && longest <= 1400) ||
    uaTablet
  ) {
    deviceClass = 'tablet';
  }

  let recommendedTier: GraphicsQualityTier = 'balanced';
  if (deviceClass === 'mobile') {
    recommendedTier = 'low';
  } else if (deviceClass === 'tablet') {
    recommendedTier = 'balanced';
  } else if (dpr >= 2 && shortest >= 900) {
    recommendedTier = 'balanced';
  }

  return {
    deviceClass,
    hasTouch,
    isPortrait,
    width,
    height,
    dpr,
    webglSupported,
    recommendedTier,
  };
}

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function readCurrentDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined') {
    return {
      deviceClass: 'desktop',
      hasTouch: false,
      isPortrait: false,
      width: 1280,
      height: 720,
      dpr: 1,
      webglSupported: true,
      recommendedTier: 'balanced',
    };
  }
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return classifyDeviceCapabilities({
    width: window.innerWidth,
    height: window.innerHeight,
    hasTouch,
    coarsePointer,
    dpr: window.devicePixelRatio || 1,
    webglSupported: detectWebGLSupport(),
    userAgent: navigator.userAgent,
  });
}

export function useDeviceCapabilities(): DeviceCapabilities {
  const [caps, setCaps] = useState<DeviceCapabilities>(() => readCurrentDeviceCapabilities());

  useEffect(() => {
    let timer: number | null = null;
    const onChange = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setCaps(readCurrentDeviceCapabilities());
      }, 90);
    };
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
    };
  }, []);

  return caps;
}
