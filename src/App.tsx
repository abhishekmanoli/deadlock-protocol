import React from 'react';
import { CyberCommandCenter } from './scenes/CyberCommandCenter';
import { IntroSequence } from './components/IntroSequence';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/Modals';
import { StoryOverlay } from './components/StoryOverlay';
import { MobileControls } from './components/MobileControls';
import { useGameStore } from './game/store';

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);

  return (
    <main style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Live 3D Cyber Defence Operations Center (always rendered for seamless transition) */}
      <CyberCommandCenter />

      {/* Cinematic subtle scanline overlay */}
      <div
        className="scanlines"
        style={{ position: 'fixed', inset: 0, zIndex: 10, pointerEvents: 'none' }}
      />

      {/* Intro Boot + Title Screen OR Active Gameplay HUD */}
      {screen === 'INTRO' ? <IntroSequence /> : <GameHUD />}

      {/* Modals (Mission Complete, Pause, How To Play, Achievements) */}
      <GameModals />

      {/* Story Chapter Briefings (ATLAS AI) & End-of-Campaign Learning Report */}
      <StoryOverlay />

      {/* Multi-touch Virtual Joystick, Camera Drag & Action Buttons (Touch devices only) */}
      <MobileControls />
    </main>
  );
};

export default App;
