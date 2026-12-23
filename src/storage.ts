import AsyncStorage from '@react-native-async-storage/async-storage';
import { Difficulty } from './engine';

export interface DifficultyStats {
  played: number;
  won: number;
  bestTimeSec: number | null;
  bestScore: number;
  streak: number;
  bestStreak: number;
}

export interface SaveData {
  dark: boolean | null; // null = follow system
  autoMark: boolean;
  stats: Record<Difficulty, DifficultyStats>;
}

const emptyStats = (): DifficultyStats => ({
  played: 0,
  won: 0,
  bestTimeSec: null,
  bestScore: 0,
  streak: 0,
  bestStreak: 0,
});

export const defaultSave: SaveData = {
  dark: null,
  autoMark: true,
  stats: { easy: emptyStats(), medium: emptyStats(), hard: emptyStats() },
};

const KEY = 'roboku-save-v1';

export async function loadSave(): Promise<SaveData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return defaultSave;
    const parsed = JSON.parse(raw);
    return {
      ...defaultSave,
      ...parsed,
      stats: {
        easy: { ...emptyStats(), ...parsed?.stats?.easy },
        medium: { ...emptyStats(), ...parsed?.stats?.medium },
        hard: { ...emptyStats(), ...parsed?.stats?.hard },
      },
    };
  } catch {
    return defaultSave;
  }
}

export async function storeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // storage is best-effort; the game must never crash over it
  }
}
