import AsyncStorage from '@react-native-async-storage/async-storage';

import { createEmptyForgeData, normalizeForgeData } from './data';
import { processForgeEngine } from './engine';
import { applyRollover } from './rollover';
import type { ForgeLocalData } from './types';

export const forgeStorageKey = 'forge:local-data:v1';

function parseSavedForgeData(savedValue: string | null) {
  if (!savedValue) {
    return undefined;
  }

  try {
    return JSON.parse(savedValue);
  } catch {
    return undefined;
  }
}

export async function loadForgeData(date = new Date()): Promise<ForgeLocalData> {
  const savedValue = await AsyncStorage.getItem(forgeStorageKey);
  const parsedValue = parseSavedForgeData(savedValue);
  const normalizedData = normalizeForgeData(parsedValue, date);
  const engineData = processForgeEngine(normalizedData, date);
  const rolledData = applyRollover(engineData, date);

  if (rolledData !== normalizedData || savedValue === null || parsedValue === undefined) {
    await saveForgeData(rolledData);
  }

  return rolledData;
}

export async function saveForgeData(data: ForgeLocalData) {
  await AsyncStorage.setItem(forgeStorageKey, JSON.stringify(data));
}

export async function loadOrCreateForgeData(date = new Date()) {
  const savedValue = await AsyncStorage.getItem(forgeStorageKey);

  if (!savedValue) {
    const emptyData = createEmptyForgeData(date);

    await saveForgeData(emptyData);

    return emptyData;
  }

  return loadForgeData(date);
}
