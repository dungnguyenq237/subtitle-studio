/** Shared editor types (no runtime code). */
import type { Cue, DocumentMeta, SubtitleFormat } from '../../core';

export type PreviewPosition = 'bottom' | 'top';
export type PreviewEffect = 'box' | 'outline' | 'shadow';

/** Preview-only appearance. Never written into SRT/VTT exports. */
export interface PreviewSettings {
  /** Percent of the default size (50–200). */
  size: number;
  /** #rrggbb */
  color: string;
  /** Background box opacity 0–100. */
  background: number;
  position: PreviewPosition;
  /** Safe margin in percent of the stage height (0–20). */
  margin: number;
  effect: PreviewEffect;
}

export const DEFAULT_PREVIEW: PreviewSettings = { size: 100, color: '#ffffff', background: 60, position: 'bottom', margin: 6, effect: 'box' };

export interface ProjectSettings {
  preview?: PreviewSettings;
  autosave?: boolean;
  /** Last chosen export format. */
  exportFormat?: string;
}

/** Listing entry (IndexedDB "meta" store). */
export interface ProjectMeta {
  id: string;
  name: string;
  cueCount: number;
  createdAt: number;
  updatedAt: number;
  format: SubtitleFormat;
  /** File name of the subtitle source (for export naming). */
  sourceName?: string;
  /** File name of the local video last used (the video itself is never stored). */
  videoName?: string;
}

/** Full project payload (IndexedDB "data" store). */
export interface ProjectData {
  id: string;
  cues: Cue[];
  meta: DocumentMeta;
  settings: ProjectSettings;
}

export interface Project extends ProjectMeta { cues: Cue[]; meta: DocumentMeta; settings: ProjectSettings }
