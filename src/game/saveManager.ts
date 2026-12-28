import type { GraphicsQualityTier } from '../scenes/graphicsConfig';

export const SAVE_STORAGE_KEY = 'deadlock_protocol_save_v2';
export const LEGACY_PROGRESS_KEY = 'deadlock_protocol_progress_v1';

export interface SaveSettings {
  graphicsTier: GraphicsQualityTier;
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface SaveData {
  version: 2;
  updatedAt: string;
  currentMissionId: number;
  completedMissionIds: number[];
  xp: number;
  unlockedAchievements: string[];
  checkpointZone: string;
  unlockedDoorIds: string[];
  generatorRestored: boolean;
  validAllocationsCount: number;
  caughtUnsafeRollbackCount: number;
  safeSequencesCompleted: number;
  settings: SaveSettings;
}

export const DEFAULT_SETTINGS: SaveSettings = {
  graphicsTier: 'balanced',
  ambientVolume: 0.35,
  sfxVolume: 0.55,
  muted: false,
};

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    currentMissionId: 1,
    completedMissionIds: [],
    xp: 0,
    unlockedAchievements: [],
    checkpointZone: 'Outdoor Courtyard',
    unlockedDoorIds: [],
    generatorRestored: false,
    validAllocationsCount: 0,
    caughtUnsafeRollbackCount: 0,
    safeSequencesCompleted: 0,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function clamp01(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

function sanitizeTier(v: unknown): GraphicsQualityTier {
  if (v === 'low' || v === 'balanced' || v === 'high') return v;
  return 'balanced';
}

function sanitizeIntArray(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0);
}

function sanitizeStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string' && x.length > 0);
}

/**
 * Safely parses raw JSON save data and sanitizes every field so corrupted
 * or partial localStorage entries never crash the game.
 */
export function parseSaveData(raw: string | null): { data: SaveData; recovered: boolean } {
  if (!raw) return { data: createDefaultSave(), recovered: false };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { data: createDefaultSave(), recovered: true };
    }

    const base = createDefaultSave();
    const rawSettings =
      parsed.settings && typeof parsed.settings === 'object'
        ? (parsed.settings as Record<string, unknown>)
        : {};

    const missionId =
      typeof parsed.currentMissionId === 'number' &&
      Number.isInteger(parsed.currentMissionId) &&
      parsed.currentMissionId >= 1 &&
      parsed.currentMissionId <= 5
        ? parsed.currentMissionId
        : 1;

    return {
      data: {
        version: 2,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : base.updatedAt,
        currentMissionId: missionId,
        completedMissionIds: sanitizeIntArray(parsed.completedMissionIds),
        xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
        unlockedAchievements: sanitizeStringArray(parsed.unlockedAchievements),
        checkpointZone:
          typeof parsed.checkpointZone === 'string' && parsed.checkpointZone.length > 0
            ? parsed.checkpointZone
            : base.checkpointZone,
        unlockedDoorIds: sanitizeStringArray(parsed.unlockedDoorIds),
        generatorRestored: Boolean(parsed.generatorRestored),
        validAllocationsCount:
          typeof parsed.validAllocationsCount === 'number' && parsed.validAllocationsCount >= 0
            ? Math.floor(parsed.validAllocationsCount)
            : 0,
        caughtUnsafeRollbackCount:
          typeof parsed.caughtUnsafeRollbackCount === 'number' && parsed.caughtUnsafeRollbackCount >= 0
            ? Math.floor(parsed.caughtUnsafeRollbackCount)
            : 0,
        safeSequencesCompleted:
          typeof parsed.safeSequencesCompleted === 'number' && parsed.safeSequencesCompleted >= 0
            ? Math.floor(parsed.safeSequencesCompleted)
            : 0,
        settings: {
          graphicsTier: sanitizeTier(rawSettings.graphicsTier),
          ambientVolume: clamp01(rawSettings.ambientVolume, DEFAULT_SETTINGS.ambientVolume),
          sfxVolume: clamp01(rawSettings.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
          muted: Boolean(rawSettings.muted),
        },
      },
      recovered: false,
    };
  } catch {
    return { data: createDefaultSave(), recovered: true };
  }
}

export function loadSaveFromStorage(storage?: Pick<Storage, 'getItem'>): {
  data: SaveData;
  exists: boolean;
  recovered: boolean;
} {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return { data: createDefaultSave(), exists: false, recovered: false };

    const raw = store.getItem(SAVE_STORAGE_KEY);
    if (raw) {
      const { data, recovered } = parseSaveData(raw);
      return { data, exists: !recovered && (data.xp > 0 || data.completedMissionIds.length > 0 || data.unlockedDoorIds.length > 0 || data.generatorRestored), recovered };
    }

    // Migrate gracefully from legacy v1 progress key if present
    const legacyRaw = store.getItem(LEGACY_PROGRESS_KEY);
    if (legacyRaw) {
      const { data, recovered } = parseSaveData(legacyRaw);
      return { data, exists: !recovered && (data.xp > 0 || data.completedMissionIds.length > 0), recovered };
    }

    return { data: createDefaultSave(), exists: false, recovered: false };
  } catch {
    return { data: createDefaultSave(), exists: false, recovered: true };
  }
}

export function writeSaveToStorage(
  data: SaveData,
  storage?: Pick<Storage, 'setItem'>,
): boolean {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return false;
    const payload: SaveData = {
      ...data,
      version: 2,
      updatedAt: new Date().toISOString(),
    };
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearSaveStorage(storage?: Pick<Storage, 'removeItem'>): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return;
    store.removeItem(SAVE_STORAGE_KEY);
    store.removeItem(LEGACY_PROGRESS_KEY);
  } catch {
    // ignore storage errors
  }
}
