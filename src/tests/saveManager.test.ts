import { describe, expect, it } from 'vitest';
import {
  clearSaveStorage,
  createDefaultSave,
  loadSaveFromStorage,
  parseSaveData,
  SAVE_STORAGE_KEY,
  writeSaveToStorage,
} from '../game/saveManager';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe('saveManager', () => {
  it('saves and loads progression, doors, generator, and settings cleanly', () => {
    const store = makeMemoryStorage();
    const save = createDefaultSave();
    save.currentMissionId = 3;
    save.completedMissionIds = [1, 2];
    save.xp = 950;
    save.generatorRestored = true;
    save.unlockedDoorIds = ['checkpoint-door', 'server-hall-door'];
    save.settings = { graphicsTier: 'low', ambientVolume: 0.2, sfxVolume: 0.8, muted: false };

    expect(writeSaveToStorage(save, store)).toBe(true);
    const loaded = loadSaveFromStorage(store);
    expect(loaded.exists).toBe(true);
    expect(loaded.recovered).toBe(false);
    expect(loaded.data.currentMissionId).toBe(3);
    expect(loaded.data.completedMissionIds).toEqual([1, 2]);
    expect(loaded.data.xp).toBe(950);
    expect(loaded.data.generatorRestored).toBe(true);
    expect(loaded.data.settings.graphicsTier).toBe('low');
    expect(loaded.data.settings.sfxVolume).toBeCloseTo(0.8);

    clearSaveStorage(store);
    expect(loadSaveFromStorage(store).exists).toBe(false);
  });

  it('recovers gracefully from corrupted JSON or invalid field values', () => {
    const bad = parseSaveData('{not valid json');
    expect(bad.recovered).toBe(true);
    expect(bad.data.currentMissionId).toBe(1);
    expect(bad.data.xp).toBe(0);

    const store = makeMemoryStorage();
    store.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        currentMissionId: 99,
        xp: -50,
        completedMissionIds: [1, 'bad', -2],
        settings: { graphicsTier: 'ultra-hd', ambientVolume: 5, sfxVolume: -1 },
      }),
    );
    const loaded = loadSaveFromStorage(store);
    expect(loaded.data.currentMissionId).toBe(1);
    expect(loaded.data.xp).toBe(0);
    expect(loaded.data.completedMissionIds).toEqual([1]);
    expect(loaded.data.settings.graphicsTier).toBe('balanced');
    expect(loaded.data.settings.ambientVolume).toBe(1);
    expect(loaded.data.settings.sfxVolume).toBe(0);
  });
});
