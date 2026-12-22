/** Project UI: save (named), optional autosave, open/rename/delete, backup export/import, delete all. */
import { safeFilename } from '../../core';
import { byId, el } from '../lib/dom';
import { downloadText } from '../lib/download';
import { formatNumber, locale, t, ui } from '../lib/i18n';
import type { Ctx } from './context';
import { announce, closeDialog, confirmDialog, icon, openDialog, promptDialog } from './dom';
import { buildBackup, parseBackup, MAX_BACKUP_BYTES } from './backup';
import { deleteAllProjects, deleteProject, listProjects, loadProject, newProjectId, renameProject, saveProject } from './persistence';
import type { Project, ProjectSettings } from './types';

export interface ProjectHooks {
  settings(): ProjectSettings;
  applySettings(settings: ProjectSettings): void;
  /** Ask before discarding unsaved changes. Resolves true to continue. */
  confirmDiscard(): Promise<boolean>;
}

const baseName = (name: string) => name.replace(/\.[a-z0-9]{1,6}$/i, '').trim();

export class Projects {
  private dialog = byId<HTMLDialogElement>('ed-projects');
  private list = byId('ed-projects-list');
  private autosaveBox = byId<HTMLInputElement>('ed-autosave');
  private saveState = byId('ed-save-state');
  private timer: ReturnType<typeof setTimeout> | undefined;
  private saving = false;
  private createdAt = 0;

  constructor(private ctx: Ctx, private hooks: ProjectHooks) {
    this.autosaveBox.addEventListener('change', () => void this.setAutosave(this.autosaveBox.checked));
    this.list.addEventListener('click', e => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-project]');
      if (!button) return;
      const id = button.dataset.project!;
      const action = button.dataset.projectAct;
      if (action === 'open') void this.open(id);
      if (action === 'rename') void this.rename(id, button.dataset.name ?? '');
      if (action === 'delete') void this.remove(id, button.dataset.name ?? '');
    });
    byId<HTMLInputElement>('ed-backup-input').addEventListener('change', e => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      if (file) void this.importBackup(file);
    });
  }

  private storageError(): void { this.ctx.status('error', t('error.storage')); }

  /** Current editor content as a project record. */
  private snapshot(id: string, name: string): Project {
    const { store, player } = this.ctx;
    const now = Date.now();
    return {
      id, name, cueCount: store.cues.length, createdAt: this.createdAt || now, updatedAt: now, format: store.format,
      sourceName: store.name || undefined, videoName: player.fileName || store.project.videoName,
      cues: store.cues.slice(), meta: store.meta, settings: { ...this.hooks.settings(), autosave: store.project.autosave }
    };
  }

  /** Explicit save (button / Ctrl+S). Prompts for a name the first time. */
  async save(saveAs = false): Promise<boolean> {
    const { store } = this.ctx;
    let { id, name } = store.project;
    if (!id || !name || saveAs) {
      const chosen = await promptDialog({
        title: ui('saveTitle'), label: ui('projectName'), confirm: ui('saveConfirm'), hint: ui('saveHint'), required: ui('nameRequired'),
        value: name ?? (baseName(store.name) || ui('untitled'))
      });
      if (!chosen) return false;
      id = newProjectId(); name = chosen; this.createdAt = Date.now();
    }
    return this.write(id, name, false);
  }

  private async write(id: string, name: string, auto: boolean): Promise<boolean> {
    if (this.saving) return false;
    this.saving = true;
    try {
      await saveProject(this.snapshot(id, name));
      this.ctx.store.setProject({ id, name, savedAt: Date.now() });
      this.ctx.store.markSaved();
      if (!auto) { this.ctx.status('success', ui('saved', { name })); announce(ui('saved', { name })); }
      return true;
    } catch {
      this.storageError();
      if (auto) { this.ctx.store.setProject({ autosave: false }); this.autosaveBox.checked = false; }
      return false;
    } finally {
      this.saving = false;
      this.renderState();
    }
  }

  async setAutosave(on: boolean): Promise<void> {
    const { store } = this.ctx;
    if (on && !store.project.id) {
      const ok = await this.save();
      if (!ok) { this.autosaveBox.checked = false; return; }
    }
    store.setProject({ autosave: on });
    this.autosaveBox.checked = on;
    announce(on ? ui('autosaveOn') : ui('autosaveOff'));
    if (on && store.dirty) this.scheduleAutosave();
    this.renderState();
  }

  /** Called after every edit. */
  scheduleAutosave(): void {
    const { project } = this.ctx.store;
    if (!project.autosave || !project.id || !project.name) return;
    clearTimeout(this.timer);
    const { id, name } = project;
    this.timer = setTimeout(() => void this.write(id, name, true), 2000);
  }

  /** Best-effort save of pending autosave (page hide). */
  flush(): void {
    const { project, dirty } = this.ctx.store;
    if (!this.timer || !dirty || !project.autosave || !project.id || !project.name) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    void this.write(project.id, project.name, true);
  }

  renderState(): void {
    const { store } = this.ctx;
    const { project } = store;
    this.autosaveBox.checked = project.autosave;
    let text = '';
    if (store.dirty && store.cues.length) text = ui('unsaved');
    else if (project.savedAt) text = ui('savedAt', { time: new Intl.DateTimeFormat(locale(), { timeStyle: 'short' }).format(project.savedAt) });
    this.saveState.textContent = text;
    this.saveState.dataset.dirty = String(store.dirty && store.cues.length > 0);
  }

  /* ---------- dialog ---------- */
  async show(): Promise<void> {
    byId('ed-projects-error').textContent = '';
    if (!this.dialog.open) openDialog(this.dialog, byId('ed-projects-close'));
    await this.refreshList();
  }

  private async refreshList(): Promise<void> {
    let projects;
    try { projects = await listProjects(); } catch {
      this.list.replaceChildren(el('li', { className: 'notice notice--warning' }, icon('triangle-alert', 18), t('error.storage')));
      return;
    }
    if (!projects.length) { this.list.replaceChildren(el('li', { className: 'ed-projects__empty', text: ui('projectsEmpty') })); return; }
    const date = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' });
    this.list.replaceChildren(...projects.map(p => el('li', { className: 'ed-project' },
      el('div', { className: 'ed-project__info' },
        el('span', { className: 'ed-project__name', text: p.name, 'data-user-content': '' }),
        el('span', { className: 'ed-project__meta', text: ui('projectMeta', { count: formatNumber(p.cueCount), date: date.format(p.updatedAt) }) })),
      el('div', { className: 'ed-project__actions' },
        el('button', { type: 'button', className: 'btn btn--sm btn--primary', dataset: { project: p.id, projectAct: 'open' }, 'aria-label': ui('openProjectN', { name: p.name }) }, ui('openProject')),
        el('button', { type: 'button', className: 'btn btn--sm', dataset: { project: p.id, projectAct: 'rename', name: p.name }, 'aria-label': ui('renameProjectN', { name: p.name }) }, ui('renameProject')),
        el('button', { type: 'button', className: 'btn btn--sm btn--danger', dataset: { project: p.id, projectAct: 'delete', name: p.name }, 'aria-label': ui('deleteProjectN', { name: p.name }) }, ui('deleteProject'))))));
  }

  private async open(id: string): Promise<void> {
    if (!(await this.hooks.confirmDiscard())) return;
    let project: Project | null;
    try { project = await loadProject(id); } catch { this.storageError(); return; }
    if (!project) { this.ctx.status('error', ui('projectMissing')); return; }
    closeDialog(this.dialog);
    this.applyProject(project);
  }

  private applyProject(project: Project): void {
    const { store, player } = this.ctx;
    store.load({ cues: project.cues, meta: project.meta, format: project.format, name: project.sourceName ?? '' });
    if (store.cues.length) store.select([store.cues[0].id]);
    this.createdAt = project.createdAt;
    store.setProject({ id: project.id, name: project.name, autosave: Boolean(project.settings.autosave), videoName: project.videoName, savedAt: project.updatedAt });
    this.hooks.applySettings(project.settings);
    const reconnect = project.videoName && player.fileName !== project.videoName ? ` ${ui('reconnectVideo', { name: project.videoName })}` : '';
    const message = ui('projectOpened', { name: project.name, count: formatNumber(project.cues.length) }) + reconnect;
    this.ctx.status(reconnect ? 'warning' : 'success', message);
    announce(message);
    this.renderState();
  }

  private async rename(id: string, current: string): Promise<void> {
    const name = await promptDialog({ title: ui('renameTitle'), label: ui('projectName'), value: current, confirm: ui('renameConfirm'), required: ui('nameRequired') });
    if (name) {
      try { await renameProject(id, name); } catch { this.storageError(); }
      if (this.ctx.store.project.id === id) this.ctx.store.setProject({ name });
    }
    await this.show();
  }

  private async remove(id: string, name: string): Promise<void> {
    const ok = await confirmDialog({ title: ui('deleteProjectTitle'), message: ui('deleteProjectMessage', { name }), confirm: ui('deleteProject'), danger: true });
    if (ok) {
      try { await deleteProject(id); announce(ui('projectDeleted', { name })); } catch { this.storageError(); }
      if (this.ctx.store.project.id === id) this.ctx.store.setProject({ id: null, name: null, autosave: false, savedAt: undefined });
      this.renderState();
    }
    await this.show();
  }

  async removeAll(): Promise<void> {
    const ok = await confirmDialog({ title: ui('deleteAllTitle'), message: ui('deleteAllMessage'), confirm: ui('deleteAll'), danger: true });
    if (ok) {
      try { await deleteAllProjects(); announce(ui('allDeleted')); this.ctx.status('success', ui('allDeleted')); } catch { this.storageError(); }
      this.ctx.store.setProject({ id: null, name: null, autosave: false, savedAt: undefined });
      this.renderState();
    }
    await this.show();
  }

  /* ---------- backups ---------- */
  exportBackup(): void {
    const { store } = this.ctx;
    if (!store.cues.length) { this.ctx.status('error', t('error.noCues')); return; }
    const name = store.project.name ?? (baseName(store.name) || ui('untitled'));
    const backup = buildBackup({ name, format: store.format, sourceName: store.name || undefined, cues: store.cues.slice(), meta: store.meta, settings: this.hooks.settings() });
    let filename: string;
    try { filename = safeFilename(`${name}.subtitle-studio`, 'json'); } catch { filename = 'project.subtitle-studio.json'; }
    downloadText(filename, JSON.stringify(backup, null, 2), 'application/json');
    this.ctx.status('success', t('status.downloaded', { filename }));
  }

  chooseBackup(): void { byId<HTMLInputElement>('ed-backup-input').click(); }

  private async importBackup(file: File): Promise<void> {
    if (file.size > MAX_BACKUP_BYTES) { this.reject(ui('backupReason.tooLarge')); return; }
    let text: string;
    try { text = await file.text(); } catch { this.reject(t('error.unreadable', { name: file.name })); return; }
    const parsed = parseBackup(text);
    if (!parsed.ok) { this.reject(ui(`backupReason.${parsed.error.code}`, parsed.error.params)); return; }
    if (!(await this.hooks.confirmDiscard())) return;
    if (this.dialog.open) closeDialog(this.dialog);
    const v = parsed.value;
    const now = Date.now();
    // Imported backups open as a new, unsaved project; the user decides whether to save it.
    this.applyProject({ id: '', name: v.name, cueCount: v.cues.length, createdAt: now, updatedAt: now, format: v.format, sourceName: v.sourceName, cues: v.cues, meta: v.meta, settings: { ...v.settings, autosave: false } });
    this.ctx.store.setProject({ id: null, name: v.name, savedAt: undefined, autosave: false });
    this.ctx.store.dirty = true;
    this.renderState();
  }

  private reject(reason: string): void {
    const message = ui('backupInvalid', { reason });
    this.ctx.status('error', message);
    byId('ed-projects-error').textContent = this.dialog.open ? message : '';
  }
}
