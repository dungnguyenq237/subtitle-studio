/** Editorial threshold presets for the quality checker (guidelines, not platform rules). */
import { DEFAULT_THRESHOLDS, type QualityThresholds } from '../../../core';

export type PresetId = 'general' | 'children' | 'fast';

export const PRESETS: Record<PresetId, QualityThresholds> = {
  general: { ...DEFAULT_THRESHOLDS },
  children: { ...DEFAULT_THRESHOLDS, maxCps: 13, maxCpl: 37, minDurationMs: 1500, maxWpm: 150 },
  fast: { ...DEFAULT_THRESHOLDS, maxCps: 20, maxWpm: 240 }
};

export const THRESHOLD_KEYS: (keyof QualityThresholds)[] = ['maxCps', 'maxCpl', 'maxLines', 'minDurationMs', 'maxDurationMs', 'minGapMs', 'maxWpm'];

export function matchPreset(values: QualityThresholds): PresetId | 'custom' {
  for (const [id, preset] of Object.entries(PRESETS) as [PresetId, QualityThresholds][]) {
    if (THRESHOLD_KEYS.every(k => preset[k] === values[k])) return id;
  }
  return 'custom';
}
