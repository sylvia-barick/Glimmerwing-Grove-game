import { loadState, saveState } from '@pillowfort/web-kit/platform';
import type { ProgressData } from './types';

const STORAGE_KEY = 'glimmerwing_progress_v1';
const TOTAL_LEVELS = 36;

const DEFAULT_PROGRESS: ProgressData = {
  schemaVersion: 2,
  highestUnlocked: 1,
  lastPlayedLevel: 1,
  completedLevels: [],
  bestScores: {},
  bestPollen: {},
  highScore: 0,
};

let cachedProgress: ProgressData = {
  ...DEFAULT_PROGRESS,
  completedLevels: [],
  bestScores: {},
  bestPollen: {},
};
let hydrated = false;

function sanitizeProgress(raw: unknown): ProgressData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_PROGRESS,
      completedLevels: [],
      bestScores: {},
      bestPollen: {},
    };
  }
  const obj = raw as Partial<ProgressData>;
  const completedSet = new Set<number>();
  if (Array.isArray(obj.completedLevels)) {
    for (const id of obj.completedLevels) {
      if (typeof id === 'number' && Number.isFinite(id)) {
        const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(id)));
        completedSet.add(clamped);
      }
    }
  }
  const completedLevels = Array.from(completedSet).sort((a, b) => a - b);
  const maxCompleted = completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;

  const rawHighest = Number.isFinite(obj.highestUnlocked) ? Math.floor(obj.highestUnlocked!) : 1;
  const highestUnlocked = Math.max(1, Math.min(TOTAL_LEVELS, Math.max(rawHighest, Math.min(TOTAL_LEVELS, maxCompleted + 1))));

  const rawLast = Number.isFinite(obj.lastPlayedLevel) ? Math.floor(obj.lastPlayedLevel!) : highestUnlocked;
  const lastPlayedLevel = Math.max(1, Math.min(highestUnlocked, rawLast));

  const bestScores: Record<string, number> = {};
  if (obj.bestScores && typeof obj.bestScores === 'object') {
    for (const [k, v] of Object.entries(obj.bestScores)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        bestScores[k] = Math.floor(v);
      }
    }
  }

  const bestPollen: Record<string, number> = {};
  if (obj.bestPollen && typeof obj.bestPollen === 'object') {
    for (const [k, v] of Object.entries(obj.bestPollen)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        bestPollen[k] = Math.floor(v);
      }
    }
  }

  const highScore = Number.isFinite(obj.highScore) && obj.highScore! >= 0 ? Math.floor(obj.highScore!) : 0;

  return {
    schemaVersion: 2,
    highestUnlocked,
    lastPlayedLevel,
    completedLevels,
    bestScores,
    bestPollen,
    highScore,
  };
}

export async function hydrateProgress(): Promise<ProgressData> {
  if (hydrated) return cachedProgress;
  try {
    const raw = await loadState<ProgressData>(STORAGE_KEY, DEFAULT_PROGRESS);
    cachedProgress = sanitizeProgress(raw);
  } catch {
    cachedProgress = sanitizeProgress(null);
  }
  hydrated = true;
  return cachedProgress;
}

export function getProgress(): ProgressData {
  return cachedProgress;
}

export function isLevelUnlocked(levelId: number): boolean {
  return levelId >= 1 && levelId <= cachedProgress.highestUnlocked;
}

export function isLevelCompleted(levelId: number): boolean {
  return cachedProgress.completedLevels.includes(levelId);
}

export function getLevelBestScore(levelId: number): number {
  return cachedProgress.bestScores[String(levelId)] ?? 0;
}

export function getLevelBestPollen(levelId: number): number {
  return cachedProgress.bestPollen[String(levelId)] ?? 0;
}

export function getTotalPollenCollected(): number {
  let sum = 0;
  for (const val of Object.values(cachedProgress.bestPollen)) {
    sum += val;
  }
  return sum;
}

export function setLastPlayedLevel(levelId: number): void {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelId)));
  if (cachedProgress.lastPlayedLevel === clamped) return;
  cachedProgress = {
    ...cachedProgress,
    lastPlayedLevel: clamped,
  };
  void saveState(STORAGE_KEY, cachedProgress);
}

export function recordLevelPollen(levelId: number, pollenCollected: number): void {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelId)));
  const count = Math.max(0, Math.floor(pollenCollected));
  const prev = cachedProgress.bestPollen[String(clamped)] ?? 0;
  if (count <= prev) return;
  cachedProgress = {
    ...cachedProgress,
    bestPollen: {
      ...cachedProgress.bestPollen,
      [String(clamped)]: count,
    },
  };
  void saveState(STORAGE_KEY, cachedProgress);
}

export function recordLevelCompletion(
  levelId: number,
  levelScore: number,
  totalRunScore: number,
  pollenCollected = 0
): ProgressData {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelId)));
  const completedSet = new Set(cachedProgress.completedLevels);
  completedSet.add(clamped);

  const nextUnlocked = Math.min(TOTAL_LEVELS, Math.max(cachedProgress.highestUnlocked, clamped + 1));
  const prevBest = cachedProgress.bestScores[String(clamped)] ?? 0;
  const bestScores = {
    ...cachedProgress.bestScores,
    [String(clamped)]: Math.max(prevBest, Math.floor(levelScore)),
  };

  const prevPollen = cachedProgress.bestPollen[String(clamped)] ?? 0;
  const bestPollen = {
    ...cachedProgress.bestPollen,
    [String(clamped)]: Math.max(prevPollen, Math.max(0, Math.floor(pollenCollected))),
  };

  cachedProgress = {
    schemaVersion: 2,
    highestUnlocked: nextUnlocked,
    lastPlayedLevel: Math.min(TOTAL_LEVELS, clamped + 1),
    completedLevels: Array.from(completedSet).sort((a, b) => a - b),
    bestScores,
    bestPollen,
    highScore: Math.max(cachedProgress.highScore, Math.floor(totalRunScore)),
  };

  void saveState(STORAGE_KEY, cachedProgress);
  return cachedProgress;
}
