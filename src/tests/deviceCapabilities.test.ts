import { describe, expect, it } from 'vitest';
import { classifyDeviceCapabilities } from '../utils/deviceCapabilities';

describe('Cross-platform device capability detection', () => {
  it('classifies desktop browsers with fine pointer and recommends balanced preset', () => {
    const caps = classifyDeviceCapabilities({
      width: 1440,
      height: 900,
      hasTouch: false,
      coarsePointer: false,
      dpr: 2,
      webglSupported: true,
    });
    expect(caps.deviceClass).toBe('desktop');
    expect(caps.isPortrait).toBe(false);
    expect(caps.recommendedTier).toBe('balanced');
  });

  it('classifies Android/iPhone portrait and landscape phones as mobile with low preset default', () => {
    const portrait = classifyDeviceCapabilities({
      width: 390,
      height: 844,
      hasTouch: true,
      coarsePointer: true,
      dpr: 3,
      webglSupported: true,
    });
    expect(portrait.deviceClass).toBe('mobile');
    expect(portrait.isPortrait).toBe(true);
    expect(portrait.recommendedTier).toBe('low');

    const landscape = classifyDeviceCapabilities({
      width: 844,
      height: 390,
      hasTouch: true,
      coarsePointer: true,
      dpr: 3,
      webglSupported: true,
    });
    expect(landscape.deviceClass).toBe('mobile');
    expect(landscape.isPortrait).toBe(false);
    expect(landscape.recommendedTier).toBe('low');
  });

  it('classifies tablets (coarse pointer >= 600px) as tablet with balanced preset', () => {
    const tablet = classifyDeviceCapabilities({
      width: 1024,
      height: 768,
      hasTouch: true,
      coarsePointer: true,
      dpr: 2,
      webglSupported: true,
    });
    expect(tablet.deviceClass).toBe('tablet');
    expect(tablet.recommendedTier).toBe('balanced');
  });
});
