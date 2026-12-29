/**
 * Opt-in Graphics Pipeline Configuration for DEADLOCK PROTOCOL.
 * Tuned for smooth performance on an 8 GB MacBook Air while supporting AAA PBR features.
 *
 * NOTE: Post-processing effects are OFF by default (enable selectively via presets)
 * so existing gameplay stays fast and crisp until the environment rebuild begins.
 */

export type GraphicsQualityTier = 'low' | 'balanced' | 'high';

export interface GraphicsPipelineConfig {
  tier: GraphicsQualityTier;
  /** Renderer pixel ratio range */
  dpr: [number, number];
  /** Shadow map resolution */
  shadowMapSize: 512 | 1024 | 2048;
  shadowsEnabled: boolean;
  /** Opt-in HDRI environment lighting (from public/assets/hdr/) */
  hdri: {
    enabled: boolean;
    url: string;
    intensity: number;
    background: boolean;
  };
  /** Atmospheric depth fog matching dark cyber bunker aesthetic */
  fog: {
    color: string;
    near: number;
    far: number;
  };
  /** Selective post-processing — disabled by default for 8 GB MacBook Air headroom */
  postProcessing: {
    enabled: boolean;
    bloom: {
      enabled: boolean;
      intensity: number;
      luminanceThreshold: number;
      mipmapBlur: boolean;
    };
    ambientOcclusion: {
      enabled: boolean;
      intensity: number;
      radius: number;
    };
    toneMapping: boolean;
    vignette: {
      enabled: boolean;
      darkness: number;
    };
  };
  /** Animated accent lights & volumetric VFX particles */
  vfx: {
    particleCount: number;
    animatedLights: boolean;
    glassReflections: boolean;
  };
}

export const GRAPHICS_PRESETS: Record<GraphicsQualityTier, GraphicsPipelineConfig> = {
  low: {
    tier: 'low',
    dpr: [1, 1.25],
    shadowMapSize: 512,
    shadowsEnabled: false,
    hdri: {
      enabled: false,
      url: '/assets/hdr/machine_shop_02_1k.hdr',
      intensity: 0.45,
      background: false,
    },
    fog: { color: '#020714', near: 16, far: 36 },
    postProcessing: {
      enabled: false,
      bloom: { enabled: false, intensity: 0.35, luminanceThreshold: 0.85, mipmapBlur: true },
      ambientOcclusion: { enabled: false, intensity: 1.0, radius: 0.3 },
      toneMapping: true,
      vignette: { enabled: false, darkness: 0.35 },
    },
    vfx: {
      particleCount: 120,
      animatedLights: false,
      glassReflections: false,
    },
  },
  balanced: {
    tier: 'balanced',
    dpr: [1, 1.5],
    shadowMapSize: 1024,
    shadowsEnabled: true,
    hdri: {
      enabled: false, // Enable when upgrading environment meshes to PBR textures
      url: '/assets/hdr/machine_shop_02_1k.hdr',
      intensity: 0.55,
      background: false,
    },
    fog: { color: '#020714', near: 18, far: 42 },
    postProcessing: {
      enabled: false, // Opt-in: toggle true when testing Bloom on emissive server strips
      bloom: { enabled: true, intensity: 0.45, luminanceThreshold: 0.9, mipmapBlur: true },
      ambientOcclusion: { enabled: false, intensity: 1.2, radius: 0.35 },
      toneMapping: true,
      vignette: { enabled: false, darkness: 0.4 },
    },
    vfx: {
      particleCount: 340,
      animatedLights: true,
      glassReflections: true,
    },
  },
  high: {
    tier: 'high',
    dpr: [1, 2],
    shadowMapSize: 2048,
    shadowsEnabled: true,
    hdri: {
      enabled: true,
      url: '/assets/hdr/machine_shop_02_1k.hdr',
      intensity: 0.65,
      background: false,
    },
    fog: { color: '#020714', near: 20, far: 48 },
    postProcessing: {
      enabled: true,
      bloom: { enabled: true, intensity: 0.55, luminanceThreshold: 0.85, mipmapBlur: true },
      ambientOcclusion: { enabled: true, intensity: 1.5, radius: 0.4 },
      toneMapping: true,
      vignette: { enabled: true, darkness: 0.42 },
    },
    vfx: {
      particleCount: 520,
      animatedLights: true,
      glassReflections: true,
    },
  },
};

export const DEFAULT_GRAPHICS_CONFIG = GRAPHICS_PRESETS.balanced;

/**
 * Curated local PBR material & HDRI asset manifest for environment integration.
 * All downloaded assets are CC0 (Public Domain).
 */
export const STARTER_ASSET_MANIFEST = {
  hdr: {
    primary: '/assets/hdr/machine_shop_02_1k.hdr',
    alt: '/assets/hdr/peppermint_powerplant_1k.hdr',
  },
  materials: {
    concreteFloor: '/assets/materials/concrete/',
    metalPlate: '/assets/materials/metal/',
    industrialFloor: '/assets/materials/floors/',
  },
  props: '/assets/environment/props/',
} as const;
