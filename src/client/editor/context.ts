/** Shared editor context passed to every view (avoids import cycles between views and actions). */
import type { EditorStore } from './store';
import type { Player } from './player';

export type StatusKind = 'info' | 'success' | 'error' | 'warning' | 'loading';

export interface SelectOptions {
  /** 'replace' (default), 'toggle' (Ctrl/Cmd), 'range' (Shift). */
  mode?: 'replace' | 'toggle' | 'range';
  /** Move the playhead to the cue start when playback is paused (default true for single selection). */
  seek?: boolean;
  /** Which view should receive focus. */
  focus?: 'list' | 'timeline' | 'text' | 'none';
  /** Scroll views to the cue (default true). */
  reveal?: boolean;
}

export interface Views {
  revealInList(id: string, focus?: boolean): void;
  revealInTimeline(id: string, focus?: boolean): void;
  focusText(id: string): void;
  /** Caret position in the focused text field of this cue, if any. */
  caretFor(id: string): number | null;
}

export interface Ctx {
  store: EditorStore;
  player: Player;
  views: Views;
  status(kind: StatusKind, text: string): void;
  select(id: string, options?: SelectOptions): void;
  /** Run a named action (toolbar, shortcuts, inspector, mobile bar all share these). */
  run(action: string, source?: HTMLElement | null): void;
  /** Whether timeline snapping is on. */
  snapEnabled(): boolean;
  /** Inline text edit (coalesced into one undo step per field). */
  editText(id: string, text: string): void;
  /** Timestamp edit from a text field. Returns an error message, or null when applied. */
  editTime(id: string, field: 'start' | 'end', value: string): string | null;
}
