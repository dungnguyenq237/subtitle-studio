/**
 * Global keyboard shortcuts. Rules:
 * - Inside text fields only Ctrl/Cmd+S (save), Ctrl/Cmd+E (export), Ctrl/Cmd+O (open), Ctrl/Cmd+F (search)
 *   and Ctrl/Cmd+Enter (insert cue) are handled; Ctrl/Cmd+Z/Y stay with the browser's native field undo
 *   (each field change is still recorded in the editor history).
 * - Ctrl/Cmd+F inside the search field falls through to the browser's own find.
 * - Single-key shortcuts never fire while typing or while a dialog is open.
 * - Timeline blocks handle their own arrow keys first (they call preventDefault).
 */
import type { Ctx } from './context';
import { isTypingTarget } from './dom';

export function bindShortcuts(ctx: Ctx, options: { searchInput: HTMLInputElement; onEscape(): boolean }): void {
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing) return;
    if (document.querySelector('dialog[open]')) return;
    const editor = document.getElementById('editor');
    const target = e.target as HTMLElement | null;
    // Only act when focus is inside the editor or on an ancestor of it (body, <main>), not in header menus etc.
    if (target && editor && !editor.contains(target) && !target.contains(editor)) return;
    const mod = e.ctrlKey || e.metaKey;
    const typing = isTypingTarget(target);
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const run = (action: string) => { e.preventDefault(); ctx.run(action); };

    if (mod && !e.altKey) {
      if (key === 's') return run('save');
      if (key === 'e') return run('export');
      if (key === 'o') return run('open-subtitle');
      if (key === 'Enter') return run('add');
      if (key === 'f') { if (target === options.searchInput) return; return run('search'); }
      if (typing) return;
      if (key === 'z') return run(e.shiftKey ? 'redo' : 'undo');
      if (key === 'y') return run('redo');
      if (key === 'a') return run('select-all');
      return;
    }
    if (typing || e.altKey) return;

    const onControl = Boolean(target?.closest('button, a[href], summary, input, select, [role=slider]'));
    const onValueControl = Boolean(target?.closest('input, select, [role=slider]'));
    switch (key) {
      case ' ': if (onControl) return; return run('play');
      case 'k': return run('play');
      case 'j': return run('back5');
      case 'l': return run('fwd5');
      case 'ArrowLeft': if (onValueControl || e.shiftKey) return; return run('back1');
      case 'ArrowRight': if (onValueControl || e.shiftKey) return; return run('fwd1');
      case 'ArrowUp': if (onValueControl) return; return run('prev');
      case 'ArrowDown': if (onValueControl) return; return run('next');
      case 'Insert': return run('add');
      case 'Delete': case 'Backspace': return run('delete');
      case '[': return run('set-start');
      case ']': return run('set-end');
      case 's': return run('split');
      case 'm': return run('merge');
      case 'n': return run('next-issue');
      case '?': return run('help');
      case 'Escape': if (options.onEscape()) e.preventDefault(); return;
    }
  });
}
