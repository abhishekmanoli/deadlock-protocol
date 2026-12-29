import { create } from 'zustand';
import {
  createSystemState,
  generateRandomScenario,
  Matrix,
  SystemState,
  validateSystemInputs,
  Vector,
} from '../algorithms/bankersAlgorithm';
import {
  evaluateManualSafeStep,
  findAllSafeSequences,
  ManualStepResult,
  runSafetyCheck,
  SafetyCheckResult,
} from '../algorithms/safetyCheck';
import {
  evaluateResourceRequest,
  ResourceRequestEvaluation,
} from '../algorithms/resourceRequest';
import {
  buildStateFromScenario,
  getDefaultScenario,
  SAMPLE_SCENARIOS,
} from '../data/sampleScenarios';
import {
  ACHIEVEMENTS,
  AchievementDef,
  CAMPAIGN_MISSIONS,
  HelpLevel,
  MissionDefinition,
} from '../data/missions';
import { getMissionById, getNextMissionId } from './CampaignManager';
import { XP_VALUES } from './ScoreManager';
import { evaluateNewAchievements } from './AchievementManager';
import { audioEngine } from './audioEngine';
import {
  clearSaveStorage,
  loadSaveFromStorage,
  writeSaveToStorage,
} from './saveManager';
import type { GraphicsQualityTier } from '../scenes/graphicsConfig';
import { readCurrentDeviceCapabilities } from '../utils/deviceCapabilities';
import { SECURITY_DOORS } from '../scenes/worldLayout';
import {
  EnvironmentId,
  ENVIRONMENTS,
  getEnvironmentForMission,
} from '../scenes/environmentRegistry';

export type AppScreen = 'INTRO' | 'PLAYING';
export type GameMode = 'CAMPAIGN' | 'FREEPLAY' | 'TRAINING';

export interface LogEntry {
  id: string;
  timestamp: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'SAFE' | 'UNSAFE' | 'STEP';
  title: string;
  detail: string;
}

export interface ToastNotice {
  id: string;
  kind: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'ACHIEVEMENT';
  title: string;
  message: string;
}

export interface LearningMetrics {
  correctDecisions: number;
  incorrectAttempts: number;
  hintsUsed: number;
  requestsEvaluated: number;
  safeSequencesDiscovered: string[][];
  conceptStats: Record<string, { right: number; wrong: number }>;
}

function makeEmptyLearningMetrics(): LearningMetrics {
  return {
    correctDecisions: 0,
    incorrectAttempts: 0,
    hintsUsed: 0,
    requestsEvaluated: 0,
    safeSequencesDiscovered: [],
    conceptStats: {
      'Need Calculation (Max − Alloc)': { right: 0, wrong: 0 },
      'Resource Request Validation': { right: 0, wrong: 0 },
      'Safe vs Unsafe State Detection': { right: 0, wrong: 0 },
      'Safe Sequence Execution': { right: 0, wrong: 0 },
    },
  };
}

function updateConceptStat(
  metrics: LearningMetrics,
  concept: string,
  correct: boolean,
): LearningMetrics {
  const prev = metrics.conceptStats[concept] ?? { right: 0, wrong: 0 };
  return {
    ...metrics,
    correctDecisions: metrics.correctDecisions + (correct ? 1 : 0),
    incorrectAttempts: metrics.incorrectAttempts + (correct ? 0 : 1),
    conceptStats: {
      ...metrics.conceptStats,
      [concept]: {
        right: prev.right + (correct ? 1 : 0),
        wrong: prev.wrong + (correct ? 0 : 1),
      },
    },
  };
}

export interface MissionCompletePayload {
  mission: MissionDefinition;
  xpEarned: number;
  perfectBonus: number;
  mistakes: number;
  nextMissionId: number | null;
  safeSequenceLabels?: string[];
}

export interface StationPulse {
  processIndex: number;
  kind: 'SAFE' | 'ALLOC' | 'DENIED' | 'COMPLETE';
  ts: number;
}

export interface EnergyTransfer {
  id: string;
  processIndex: number;
  direction: 'TO_SERVER' | 'TO_CORE';
  counts: number[]; // [cpu, ram, bw, ...]
  createdAt: number;
}

export interface ActiveTerminal {
  kind: 'SERVER' | 'BRIEFING' | 'RESOURCE_MONITOR' | 'SECURITY_CONSOLE' | 'DOOR' | 'GENERATOR' | 'PORTAL';
  processIndex?: number;
  doorId?: string;
  portalTargetEnv?: EnvironmentId;
}

export interface NearbyInteractable {
  id: string;
  kind: 'SERVER' | 'BRIEFING' | 'RESOURCE_MONITOR' | 'SECURITY_CONSOLE' | 'DOOR' | 'GENERATOR' | 'PORTAL';
  processIndex?: number;
  doorId?: string;
  portalTargetEnv?: EnvironmentId;
  label: string;
  promptText: string;
  color: string;
  hasAlert?: boolean;
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

let logCounter = 0;
let toastCounter = 0;

function makeLog(type: LogEntry['type'], title: string, detail: string): LogEntry {
  logCounter += 1;
  return {
    id: `log-${logCounter}-${Date.now()}`,
    timestamp: nowTimeStr(),
    type,
    title,
    detail,
  };
}

const loadedSaveBundle = loadSaveFromStorage();
const loadedSave = loadedSaveBundle.data;

// Apply persisted audio settings immediately on startup
audioEngine.setAmbientVolume(loadedSave.settings.ambientVolume);
audioEngine.setSfxVolume(loadedSave.settings.sfxVolume);
audioEngine.setMuted(loadedSave.settings.muted);

function persistProgress(xp: number, completedMissionIds: number[], unlockedAchievements: string[]) {
  const s = useGameStore?.getState?.();
  writeSaveToStorage({
    version: 2,
    updatedAt: new Date().toISOString(),
    currentMissionId: s?.currentMissionId ?? 1,
    completedMissionIds,
    xp,
    unlockedAchievements,
    checkpointZone: s?.currentZoneName ?? 'Central Control Room',
    unlockedDoorIds: s?.unlockedDoorIds ?? [],
    generatorRestored: s?.generatorRestored ?? false,
    validAllocationsCount: s?.validAllocationsCount ?? 0,
    caughtUnsafeRollbackCount: s?.caughtUnsafeRollbackCount ?? 0,
    safeSequencesCompleted: s?.safeSequencesCompleted ?? 0,
    settings: {
      graphicsTier: s?.graphicsTier ?? 'balanced',
      ambientVolume: s?.ambientVolume ?? 0.35,
      sfxVolume: s?.sfxVolume ?? 0.55,
      muted: s?.muted ?? false,
    },
  });
}

const initialScenarioState = buildStateFromScenario(getDefaultScenario());
const initialSafety = runSafetyCheck(initialScenarioState);
const persisted = {
  xp: loadedSave.xp,
  completedMissionIds: loadedSave.completedMissionIds,
  unlockedAchievements: loadedSave.unlockedAchievements,
};

export interface GameStoreState {
  // Navigation & UI
  screen: AppScreen;
  mode: GameMode;
  academicMode: boolean;
  hudCollapsed: boolean;
  paused: boolean;
  showHowToPlay: boolean;
  showAchievements: boolean;
  showSettings: boolean;
  showMissionSelect: boolean;
  showMap: boolean;
  showLearningReport: boolean;
  showGuidanceHelp: boolean;
  autoHintsEnabled: boolean;
  atlasVoiceEnabled: boolean;
  chapterBriefingMissionId: number | null;
  helpLevel: HelpLevel;
  learningMetrics: LearningMetrics;
  isTransitioning: boolean;
  focusedCamera: boolean;
  muted: boolean;
  volume: number;
  ambientVolume: number;
  sfxVolume: number;
  graphicsTier: GraphicsQualityTier;
  hasSavedGame: boolean;
  unlockedDoorIds: string[];
  generatorRestored: boolean;
  isCrouching: boolean;
  currentZoneName: string;
  activeEnvironmentId: EnvironmentId;
  gameOver: boolean;

  // Core Algorithm State
  systemState: SystemState;
  initialSystemState: SystemState;
  safetyResult: SafetyCheckResult;
  lastRequestEval: ResourceRequestEvaluation | null;
  activeScenarioId: string;

  // Interactive Safe Sequence / Step Playback
  workVector: Vector;
  finishFlags: boolean[];
  manualSequence: number[];
  manualSequenceLabels: string[];
  lastManualStep: ManualStepResult | null;
  playbackIndex: number; // -1 means not stepping through safety trace
  autoPlaying: boolean;
  multipleSequencesCount: number;

  // 3D Selection & Visual Feedback
  selectedProcessIndex: number;
  hoveredProcessIndex: number | null;
  stationPulse: StationPulse | null;
  globalAlertState: 'NORMAL' | 'SAFE' | 'UNSAFE';
  energyTransfers: EnergyTransfer[];

  // First-Person Player & Facility Interaction
  playerX: number;
  playerZ: number;
  playerYaw: number;
  isPointerLocked: boolean;
  nearbyTarget: NearbyInteractable | null;
  activeTerminal: ActiveTerminal | null;
  objectiveCollapsed: boolean;
  aiMessage: string;
  aiTone: 'INFO' | 'ALERT' | 'SAFE';

  // Campaign State
  currentMissionId: number;
  completedMissionIds: number[];
  missionMistakes: number;
  inspectedProcessIndices: number[];
  missionValidAllocations: number;
  currentRequestIndex: number;
  resolvedRequestIndices: number[];
  currentSafetyCaseIndex: number;
  resolvedSafetyCaseIndices: number[];
  safetyCasesAllCorrect: boolean;
  hintLevel: number;
  missionCompleteData: MissionCompletePayload | null;
  systemHealth: number;

  // Progression & Stats
  xp: number;
  unlockedAchievements: string[];
  validAllocationsCount: number;
  caughtUnsafeRollbackCount: number;
  safeSequencesCompleted: number;

  // Logs & Toasts
  executionLog: LogEntry[];
  toasts: ToastNotice[];

  // Actions
  enterMode: (mode: GameMode, missionId?: number) => void;
  returnToTitle: () => void;
  toggleAcademicMode: () => void;
  toggleHudCollapsed: () => void;
  setPaused: (v: boolean) => void;
  setShowHowToPlay: (v: boolean) => void;
  setShowAchievements: (v: boolean) => void;
  setShowSettings: (v: boolean) => void;
  setShowMissionSelect: (v: boolean) => void;
  setShowMap: (v: boolean) => void;
  setShowLearningReport: (v: boolean) => void;
  setShowGuidanceHelp: (v: boolean) => void;
  toggleGuidanceHelp: () => void;
  setAutoHintsEnabled: (v: boolean) => void;
  setAtlasVoiceEnabled: (v: boolean) => void;
  dismissChapterBriefing: () => void;
  setHelpLevel: (lvl: HelpLevel) => void;
  recordHintUsed: () => void;
  recordNeedCheck: (correct: boolean) => void;
  toggleFocusedCamera: () => void;
  toggleMute: () => void;
  setVolume: (v: number) => void;
  setAmbientVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  setGraphicsTier: (tier: GraphicsQualityTier) => void;
  setCrouching: (v: boolean) => void;
  setCurrentZoneName: (name: string) => void;
  setEnvironment: (envId: EnvironmentId) => void;
  toggleDoor: (doorId: string) => void;
  restoreGenerator: () => void;
  newGame: () => void;
  continueGame: () => void;
  retryAfterGameOver: () => void;
  saveCheckpoint: () => void;

  // 3D interaction
  selectProcess: (index: number) => void;
  setHoveredProcess: (index: number | null) => void;
  setPlayerPose: (x: number, z: number, yaw: number) => void;
  setPointerLocked: (locked: boolean) => void;
  setNearbyTarget: (target: NearbyInteractable | null) => void;
  openTerminal: (terminal: ActiveTerminal) => void;
  closeTerminal: () => void;
  toggleObjectiveCollapsed: () => void;
  setAiMessage: (msg: string, tone?: 'INFO' | 'ALERT' | 'SAFE') => void;
  spawnEnergyTransfer: (processIndex: number, direction: 'TO_SERVER' | 'TO_CORE', counts: number[]) => void;

  // Core algorithm actions
  submitCustomRequest: (processIndex: number, request: Vector) => ResourceRequestEvaluation;
  attemptManualSafeStep: (processIndex: number) => ManualStepResult;
  resetSafeSequencePuzzle: () => void;
  runFullSafetySimulation: () => SafetyCheckResult;
  stepSafetyTrace: () => void;
  resetSafetyTrace: () => void;
  setAutoPlaying: (v: boolean) => void;

  // Campaign actions
  startMission: (missionId: number) => void;
  nextMission: () => void;
  replayCurrentMission: () => void;
  dismissMissionComplete: () => void;
  decideCampaignRequest: (approve: boolean) => void;
  diagnoseCampaignSafetyCase: (claimSafe: boolean) => void;
  revealHint: () => void;

  // Free Play actions
  loadPresetScenario: (scenarioId: string) => void;
  applyCustomMatrices: (
    allocation: Matrix,
    max: Matrix,
    available: Vector,
    processLabels?: string[],
    resourceLabels?: string[],
  ) => { ok: boolean; errors: string[] };
  generateAndLoadRandom: (numProcesses: number, numResources: number, ensureSafe: boolean) => void;
  resetToInitialState: () => void;

  // Toasts & rewards
  pushToast: (kind: ToastNotice['kind'], title: string, message: string) => void;
  dismissToast: (id: string) => void;
  addXp: (amount: number) => void;
  checkAchievements: () => void;
  appendLog: (type: LogEntry['type'], title: string, detail: string) => void;
  clearLog: () => void;
  resetAllProgress: () => void;
}

function buildSafetyCaseState(mission: MissionDefinition, caseIdx: number): SystemState {
  const sc = mission.safetyCases?.[caseIdx];
  if (!sc) {
    return createSystemState(mission.allocation, mission.max, mission.available);
  }
  return createSystemState(sc.allocation, sc.max, sc.available);
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'INTRO',
  mode: 'CAMPAIGN',
  academicMode: false,
  hudCollapsed: false,
  paused: false,
  showHowToPlay: false,
  showAchievements: false,
  showSettings: false,
  showMissionSelect: false,
  showMap: false,
  showLearningReport: false,
  showGuidanceHelp: false,
  autoHintsEnabled: true,
  atlasVoiceEnabled: false,
  chapterBriefingMissionId: null,
  helpLevel: 'DISCOVERY',
  learningMetrics: makeEmptyLearningMetrics(),
  isTransitioning: false,
  focusedCamera: false,
  muted: loadedSave.settings.muted,
  volume: loadedSave.settings.sfxVolume,
  ambientVolume: loadedSave.settings.ambientVolume,
  sfxVolume: loadedSave.settings.sfxVolume,
  graphicsTier: (() => {
    const caps = readCurrentDeviceCapabilities();
    // Always protect phones from legacy saved 'balanced'/'high' presets that trigger Android whiteout/OOM.
    if (caps.deviceClass === 'mobile') return 'low';
    return loadedSaveBundle.exists ? loadedSave.settings.graphicsTier : caps.recommendedTier;
  })(),
  hasSavedGame: loadedSaveBundle.exists,
  unlockedDoorIds:
    loadedSave.unlockedDoorIds.length > 0
      ? loadedSave.unlockedDoorIds
      : SECURITY_DOORS.filter((d) => d.defaultUnlocked).map((d) => d.id),
  generatorRestored: loadedSave.generatorRestored,
  isCrouching: false,
  currentZoneName: ENVIRONMENTS.ops.name,
  activeEnvironmentId: 'ops',
  gameOver: false,

  systemState: initialScenarioState,
  initialSystemState: initialScenarioState,
  safetyResult: initialSafety,
  lastRequestEval: null,
  activeScenarioId: SAMPLE_SCENARIOS[0].id,

  workVector: [...initialScenarioState.available],
  finishFlags: initialScenarioState.allocation.map(() => false),
  manualSequence: [],
  manualSequenceLabels: [],
  lastManualStep: null,
  playbackIndex: -1,
  autoPlaying: false,
  multipleSequencesCount: findAllSafeSequences(initialScenarioState, 20).count,

  selectedProcessIndex: 0,
  hoveredProcessIndex: null,
  stationPulse: null,
  globalAlertState: initialSafety.isSafe ? 'NORMAL' : 'UNSAFE',
  energyTransfers: [],

  playerX: 0,
  playerZ: 10.6,
  playerYaw: 0,
  isPointerLocked: false,
  nearbyTarget: null,
  activeTerminal: null,
  objectiveCollapsed: false,
  aiMessage: 'Welcome Commander. Walk to each server bay (P0–P4) and press [E] to inspect its resource state.',
  aiTone: 'INFO',

  currentMissionId: 1,
  completedMissionIds: persisted.completedMissionIds,
  missionMistakes: 0,
  inspectedProcessIndices: [],
  missionValidAllocations: 0,
  currentRequestIndex: 0,
  resolvedRequestIndices: [],
  currentSafetyCaseIndex: 0,
  resolvedSafetyCaseIndices: [],
  safetyCasesAllCorrect: true,
  hintLevel: 0,
  missionCompleteData: null,
  systemHealth: 100,

  xp: persisted.xp,
  unlockedAchievements: persisted.unlockedAchievements,
  validAllocationsCount: 0,
  caughtUnsafeRollbackCount: 0,
  safeSequencesCompleted: 0,

  executionLog: [
    makeLog(
      'INFO',
      'CYBER GRID ONLINE',
      `Loaded default 5×3 scenario. Available = [${initialScenarioState.available.join(', ')}].`,
    ),
    makeLog(
      'SAFE',
      'INITIAL SAFETY CHECK',
      `SAFE STATE confirmed. Example sequence: ${initialSafety.safeSequenceLabels.join(' → ')}.`,
    ),
  ],
  toasts: [],

  enterMode: (mode, missionId) => {
    audioEngine.startAmbient();
    audioEngine.playClick();
    if (mode === 'CAMPAIGN') {
      const targetId = missionId ?? get().currentMissionId ?? 1;
      set({ screen: 'PLAYING', mode: 'CAMPAIGN', paused: false, hudCollapsed: false });
      get().startMission(targetId);
      return;
    }
    if (mode === 'FREEPLAY') {
      const scenario = getDefaultScenario();
      const state = buildStateFromScenario(scenario);
      const safety = runSafetyCheck(state);
      const allSeq = findAllSafeSequences(state, 20);
      set({
        screen: 'PLAYING',
        mode: 'FREEPLAY',
        paused: false,
        hudCollapsed: false,
        missionCompleteData: null,
        systemState: state,
        initialSystemState: state,
        safetyResult: safety,
        activeScenarioId: scenario.id,
        workVector: [...state.available],
        finishFlags: state.allocation.map(() => false),
        manualSequence: [],
        manualSequenceLabels: [],
        lastManualStep: null,
        lastRequestEval: null,
        playbackIndex: -1,
        autoPlaying: false,
        selectedProcessIndex: 0,
        globalAlertState: safety.isSafe ? 'NORMAL' : 'UNSAFE',
        multipleSequencesCount: allSeq.count,
      });
      get().appendLog(
        'INFO',
        'FREE PLAY ACTIVATED',
        `Loaded ${scenario.name}. Modify matrices, test requests, or step through Safety Algorithm.`,
      );
      return;
    }
    // TRAINING
    set({
      screen: 'PLAYING',
      mode: 'TRAINING',
      paused: false,
      hudCollapsed: false,
      missionCompleteData: null,
    });
  },

  returnToTitle: () => {
    audioEngine.playClick();
    set({
      screen: 'INTRO',
      paused: false,
      autoPlaying: false,
      showHowToPlay: false,
      showAchievements: false,
      missionCompleteData: null,
    });
  },

  toggleAcademicMode: () => {
    audioEngine.playClick();
    set((s) => ({ academicMode: !s.academicMode }));
  },

  toggleHudCollapsed: () => {
    audioEngine.playClick();
    set((s) => ({ hudCollapsed: !s.hudCollapsed }));
  },

  setPaused: (v) => {
    audioEngine.playClick();
    set({ paused: v, autoPlaying: false });
  },

  setShowHowToPlay: (v) => {
    audioEngine.playClick();
    set({ showHowToPlay: v });
  },

  setShowAchievements: (v) => {
    audioEngine.playClick();
    set({ showAchievements: v });
  },

  setShowSettings: (v) => {
    audioEngine.playClick();
    set({ showSettings: v });
  },

  setShowMissionSelect: (v) => {
    audioEngine.playClick();
    set({ showMissionSelect: v });
  },

  setShowMap: (v) => {
    audioEngine.playClick();
    set({ showMap: v });
  },

  setShowLearningReport: (v) => {
    audioEngine.playClick();
    set({ showLearningReport: v });
  },

  setShowGuidanceHelp: (v) => {
    audioEngine.playClick();
    set({ showGuidanceHelp: v });
  },

  toggleGuidanceHelp: () => {
    audioEngine.playClick();
    set((s) => ({ showGuidanceHelp: !s.showGuidanceHelp }));
  },

  setAutoHintsEnabled: (v) => {
    audioEngine.playClick();
    set({ autoHintsEnabled: v });
  },

  setAtlasVoiceEnabled: (v) => {
    audioEngine.playClick();
    set({ atlasVoiceEnabled: v });
    if (v && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const msg = new SpeechSynthesisUtterance('ATLAS voice guidance online.');
      msg.rate = 1.04;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(msg);
    }
  },

  dismissChapterBriefing: () => {
    audioEngine.playClick();
    set({ chapterBriefingMissionId: null });
  },

  setHelpLevel: (lvl) => {
    audioEngine.playClick();
    set({ helpLevel: lvl });
  },

  recordHintUsed: () => {
    audioEngine.playClick();
    set((s) => ({
      learningMetrics: {
        ...s.learningMetrics,
        hintsUsed: s.learningMetrics.hintsUsed + 1,
      },
    }));
  },

  recordNeedCheck: (correct) => {
    set((s) => ({
      learningMetrics: updateConceptStat(s.learningMetrics, 'Need Calculation (Max − Alloc)', correct),
    }));
  },

  toggleFocusedCamera: () => {
    audioEngine.playClick();
    set((s) => ({ focusedCamera: !s.focusedCamera }));
  },

  toggleMute: () => {
    const next = !get().muted;
    audioEngine.setMuted(next);
    set({ muted: next });
    persistProgress(get().xp, get().completedMissionIds, get().unlockedAchievements);
  },

  setVolume: (v) => {
    audioEngine.setVolume(v);
    set({ volume: v, sfxVolume: v, ambientVolume: v * 0.7, muted: v === 0 });
    persistProgress(get().xp, get().completedMissionIds, get().unlockedAchievements);
  },

  setAmbientVolume: (v) => {
    audioEngine.setAmbientVolume(v);
    set({ ambientVolume: v });
    persistProgress(get().xp, get().completedMissionIds, get().unlockedAchievements);
  },

  setSfxVolume: (v) => {
    audioEngine.setSfxVolume(v);
    set({ sfxVolume: v, volume: v });
    persistProgress(get().xp, get().completedMissionIds, get().unlockedAchievements);
  },

  setGraphicsTier: (tier) => {
    audioEngine.playClick();
    set({ graphicsTier: tier });
    persistProgress(get().xp, get().completedMissionIds, get().unlockedAchievements);
    get().pushToast('INFO', `Graphics: ${tier.toUpperCase()}`, `Switched rendering preset to ${tier}.`);
  },

  setCrouching: (v) => set({ isCrouching: v }),

  setCurrentZoneName: (name) => {
    if (get().currentZoneName !== name) {
      set({ currentZoneName: name });
    }
  },

  setEnvironment: (envId) => {
    if (get().activeEnvironmentId === envId && get().screen === 'PLAYING') {
      set({ showMap: false, paused: false });
      return;
    }
    audioEngine.playDoorToggle(true);
    const cfg = ENVIRONMENTS[envId];
    set({ isTransitioning: true, showMap: false, paused: false, nearbyTarget: null, activeTerminal: null });
    setTimeout(() => {
      set({
        activeEnvironmentId: envId,
        currentZoneName: cfg.name,
        playerX: cfg.spawn.x,
        playerZ: cfg.spawn.z,
        playerYaw: cfg.spawn.yaw,
        nearbyTarget: null,
        activeTerminal: null,
      });
      get().setAiMessage(`Entered ${cfg.name} — ${cfg.subtitle}.`, 'INFO');
      get().appendLog('INFO', `SECTOR: ${cfg.name.toUpperCase()}`, `Loaded Blender GLB: ${cfg.glbUrl}`);
      setTimeout(() => set({ isTransitioning: false }), 180);
    }, 170);
  },

  toggleDoor: (doorId) => {
    const s = get();
    const isOpen = s.unlockedDoorIds.includes(doorId);
    const next = isOpen
      ? s.unlockedDoorIds.filter((id) => id !== doorId)
      : [...s.unlockedDoorIds, doorId];
    audioEngine.playDoorToggle(!isOpen);
    set({ unlockedDoorIds: next });
    const door = SECURITY_DOORS.find((d) => d.id === doorId);
    get().pushToast(
      isOpen ? 'INFO' : 'SUCCESS',
      `${door?.label ?? 'SECURITY DOOR'} ${isOpen ? 'SEALED' : 'OPENED'}`,
      isOpen ? 'Door locked.' : 'Corridor access granted.',
    );
    get().appendLog('INFO', `DOOR ${isOpen ? 'CLOSED' : 'OPENED'}`, door?.label ?? doorId);
    persistProgress(s.xp, s.completedMissionIds, s.unlockedAchievements);
  },

  restoreGenerator: () => {
    const s = get();
    if (s.generatorRestored) {
      audioEngine.playClick();
      get().pushToast('INFO', 'Generator Online', 'Auxiliary power is already running at 100%.');
      return;
    }
    audioEngine.playGeneratorRestore();
    set({
      generatorRestored: true,
      systemHealth: Math.min(100, s.systemHealth + 25),
      globalAlertState: 'SAFE',
    });
    get().addXp(150);
    get().pushToast(
      'SUCCESS',
      'Auxiliary Power Restored! +150 XP',
      'Facility reserve feeds online. Network integrity boosted +25%.',
    );
    get().appendLog('SAFE', 'GENERATOR RESTORED', 'Auxiliary power unit online in Maintenance Area.');
    get().setAiMessage('Auxiliary generator online! All corridor feeds and Main Server Hall stabilized.', 'SAFE');
    persistProgress(get().xp, get().completedMissionIds, get().unlockedAchievements);
  },

  newGame: () => {
    clearSaveStorage();
    audioEngine.startAmbient();
    audioEngine.playClick();
    set({
      xp: 0,
      completedMissionIds: [],
      unlockedAchievements: [],
      validAllocationsCount: 0,
      caughtUnsafeRollbackCount: 0,
      safeSequencesCompleted: 0,
      generatorRestored: false,
      unlockedDoorIds: SECURITY_DOORS.filter((d) => d.defaultUnlocked).map((d) => d.id),
      hasSavedGame: false,
      gameOver: false,
    });
    get().enterMode('CAMPAIGN', 1);
  },

  continueGame: () => {
    const targetMission = get().currentMissionId || 1;
    get().enterMode('CAMPAIGN', targetMission);
  },

  retryAfterGameOver: () => {
    audioEngine.playClick();
    set({ gameOver: false, systemHealth: 100 });
    get().replayCurrentMission();
  },

  saveCheckpoint: () => {
    const s = get();
    persistProgress(s.xp, s.completedMissionIds, s.unlockedAchievements);
    set({ hasSavedGame: true });
    get().pushToast('SUCCESS', 'Checkpoint Saved', `Saved at ${s.currentZoneName} (M-0${s.currentMissionId}).`);
  },

  selectProcess: (index) => {
    const state = get();
    if (index < 0 || index >= state.systemState.allocation.length) return;
    audioEngine.playSelectStation();

    const mission = getMissionById(state.currentMissionId);
    let inspected = state.inspectedProcessIndices;
    if (
      state.mode === 'CAMPAIGN' &&
      mission.kind === 'INSPECT_SYSTEMS' &&
      !inspected.includes(index)
    ) {
      inspected = [...inspected, index];
      get().addXp(XP_VALUES.INSPECT_STATION);
      get().appendLog(
        'INFO',
        `INSPECTED ${state.systemState.processLabels[index]}`,
        `Allocation [${state.systemState.allocation[index].join(', ')}] | Max [${state.systemState.max[index].join(', ')}] | Need [${state.systemState.need[index].join(', ')}].`,
      );
    }

    set({
      selectedProcessIndex: index,
      inspectedProcessIndices: inspected,
    });

    // Check Mission 1 completion
    if (
      state.mode === 'CAMPAIGN' &&
      mission.kind === 'INSPECT_SYSTEMS' &&
      !state.missionCompleteData &&
      inspected.length >= (mission.requiredInspections ?? state.systemState.allocation.length)
    ) {
      completeMission(set, get, mission);
    }
  },

  setHoveredProcess: (index) => set({ hoveredProcessIndex: index }),

  setPlayerPose: (x, z, yaw) => set({ playerX: x, playerZ: z, playerYaw: yaw }),

  setPointerLocked: (locked) => set({ isPointerLocked: locked }),

  setNearbyTarget: (target) => set({ nearbyTarget: target }),

  openTerminal: (terminal) => {
    if (terminal.kind === 'PORTAL' && terminal.portalTargetEnv) {
      get().setEnvironment(terminal.portalTargetEnv);
      return;
    }
    audioEngine.playSelectStation();
    if (terminal.kind === 'DOOR' && terminal.doorId) {
      get().toggleDoor(terminal.doorId);
      return;
    }
    if (terminal.kind === 'GENERATOR') {
      get().restoreGenerator();
      return;
    }
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (terminal.kind === 'SECURITY_CONSOLE') {
      set({ academicMode: true, activeTerminal: null });
      return;
    }
    if (terminal.kind === 'SERVER' && terminal.processIndex !== undefined) {
      const idx = terminal.processIndex;
      set({ activeTerminal: terminal, selectedProcessIndex: idx });
      get().selectProcess(idx);
      return;
    }
    set({ activeTerminal: terminal });
  },

  closeTerminal: () => {
    audioEngine.playClick();
    set({ activeTerminal: null });
  },

  toggleObjectiveCollapsed: () => {
    audioEngine.playClick();
    set((s) => ({ objectiveCollapsed: !s.objectiveCollapsed }));
  },

  setAiMessage: (msg, tone = 'INFO') => set({ aiMessage: msg, aiTone: tone }),

  spawnEnergyTransfer: (processIndex, direction, counts) => {
    const id = `et-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    set((s) => ({
      energyTransfers: [
        ...s.energyTransfers.filter((t) => now - t.createdAt < 2600),
        { id, processIndex, direction, counts: [...counts], createdAt: now },
      ],
    }));
  },

  submitCustomRequest: (processIndex, request) => {
    const state = get();
    const evalResult = evaluateResourceRequest(state.systemState, processIndex, request);
    const label = evalResult.processLabel;

    if (evalResult.granted) {
      audioEngine.playAllocate();
      const nextState = evalResult.resultingState;
      const safety = evalResult.safetyResult ?? runSafetyCheck(nextState);
      const allSeq = findAllSafeSequences(nextState, 20);
      const validAllocCount = state.validAllocationsCount + 1;
      const missionValidAlloc = state.missionValidAllocations + 1;

      set({
        systemState: nextState,
        safetyResult: safety,
        lastRequestEval: evalResult,
        workVector: [...nextState.available],
        finishFlags: nextState.allocation.map(() => false),
        manualSequence: [],
        manualSequenceLabels: [],
        lastManualStep: null,
        playbackIndex: -1,
        autoPlaying: false,
        stationPulse: { processIndex, kind: 'ALLOC', ts: Date.now() },
        globalAlertState: 'SAFE',
        validAllocationsCount: validAllocCount,
        missionValidAllocations: missionValidAlloc,
        multipleSequencesCount: allSeq.count,
      });

      get().spawnEnergyTransfer(processIndex, 'TO_SERVER', request);
      get().setAiMessage(
        `Request GRANTED for ${label}. Dispatching [${request.join(', ')}] units from central core.`,
        'SAFE',
      );

      get().appendLog('SAFE', `GRANTED ${label} [${request.join(', ')}]`, evalResult.reason);
      get().pushToast(
        'SUCCESS',
        `Request Granted: ${label}`,
        `Allocated [${request.join(', ')}]. Network remains SAFE.`,
      );
      get().addXp(XP_VALUES.CORRECT_RESOURCE_DECISION);
      get().checkAchievements();

      // Check Mission 2 completion
      const mission = getMissionById(state.currentMissionId);
      if (
        state.mode === 'CAMPAIGN' &&
        mission.kind === 'ALLOCATE_CONTROL' &&
        !state.missionCompleteData &&
        missionValidAlloc >= (mission.allocationTarget?.minTotalGrant ?? 1)
      ) {
        completeMission(set, get, mission, safety.safeSequenceLabels);
      }
    } else if (evalResult.outcome === 'DENIED_UNSAFE_ROLLBACK') {
      audioEngine.playUnsafeAlarm();
      const caught = state.caughtUnsafeRollbackCount + 1;
      set({
        lastRequestEval: evalResult,
        stationPulse: { processIndex, kind: 'DENIED', ts: Date.now() },
        globalAlertState: 'UNSAFE',
        caughtUnsafeRollbackCount: caught,
      });
      get().appendLog('UNSAFE', `ROLLED BACK ${label} [${request.join(', ')}]`, evalResult.reason);
      get().pushToast(
        'WARNING',
        `Unsafe State Avoided!`,
        `Tentative allocation to ${label} rolled back to preserve safety.`,
      );
      get().checkAchievements();
      setTimeout(() => {
        if (get().globalAlertState === 'UNSAFE' && get().safetyResult.isSafe) {
          set({ globalAlertState: 'NORMAL' });
        }
      }, 2200);
    } else {
      audioEngine.playWarning();
      set({
        lastRequestEval: evalResult,
        stationPulse: { processIndex, kind: 'DENIED', ts: Date.now() },
      });
      get().appendLog('ERROR', `DENIED ${label} [${request.join(', ')}]`, evalResult.reason);
      get().pushToast('ERROR', `Request Rejected: ${label}`, evalResult.reason);
    }

    return evalResult;
  },

  attemptManualSafeStep: (processIndex) => {
    const state = get();
    const res = evaluateManualSafeStep(
      state.systemState,
      state.finishFlags,
      state.workVector,
      processIndex,
    );

    if (res.alreadyFinished) {
      audioEngine.playClick();
      set({ lastManualStep: res });
      get().pushToast('INFO', `${res.processLabel} Complete`, 'This system already finished.');
      return res;
    }

    if (!res.eligible) {
      audioEngine.playWarning();
      const nextMistakes = state.missionMistakes + 1;
      const nextHealth =
        state.mode === 'CAMPAIGN' ? Math.max(10, state.systemHealth - 10) : state.systemHealth;
      set({
        lastManualStep: res,
        missionMistakes: nextMistakes,
        systemHealth: nextHealth,
        stationPulse: { processIndex, kind: 'DENIED', ts: Date.now() },
        learningMetrics: updateConceptStat(state.learningMetrics, 'Safe Sequence Execution', false),
      });
      get().appendLog('WARNING', `BLOCKED: ${res.processLabel}`, res.explanation);
      get().pushToast(
        'WARNING',
        `${res.processLabel} Cannot Execute`,
        res.failingDetails.join(' | '),
      );
      return res;
    }

    // Eligible! Execute and release allocation into Work
    audioEngine.playSafeConfirm();
    get().spawnEnergyTransfer(processIndex, 'TO_CORE', res.allocation);
    const nextSeq = [...state.manualSequence, processIndex];
    const nextSeqLabels = [...state.manualSequenceLabels, res.processLabel];
    const allFinished = res.finishAfter.every(Boolean);

    set({
      workVector: res.workAfter,
      finishFlags: res.finishAfter,
      manualSequence: nextSeq,
      manualSequenceLabels: nextSeqLabels,
      lastManualStep: res,
      selectedProcessIndex: processIndex,
      stationPulse: { processIndex, kind: 'COMPLETE', ts: Date.now() },
      globalAlertState: allFinished ? 'SAFE' : 'NORMAL',
      learningMetrics: updateConceptStat(state.learningMetrics, 'Safe Sequence Execution', true),
      aiMessage: allFinished
        ? `All stations verified! Safe Sequence: ${nextSeqLabels.join(' → ')}. Network fully operational.`
        : `${res.processLabel} executed! Returning [${res.allocation.join(', ')}] to central pool -> Work [${res.workAfter.join(', ')}].`,
      aiTone: 'SAFE',
    });

    get().appendLog('SAFE', `EXECUTED ${res.processLabel}`, res.explanation);
    get().addXp(XP_VALUES.CORRECT_SAFE_SEQUENCE_STEP);

    if (allFinished) {
      const doneSeqs = state.safeSequencesCompleted + 1;
      const sig = nextSeqLabels.join('→');
      const prevSeqs = get().learningMetrics.safeSequencesDiscovered;
      const alreadyFound = prevSeqs.some((s) => s.join('→') === sig);
      set({
        safeSequencesCompleted: doneSeqs,
        learningMetrics: {
          ...get().learningMetrics,
          safeSequencesDiscovered: alreadyFound ? prevSeqs : [...prevSeqs, [...nextSeqLabels]],
        },
      });
      get().appendLog(
        'SAFE',
        'SAFE SEQUENCE VERIFIED',
        `Complete order: ${nextSeqLabels.join(' → ')}. Final Work = [${res.workAfter.join(', ')}].`,
      );
      get().pushToast(
        'SUCCESS',
        'Safe Sequence Complete!',
        `Sequence: ${nextSeqLabels.join(' → ')}`,
      );
      get().checkAchievements();

      const mission = getMissionById(state.currentMissionId);
      if (
        state.mode === 'CAMPAIGN' &&
        (mission.kind === 'SAFE_SEQUENCE_PUZZLE' || mission.kind === 'FINAL_CHALLENGE') &&
        !state.missionCompleteData
      ) {
        completeMission(set, get, mission, nextSeqLabels);
      }
    } else {
      get().pushToast(
        'SUCCESS',
        `${res.processLabel} Finished`,
        `Work updated to [${res.workAfter.join(', ')}].`,
      );
    }

    return res;
  },

  resetSafeSequencePuzzle: () => {
    audioEngine.playClick();
    const st = get().systemState;
    set({
      workVector: [...st.available],
      finishFlags: st.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      playbackIndex: -1,
      autoPlaying: false,
      globalAlertState: get().safetyResult.isSafe ? 'NORMAL' : 'UNSAFE',
    });
    get().appendLog('INFO', 'SEQUENCE RESET', `Work reset to Available [${st.available.join(', ')}].`);
  },

  runFullSafetySimulation: () => {
    const st = get().systemState;
    const result = runSafetyCheck(st);
    const allSeq = findAllSafeSequences(st, 20);
    if (result.isSafe) {
      audioEngine.playSafeConfirm();
      set({
        safetyResult: result,
        multipleSequencesCount: allSeq.count,
        workVector: [...result.finalWork],
        finishFlags: [...result.finish],
        manualSequence: [...result.safeSequence],
        manualSequenceLabels: [...result.safeSequenceLabels],
        playbackIndex: Math.max(0, result.steps.length - 1),
        autoPlaying: false,
        globalAlertState: 'SAFE',
      });
      get().appendLog('SAFE', 'SAFETY CHECK PASSED', result.summary);
    } else {
      audioEngine.playUnsafeAlarm();
      set({
        safetyResult: result,
        multipleSequencesCount: 0,
        workVector: [...result.finalWork],
        finishFlags: [...result.finish],
        manualSequence: [...result.safeSequence],
        manualSequenceLabels: [...result.safeSequenceLabels],
        playbackIndex: Math.max(0, result.steps.length - 1),
        autoPlaying: false,
        globalAlertState: 'UNSAFE',
      });
      get().appendLog('UNSAFE', 'UNSAFE STATE DETECTED', result.summary);
    }
    return result;
  },

  stepSafetyTrace: () => {
    const state = get();
    const safety = state.safetyResult;
    const nextIdx = state.playbackIndex + 1;

    if (nextIdx >= safety.steps.length) {
      set({ autoPlaying: false });
      return;
    }

    const step = safety.steps[nextIdx];
    if (step.action === 'EXECUTED') {
      audioEngine.playAllocate();
    } else {
      audioEngine.playWarning();
    }

    set({
      playbackIndex: nextIdx,
      selectedProcessIndex: step.processIndex,
      workVector: step.workAfter ? [...step.workAfter] : [...step.workBefore],
      finishFlags: [...step.finishAfter],
      manualSequence: [...step.sequenceSoFar],
      manualSequenceLabels: [...step.sequenceLabelsSoFar],
      stationPulse: {
        processIndex: step.processIndex,
        kind: step.action === 'EXECUTED' ? 'COMPLETE' : 'DENIED',
        ts: Date.now(),
      },
      globalAlertState:
        nextIdx === safety.steps.length - 1
          ? safety.isSafe
            ? 'SAFE'
            : 'UNSAFE'
          : 'NORMAL',
    });

    get().appendLog(
      step.action === 'EXECUTED' ? 'SAFE' : 'STEP',
      `STEP ${step.stepNumber}: ${step.processLabel}`,
      step.explanation,
    );

    if (nextIdx === safety.steps.length - 1) {
      set({ autoPlaying: false });
      if (safety.isSafe) {
        audioEngine.playSafeConfirm();
        get().pushToast('SUCCESS', 'Safety Check Complete', safety.summary);
      } else {
        audioEngine.playUnsafeAlarm();
        get().pushToast('WARNING', 'Unsafe State Detected', safety.summary);
      }
    }
  },

  resetSafetyTrace: () => {
    audioEngine.playClick();
    const st = get().systemState;
    set({
      playbackIndex: -1,
      autoPlaying: false,
      workVector: [...st.available],
      finishFlags: st.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      globalAlertState: get().safetyResult.isSafe ? 'NORMAL' : 'UNSAFE',
    });
  },

  setAutoPlaying: (v) => set({ autoPlaying: v }),

  startMission: (missionId) => {
    const mission = getMissionById(missionId);
    const state =
      mission.kind === 'SAFETY_EVALUATION'
        ? buildSafetyCaseState(mission, 0)
        : createSystemState(mission.allocation, mission.max, mission.available);
    const safety = runSafetyCheck(state);
    const allSeq = findAllSafeSequences(state, 20);

    set({
      mode: 'CAMPAIGN',
      currentMissionId: mission.id,
      systemState: state,
      initialSystemState: state,
      safetyResult: safety,
      lastRequestEval: null,
      workVector: [...state.available],
      finishFlags: state.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      playbackIndex: -1,
      autoPlaying: false,
      multipleSequencesCount: allSeq.count,
      selectedProcessIndex: mission.requests?.[0]?.processIndex ?? 0,
      globalAlertState: safety.isSafe ? 'NORMAL' : 'UNSAFE',
      missionMistakes: 0,
      inspectedProcessIndices: [],
      missionValidAllocations: 0,
      currentRequestIndex: 0,
      resolvedRequestIndices: [],
      currentSafetyCaseIndex: 0,
      resolvedSafetyCaseIndices: [],
      safetyCasesAllCorrect: true,
      hintLevel: 0,
      missionCompleteData: null,
      chapterBriefingMissionId: mission.id,
      helpLevel: mission.helpLevelDefault ?? 'DISCOVERY',
      systemHealth: 100,
      activeTerminal: null,
      activeEnvironmentId: getEnvironmentForMission(mission.id),
      currentZoneName: ENVIRONMENTS[getEnvironmentForMission(mission.id)].name,
      playerX: ENVIRONMENTS[getEnvironmentForMission(mission.id)].spawn.x,
      playerZ: ENVIRONMENTS[getEnvironmentForMission(mission.id)].spawn.z,
      playerYaw: ENVIRONMENTS[getEnvironmentForMission(mission.id)].spawn.yaw,
      aiMessage:
        mission.requests && mission.requests.length > 0
          ? `ALERT: Proceed to ${state.processLabels[mission.requests[0].processIndex]} and press [E] to triage its pending resource request.`
          : mission.kind === 'SAFE_SEQUENCE_PUZZLE' || mission.kind === 'FINAL_CHALLENGE'
            ? `Safety verification active! Walk to a server where Need <= Work [${state.available.join(', ')}] and press [E].`
            : `Walk to each server station (P0–P4) and press [E] to inspect its resource requirements.`,
      aiTone: mission.requests && mission.requests.length > 0 ? 'ALERT' : 'INFO',
    });

    get().appendLog('INFO', `MISSION ${mission.code}: ${mission.title}`, mission.storyIntro);
  },

  nextMission: () => {
    const nextId = getNextMissionId(get().currentMissionId);
    if (nextId !== null) {
      audioEngine.playClick();
      get().startMission(nextId);
    } else {
      set({ missionCompleteData: null });
      get().enterMode('FREEPLAY');
    }
  },

  replayCurrentMission: () => {
    audioEngine.playClick();
    get().startMission(get().currentMissionId);
  },

  dismissMissionComplete: () => set({ missionCompleteData: null }),

  decideCampaignRequest: (approve) => {
    const state = get();
    const mission = getMissionById(state.currentMissionId);
    const requests = mission.requests ?? [];
    const reqDef = requests[state.currentRequestIndex];
    if (!reqDef) return;

    const evalResult = evaluateResourceRequest(
      state.systemState,
      reqDef.processIndex,
      reqDef.request,
    );
    const playerCorrect = approve === evalResult.granted;

    // Catching an unsafe rollback counts toward DEADLOCK PREVENTER achievement!
    if (evalResult.outcome === 'DENIED_UNSAFE_ROLLBACK' && !approve) {
      set((s) => ({ caughtUnsafeRollbackCount: s.caughtUnsafeRollbackCount + 1 }));
    }

    if (playerCorrect) {
      audioEngine.playSafeConfirm();
      const nextState = evalResult.granted ? evalResult.resultingState : state.systemState;
      const nextSafety = runSafetyCheck(nextState);
      const nextResolved = [...state.resolvedRequestIndices, state.currentRequestIndex];
      const nextReqIdx = state.currentRequestIndex + 1;

      if (evalResult.granted) {
        get().spawnEnergyTransfer(reqDef.processIndex, 'TO_SERVER', reqDef.request);
      }

      const nextTargetLabel =
        requests[nextReqIdx] !== undefined
          ? nextState.processLabels[requests[nextReqIdx].processIndex]
          : null;

      const nextReqConcept =
        evalResult.outcome === 'DENIED_UNSAFE_ROLLBACK'
          ? 'Safe vs Unsafe State Detection'
          : 'Resource Request Validation';
      const updatedMetrics = updateConceptStat(state.learningMetrics, nextReqConcept, true);
      set({
        systemState: nextState,
        safetyResult: nextSafety,
        lastRequestEval: evalResult,
        workVector: [...nextState.available],
        finishFlags: nextState.allocation.map(() => false),
        resolvedRequestIndices: nextResolved,
        currentRequestIndex: nextReqIdx,
        selectedProcessIndex: requests[nextReqIdx]?.processIndex ?? reqDef.processIndex,
        learningMetrics: {
          ...updatedMetrics,
          requestsEvaluated: updatedMetrics.requestsEvaluated + 1,
        },
        stationPulse: {
          processIndex: reqDef.processIndex,
          kind: evalResult.granted ? 'ALLOC' : 'SAFE',
          ts: Date.now(),
        },
        globalAlertState: evalResult.outcome === 'DENIED_UNSAFE_ROLLBACK' ? 'SAFE' : 'NORMAL',
        aiMessage: nextTargetLabel
          ? `Protocol verified! Proceed to ${nextTargetLabel} — incoming request pending.`
          : `All requests resolved! Network remains in a SAFE state.`,
        aiTone: nextTargetLabel ? 'ALERT' : 'SAFE',
      });

      get().addXp(XP_VALUES.CORRECT_RESOURCE_DECISION);
      get().appendLog(
        'SAFE',
        `CORRECT DECISION (${approve ? 'APPROVE' : 'DENY'}) — ${evalResult.processLabel}`,
        evalResult.reason,
      );
      get().pushToast(
        'SUCCESS',
        'Correct Protocol Decision! +100 XP',
        evalResult.granted
          ? `Granted [${reqDef.request.join(', ')}] safely.`
          : `Correctly blocked ${evalResult.processLabel}.`,
      );
      get().checkAchievements();

      if (nextResolved.length >= requests.length && !state.missionCompleteData) {
        completeMission(set, get, mission, nextSafety.safeSequenceLabels);
      }
    } else {
      audioEngine.playUnsafeAlarm();
      const nextHealth = Math.max(15, state.systemHealth - 15);
      const wrongConcept =
        evalResult.outcome === 'DENIED_UNSAFE_ROLLBACK'
          ? 'Safe vs Unsafe State Detection'
          : 'Resource Request Validation';
      const wrongMetrics = updateConceptStat(state.learningMetrics, wrongConcept, false);
      set({
        lastRequestEval: evalResult,
        missionMistakes: state.missionMistakes + 1,
        systemHealth: nextHealth,
        learningMetrics: {
          ...wrongMetrics,
          requestsEvaluated: wrongMetrics.requestsEvaluated + 1,
        },
        stationPulse: {
          processIndex: reqDef.processIndex,
          kind: 'DENIED',
          ts: Date.now(),
        },
        globalAlertState: 'UNSAFE',
      });
      get().appendLog(
        'ERROR',
        `INCORRECT DECISION (${approve ? 'APPROVED' : 'DENIED'}) — ${evalResult.processLabel}`,
        evalResult.reason,
      );
      get().pushToast(
        'ERROR',
        approve ? 'Unsafe Approval Blocked!' : 'Unnecessary Rejection!',
        evalResult.reason,
      );
      setTimeout(() => {
        if (get().globalAlertState === 'UNSAFE') {
          set({ globalAlertState: 'NORMAL' });
        }
      }, 2200);
    }
  },

  diagnoseCampaignSafetyCase: (claimSafe) => {
    const state = get();
    const mission = getMissionById(state.currentMissionId);
    const cases = mission.safetyCases ?? [];
    const sc = cases[state.currentSafetyCaseIndex];
    if (!sc) return;

    const caseState = buildSafetyCaseState(mission, state.currentSafetyCaseIndex);
    const safety = runSafetyCheck(caseState);
    const correct = claimSafe === safety.isSafe;

    if (correct) {
      audioEngine.playSafeConfirm();
      const nextResolved = [...state.resolvedSafetyCaseIndices, state.currentSafetyCaseIndex];
      const nextIdx = state.currentSafetyCaseIndex + 1;

      get().addXp(XP_VALUES.CORRECT_RESOURCE_DECISION);
      get().appendLog(
        'SAFE',
        `DIAGNOSIS CORRECT: ${sc.title}`,
        `Actual status: ${safety.isSafe ? 'SAFE' : 'UNSAFE'}. ${safety.summary}`,
      );
      get().pushToast(
        'SUCCESS',
        'Correct Diagnosis! +100 XP',
        `${sc.title} is ${safety.isSafe ? 'SAFE' : 'UNSAFE'}.`,
      );

      if (nextResolved.length >= cases.length) {
        set({
          resolvedSafetyCaseIndices: nextResolved,
          currentSafetyCaseIndex: nextIdx,
          safetyResult: safety,
          systemState: caseState,
        });
        get().checkAchievements();
        completeMission(set, get, mission, safety.safeSequenceLabels);
      } else {
        const upcomingState = buildSafetyCaseState(mission, nextIdx);
        const upcomingSafety = runSafetyCheck(upcomingState);
        set({
          resolvedSafetyCaseIndices: nextResolved,
          currentSafetyCaseIndex: nextIdx,
          systemState: upcomingState,
          initialSystemState: upcomingState,
          safetyResult: upcomingSafety,
          workVector: [...upcomingState.available],
          finishFlags: upcomingState.allocation.map(() => false),
          manualSequence: [],
          manualSequenceLabels: [],
          playbackIndex: -1,
          globalAlertState: upcomingSafety.isSafe ? 'NORMAL' : 'UNSAFE',
        });
      }
    } else {
      audioEngine.playWarning();
      set({
        missionMistakes: state.missionMistakes + 1,
        safetyCasesAllCorrect: false,
        systemHealth: Math.max(15, state.systemHealth - 15),
        globalAlertState: 'UNSAFE',
      });
      get().appendLog(
        'WARNING',
        `MISDIAGNOSIS: ${sc.title}`,
        `You answered ${claimSafe ? 'SAFE' : 'UNSAFE'}. Try tracing Need <= Work step by step in Academic Mode.`,
      );
      get().pushToast(
        'WARNING',
        'Diagnosis Mismatch',
        'Check Need <= Work for every unfinished process and try again.',
      );
    }
  },

  revealHint: () => {
    audioEngine.playClick();
    const mission = getMissionById(get().currentMissionId);
    set((s) => ({
      hintLevel: Math.min(mission.hints.length, s.hintLevel + 1),
      learningMetrics: {
        ...s.learningMetrics,
        hintsUsed: s.learningMetrics.hintsUsed + 1,
      },
    }));
  },

  loadPresetScenario: (scenarioId) => {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    audioEngine.playClick();
    const state = buildStateFromScenario(scenario);
    const safety = runSafetyCheck(state);
    const allSeq = findAllSafeSequences(state, 20);
    set({
      activeScenarioId: scenario.id,
      systemState: state,
      initialSystemState: state,
      safetyResult: safety,
      lastRequestEval: null,
      workVector: [...state.available],
      finishFlags: state.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      playbackIndex: -1,
      autoPlaying: false,
      selectedProcessIndex: 0,
      multipleSequencesCount: allSeq.count,
      globalAlertState: safety.isSafe ? 'NORMAL' : 'UNSAFE',
    });
    get().appendLog('INFO', `LOADED PRESET: ${scenario.name}`, safety.summary);
  },

  applyCustomMatrices: (allocation, max, available, processLabels, resourceLabels) => {
    const validation = validateSystemInputs(allocation, max, available);
    if (!validation.valid) {
      audioEngine.playWarning();
      get().pushToast('ERROR', 'Invalid Matrix Input', validation.errors[0]);
      return { ok: false, errors: validation.errors };
    }
    const state = createSystemState(allocation, max, available, processLabels, resourceLabels);
    const safety = runSafetyCheck(state);
    const allSeq = findAllSafeSequences(state, 20);

    if (safety.isSafe) audioEngine.playSafeConfirm();
    else audioEngine.playUnsafeAlarm();

    set({
      activeScenarioId: 'custom',
      systemState: state,
      initialSystemState: state,
      safetyResult: safety,
      lastRequestEval: null,
      workVector: [...state.available],
      finishFlags: state.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      playbackIndex: -1,
      autoPlaying: false,
      selectedProcessIndex: 0,
      multipleSequencesCount: allSeq.count,
      globalAlertState: safety.isSafe ? 'SAFE' : 'UNSAFE',
    });
    get().appendLog(
      safety.isSafe ? 'SAFE' : 'UNSAFE',
      `CUSTOM SCENARIO (${allocation.length}×${available.length})`,
      safety.summary,
    );
    get().pushToast(
      safety.isSafe ? 'SUCCESS' : 'WARNING',
      safety.isSafe ? 'Custom State: SAFE' : 'Custom State: UNSAFE',
      safety.summary,
    );
    return { ok: true, errors: [] };
  },

  generateAndLoadRandom: (numProcesses, numResources, ensureSafe) => {
    const state = generateRandomScenario(numProcesses, numResources, ensureSafe);
    const safety = runSafetyCheck(state);
    const allSeq = findAllSafeSequences(state, 20);
    audioEngine.playAllocate();

    set({
      activeScenarioId: 'random',
      systemState: state,
      initialSystemState: state,
      safetyResult: safety,
      lastRequestEval: null,
      workVector: [...state.available],
      finishFlags: state.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      playbackIndex: -1,
      autoPlaying: false,
      selectedProcessIndex: 0,
      multipleSequencesCount: allSeq.count,
      globalAlertState: safety.isSafe ? 'NORMAL' : 'UNSAFE',
    });
    get().appendLog(
      safety.isSafe ? 'SAFE' : 'UNSAFE',
      `GENERATED RANDOM (${numProcesses}×${numResources})`,
      safety.summary,
    );
    get().pushToast(
      'INFO',
      `Random ${numProcesses}×${numResources} Generated`,
      safety.isSafe
        ? `SAFE (${allSeq.count}${allSeq.truncated ? '+' : ''} sequences)`
        : 'UNSAFE scenario loaded.',
    );
  },

  resetToInitialState: () => {
    audioEngine.playClick();
    const init = get().initialSystemState;
    const safety = runSafetyCheck(init);
    const allSeq = findAllSafeSequences(init, 20);
    set({
      systemState: init,
      safetyResult: safety,
      lastRequestEval: null,
      workVector: [...init.available],
      finishFlags: init.allocation.map(() => false),
      manualSequence: [],
      manualSequenceLabels: [],
      lastManualStep: null,
      playbackIndex: -1,
      autoPlaying: false,
      multipleSequencesCount: allSeq.count,
      globalAlertState: safety.isSafe ? 'NORMAL' : 'UNSAFE',
    });
    get().appendLog('INFO', 'SYSTEM RESTORED', 'Reverted to initial mission/scenario snapshot.');
  },

  pushToast: (kind, title, message) => {
    toastCounter += 1;
    const id = `toast-${toastCounter}-${Date.now()}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { id, kind, title, message }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, kind === 'ACHIEVEMENT' ? 5000 : 3800);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  addXp: (amount) => {
    const nextXp = get().xp + amount;
    set({ xp: nextXp });
    persistProgress(nextXp, get().completedMissionIds, get().unlockedAchievements);
  },

  checkAchievements: () => {
    const s = get();
    const newly = evaluateNewAchievements(
      {
        completedMissionIds: s.completedMissionIds,
        validAllocationsCount: s.validAllocationsCount,
        caughtUnsafeRollbackCount: s.caughtUnsafeRollbackCount,
        safeSequencesCompleted: s.safeSequencesCompleted,
        diagnosedSafetyAllCorrect:
          s.completedMissionIds.includes(4) && s.safetyCasesAllCorrect,
      },
      s.unlockedAchievements,
    );

    if (newly.length === 0) return;

    const bonusXp = newly.reduce((acc, a) => acc + a.xpBonus, 0);
    const updatedUnlocked = [...s.unlockedAchievements, ...newly.map((a) => a.id)];
    const updatedXp = s.xp + bonusXp;

    set({
      unlockedAchievements: updatedUnlocked,
      xp: updatedXp,
    });
    persistProgress(updatedXp, s.completedMissionIds, updatedUnlocked);

    newly.forEach((a: AchievementDef) => {
      get().pushToast(
        'ACHIEVEMENT',
        `ACHIEVEMENT UNLOCKED: ${a.title}`,
        `+${a.xpBonus} XP — ${a.description}`,
      );
      get().appendLog('SAFE', `ACHIEVEMENT: ${a.title}`, a.description);
    });
  },

  appendLog: (type, title, detail) =>
    set((s) => ({
      executionLog: [makeLog(type, title, detail), ...s.executionLog].slice(0, 60),
    })),

  clearLog: () => set({ executionLog: [] }),

  resetAllProgress: () => {
    clearSaveStorage();
    set({
      xp: 0,
      completedMissionIds: [],
      unlockedAchievements: [],
      validAllocationsCount: 0,
      caughtUnsafeRollbackCount: 0,
      safeSequencesCompleted: 0,
      generatorRestored: false,
      hasSavedGame: false,
    });
    get().pushToast('INFO', 'Progress Reset', 'All XP, mission completions, and achievements cleared.');
  },
}));

function completeMission(
  set: (partial: Partial<GameStoreState>) => void,
  get: () => GameStoreState,
  mission: MissionDefinition,
  safeSequenceLabels?: string[],
) {
  audioEngine.playMissionComplete();
  const s = get();
  const perfectBonus = s.missionMistakes === 0 ? mission.perfectBonusXp : 0;
  const totalEarned = mission.xpReward + perfectBonus;
  const completedIds = s.completedMissionIds.includes(mission.id)
    ? s.completedMissionIds
    : [...s.completedMissionIds, mission.id];
  const updatedXp = s.xp + totalEarned;

  set({
    completedMissionIds: completedIds,
    xp: updatedXp,
    globalAlertState: 'SAFE',
    missionCompleteData: {
      mission,
      xpEarned: mission.xpReward,
      perfectBonus,
      mistakes: s.missionMistakes,
      nextMissionId: getNextMissionId(mission.id),
      safeSequenceLabels,
    },
  });
  persistProgress(updatedXp, completedIds, s.unlockedAchievements);
  get().appendLog(
    'SAFE',
    `MISSION ${mission.code} COMPLETE`,
    `Earned +${totalEarned} XP${perfectBonus > 0 ? ' (includes Flawless Bonus!)' : ''}.`,
  );
  get().checkAchievements();
}

export { ACHIEVEMENTS, CAMPAIGN_MISSIONS };
