/**
 * Keyboard shortcut reference (pure data). Shared by the build (help dialog markup) and the client.
 * Labels are content `ui` keys; named keys are rendered through `key.<token>` ui keys.
 */
export type KeyToken = string;
export interface ShortcutDef { combos: KeyToken[][]; label: string }
export interface ShortcutGroup { title: string; items: ShortcutDef[] }

/** Tokens rendered via ui('key.<token>'); anything else is shown literally. */
export const NAMED_KEYS = ['mod', 'shift', 'alt', 'space', 'delete', 'backspace', 'insert', 'enter', 'escape', 'wheel'];
export const GLYPHS: Record<string, string> = { left: '←', right: '→', up: '↑', down: '↓' };

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'scGroup.playback',
    items: [
      { combos: [['space'], ['K']], label: 'sc.playPause' },
      { combos: [['J'], ['L']], label: 'sc.jump5' },
      { combos: [['left'], ['right']], label: 'sc.jump1' }
    ]
  },
  {
    title: 'scGroup.navigation',
    items: [
      { combos: [['up'], ['down']], label: 'sc.prevNext' },
      { combos: [['N']], label: 'sc.nextIssue' },
      { combos: [['mod', 'A']], label: 'sc.selectAll' },
      { combos: [['mod', 'F']], label: 'sc.search' },
      { combos: [['?']], label: 'sc.help' },
      { combos: [['escape']], label: 'sc.escape' }
    ]
  },
  {
    title: 'scGroup.editing',
    items: [
      { combos: [['insert'], ['mod', 'enter']], label: 'sc.add' },
      { combos: [['delete'], ['backspace']], label: 'sc.delete' },
      { combos: [['[']], label: 'sc.setStart' },
      { combos: [[']']], label: 'sc.setEnd' },
      { combos: [['S']], label: 'sc.split' },
      { combos: [['M']], label: 'sc.merge' },
      { combos: [['mod', 'Z']], label: 'sc.undo' },
      { combos: [['mod', 'shift', 'Z'], ['mod', 'Y']], label: 'sc.redo' }
    ]
  },
  {
    title: 'scGroup.file',
    items: [
      { combos: [['mod', 'O']], label: 'sc.open' },
      { combos: [['mod', 'S']], label: 'sc.save' },
      { combos: [['mod', 'E']], label: 'sc.export' }
    ]
  },
  {
    title: 'scGroup.timeline',
    items: [
      { combos: [['left'], ['right']], label: 'sc.tlMove' },
      { combos: [['shift', 'left'], ['shift', 'right']], label: 'sc.tlMoveBig' },
      { combos: [['alt', 'left'], ['alt', 'right']], label: 'sc.tlStart' },
      { combos: [['alt', 'shift', 'left'], ['alt', 'shift', 'right']], label: 'sc.tlEnd' },
      { combos: [['enter']], label: 'sc.tlEdit' },
      { combos: [['mod', 'wheel']], label: 'sc.tlZoom' }
    ]
  }
];
