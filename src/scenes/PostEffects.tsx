import React, { Component, ErrorInfo, ReactNode } from 'react';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { GRAPHICS_PRESETS, GraphicsQualityTier } from './graphicsConfig';

class PostFXErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: Error, _info: ErrorInfo) {
    console.warn('[PostEffects] Disabled after WebGL composer error:', err.message);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface PostEffectsProps {
  tier: GraphicsQualityTier;
  /** Strictly disables all post-processing on mobile devices regardless of saved preset. */
  disabled?: boolean;
}

/**
 * Tier-adaptive post-processing using already-installed @react-three/postprocessing.
 * - LOW / Mobile: returns null (zero extra render targets or bloom clipping risk).
 * - BALANCED (Desktop): subtle mipmap Bloom + ACES Filmic ToneMapping.
 * - HIGH (Desktop): Bloom + subtle Vignette + ACES Filmic ToneMapping.
 */
export const PostEffects: React.FC<PostEffectsProps> = ({ tier, disabled = false }) => {
  const cfg = GRAPHICS_PRESETS[tier].postProcessing;
  if (disabled || !cfg.enabled || tier === 'low') {
    return null;
  }

  return (
    <PostFXErrorBoundary>
      {tier === 'high' ? (
        <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
          <Bloom
            mipmapBlur
            luminanceThreshold={cfg.bloom.luminanceThreshold}
            intensity={cfg.bloom.intensity}
          />
          <Vignette eskil={false} offset={0.28} darkness={cfg.vignette.darkness} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      ) : (
        <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
          <Bloom
            mipmapBlur
            luminanceThreshold={cfg.bloom.luminanceThreshold}
            intensity={cfg.bloom.intensity}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </PostFXErrorBoundary>
  );
};
