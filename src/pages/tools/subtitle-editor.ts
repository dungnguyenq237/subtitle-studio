/**
 * /subtitle-editor/ — full-width app layout: video preview, inspector, timeline, virtualized cue table,
 * quality panel, dialogs. Client: src/client/entries/editor.ts (src/client/editor/**).
 * Locales come from loadToolContent('subtitle-editor'): adding a complete translated content JSON adds a locale.
 */
import { escapeHtml as esc, html, raw, type Raw } from '../../build/html';
import { icon } from '../../build/icons';
import { breadcrumbs, dropzone, faqList, inline, markdown, privacyNote, toolCard, SUBTITLE_ACCEPT } from '../../build/components';
import { loadToolContent, type ToolContent } from '../../build/content';
import { uiText, type UiText } from '../../build/tool-page';
import { guideTitle } from '../../build/guide-index';
import type { PageContext, PageDef } from '../../build/types';
import { toolBySlug } from '../../site/routes';
import type { PageLocale } from '../../i18n/locales';
import { GLYPHS, NAMED_KEYS, SHORTCUT_GROUPS, type KeyToken } from '../../client/editor/keymap';

const SLUG = 'subtitle-editor';
const EXPORT_FORMATS: [string, string][] = [['srt', 'SRT'], ['vtt', 'WebVTT'], ['ass', 'ASS'], ['sbv', 'SBV'], ['ttml', 'TTML'], ['txt', 'TXT']];
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
/** Icons cloned by client code (src/client/editor/dom.ts icon()). */
const CLIENT_ICONS = ['play', 'plus', 'copy', 'trash-2', 'triangle-alert', 'info', 'check'];

const ib = (act: string, iconName: string, label: string, extra = ''): Raw =>
  html`<button type="button" class="icon-btn" data-act="${act}" aria-label="${label}" title="${label}"${raw(extra)}>${icon(iconName, { size: 18 })}</button>`;
const tb = (act: string, iconName: string, label: string, cls = 'btn btn--sm', extra = ''): Raw =>
  html`<button type="button" class="${cls}" data-act="${act}"${raw(extra)}>${icon(iconName, { size: 16 })}<span>${label}</span></button>`;

function keys(combo: KeyToken[], ui: UiText): Raw {
  return html`${combo.map((k, i) => html`${i ? '+' : ''}<kbd>${NAMED_KEYS.includes(k) ? ui(`key.${k}`) : GLYPHS[k] ?? k}</kbd>`)}`;
}

function helpDialog(ctx: PageContext, ui: UiText): Raw {
  return html`<dialog class="dialog dialog--wide" id="ed-help" aria-labelledby="ed-help-title">
  <div class="dialog__head"><h2 id="ed-help-title">${ui('shortcutsTitle')}</h2><button type="button" class="icon-btn" id="ed-help-close" data-dialog-close aria-label="${ctx.t('action.close')}">${icon('x', { size: 18 })}</button></div>
  <div class="dialog__body">
    <p>${ui('shortcutsIntro')}</p>
    <div class="ed-keys">
    ${SHORTCUT_GROUPS.map(group => html`<section class="ed-keys__group"><h3>${ui(group.title)}</h3>
      <table class="table ed-keys__table"><tbody>${group.items.map(item => html`<tr><th scope="row">${item.combos.map((c, i) => html`${i ? html`<span class="ed-keys__or"> / </span>` : ''}${keys(c, ui)}`)}</th><td>${ui(item.label)}</td></tr>`)}</tbody></table>
    </section>`)}
    </div>
    <p class="field__hint">${ui('shortcutsTyping')}</p>
  </div>
</dialog>`;
}

function dialogs(ctx: PageContext, ui: UiText): Raw {
  const { t } = ctx;
  const close = (id: string) => html`<button type="button" class="icon-btn" id="${id}" data-dialog-close aria-label="${t('action.close')}">${icon('x', { size: 18 })}</button>`;
  return html`
${helpDialog(ctx, ui)}
<dialog class="dialog" id="ed-confirm" aria-labelledby="ed-confirm-title" aria-describedby="ed-confirm-message">
  <form method="dialog">
    <div class="dialog__head"><h2 id="ed-confirm-title"></h2></div>
    <div class="dialog__body"><p id="ed-confirm-message"></p></div>
    <div class="dialog__foot"><button type="button" class="btn" id="ed-confirm-cancel" data-dialog-close>${t('action.cancel')}</button><button type="submit" value="ok" class="btn btn--primary" id="ed-confirm-ok"></button></div>
  </form>
</dialog>
<dialog class="dialog" id="ed-prompt" aria-labelledby="ed-prompt-title">
  <form method="dialog" novalidate>
    <div class="dialog__head"><h2 id="ed-prompt-title"></h2></div>
    <div class="dialog__body">
      <div class="field">
        <label class="field__label" for="ed-prompt-input" id="ed-prompt-label"></label>
        <input class="input" id="ed-prompt-input" type="text" maxlength="200" autocomplete="off" aria-describedby="ed-prompt-hint ed-prompt-error" data-user-content>
        <p class="field__hint" id="ed-prompt-hint"></p>
        <p class="field__error" id="ed-prompt-error" aria-live="assertive"></p>
      </div>
    </div>
    <div class="dialog__foot"><button type="button" class="btn" data-dialog-close>${t('action.cancel')}</button><button type="submit" value="ok" class="btn btn--primary" id="ed-prompt-ok"></button></div>
  </form>
</dialog>
<dialog class="dialog dialog--wide" id="ed-projects" aria-labelledby="ed-projects-title" aria-describedby="ed-projects-intro">
  <div class="dialog__head"><h2 id="ed-projects-title">${ui('projectsTitle')}</h2>${close('ed-projects-close')}</div>
  <div class="dialog__body">
    <p id="ed-projects-intro" class="field__hint">${ui('projectsIntro')}</p>
    <ul class="ed-projects" id="ed-projects-list"></ul>
    <p class="field__error" id="ed-projects-error" role="alert"></p>
  </div>
  <div class="dialog__foot ed-projects__foot">
    ${tb('save-as', 'save', ui('saveAsNew'))}
    ${tb('export-backup', 'file-down', ui('exportBackup'))}
    ${tb('import-backup', 'file-up', ui('importBackup'))}
    ${tb('delete-all', 'trash-2', ui('deleteAll'), 'btn btn--sm btn--danger')}
    <input type="file" id="ed-backup-input" class="visually-hidden" tabindex="-1" aria-hidden="true" accept=".json,application/json">
  </div>
</dialog>
<dialog class="dialog" id="ed-export-dialog" aria-labelledby="ed-export-title">
  <form method="dialog">
    <div class="dialog__head"><h2 id="ed-export-title">${ui('exportTitle')} <span id="ed-export-format"></span></h2></div>
    <div class="dialog__body"><div id="ed-export-notice"></div><p class="field__hint">${ui('exportLossHint')}</p></div>
    <div class="dialog__foot"><button type="button" class="btn" data-dialog-close>${t('action.cancel')}</button><button type="submit" value="ok" class="btn btn--primary" id="ed-export-confirm">${icon('download', { size: 16 })}<span>${ui('downloadAnyway')}</span></button></div>
  </form>
</dialog>`;
}

function toolbar(ctx: PageContext, ui: UiText): Raw {
  const { t } = ctx;
  return html`<div class="ed-toolbar" role="group" aria-label="${ui('toolbar')}">
  <div class="ed-toolbar__group">
    ${tb('open-subtitle', 'file-up', ui('openSubtitle'), 'btn btn--sm btn--primary')}
    <input type="file" id="ed-sub-input" class="visually-hidden" tabindex="-1" aria-hidden="true" accept="${SUBTITLE_ACCEPT}">
    ${tb('open-video', 'film', ui('openVideo'))}
    <input type="file" id="ed-video-input" class="visually-hidden" tabindex="-1" aria-hidden="true" accept="video/*,audio/*">
  </div>
  <div class="ed-toolbar__group">
    ${tb('save', 'save', ui('saveProject'))}
    ${tb('projects', 'folder-open', ui('projects'))}
    <div class="check ed-autosave"><input type="checkbox" id="ed-autosave" aria-describedby="ed-autosave-hint"><label for="ed-autosave">${ui('autosave')}</label><span class="visually-hidden" id="ed-autosave-hint">${ui('autosaveHint')}</span></div>
  </div>
  <div class="ed-toolbar__group">
    ${ib('undo', 'undo-2', t('action.undo'), ' disabled')}
    ${ib('redo', 'redo-2', t('action.redo'), ' disabled')}
  </div>
  <div class="ed-toolbar__group ed-export">
    <label class="visually-hidden" for="ed-format">${ui('exportFormat')}</label>
    <select class="select ed-select" id="ed-format">${EXPORT_FORMATS.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
    ${tb('export', 'download', t('action.download'), 'btn btn--sm', ` aria-describedby="ed-export-desc" title="${esc(ui('exportTooltip'))}"`)}
    <span class="visually-hidden" id="ed-export-desc">${ui('exportTooltip')}</span>
  </div>
  <div class="ed-toolbar__group ed-toolbar__end">
    <span class="ed-save-state" id="ed-save-state" role="status"></span>
    ${ib('search', 'search', ui('search'))}
    <button type="button" class="icon-btn" data-act="help" aria-label="${ui('shortcuts')}" title="${ui('shortcuts')} (?)" aria-haspopup="dialog">${icon('keyboard', { size: 18 })}</button>
  </div>
</div>`;
}

function playerPanel(ui: UiText): Raw {
  return html`<section class="ed-panel ed-player" aria-labelledby="ed-player-title">
  <div class="ed-panel__head"><h2 class="ed-panel__title" id="ed-player-title">${ui('previewTitle')}</h2><span class="ed-panel__meta ed-video-name" id="ed-video-name" data-user-content>${ui('noVideo')}</span></div>
  <div class="ed-stage" id="ed-stage" data-media="false" data-position="bottom" data-effect="box">
    <video id="ed-video" playsinline preload="metadata" aria-label="${ui('videoLabel')}"></video>
    <div class="ed-stage__empty">
      ${icon('film', { size: 28 })}
      <p>${ui('stageEmpty')}</p>
      ${tb('open-video', 'film', ui('openVideo'), 'btn btn--sm')}
    </div>
    <div class="ed-overlay" id="ed-overlay" aria-hidden="true"></div>
  </div>
  <div class="ed-controls">
    <input type="range" class="ed-range ed-seek" id="ed-seek" min="0" max="60000" step="10" value="0" aria-label="${ui('seek')}">
    <div class="ed-controls__row">
      <button type="button" class="btn btn--primary ed-play" id="ed-play" data-act="play" data-state="paused" aria-label="${ui('play')}">${icon('play', { size: 18, className: 'ed-play__play' })}${icon('pause', { size: 18, className: 'ed-play__pause' })}</button>
      <div class="ed-jumps" role="group" aria-label="${ui('jumpGroup')}">
        <button type="button" class="btn btn--sm btn--ghost" data-act="back5" aria-label="${ui('back5')}" title="${ui('back5')} (J)">−5</button>
        <button type="button" class="btn btn--sm btn--ghost" data-act="back1" aria-label="${ui('back1')}" title="${ui('back1')} (←)">−1</button>
        <button type="button" class="btn btn--sm btn--ghost" data-act="fwd1" aria-label="${ui('fwd1')}" title="${ui('fwd1')} (→)">+1</button>
        <button type="button" class="btn btn--sm btn--ghost" data-act="fwd5" aria-label="${ui('fwd5')}" title="${ui('fwd5')} (L)">+5</button>
      </div>
      <p class="ed-clock timecode"><span id="ed-time">00:00:00.000</span><span aria-hidden="true"> / </span><span class="visually-hidden">${ui('of')}</span><span id="ed-duration">00:01:00.000</span></p>
    </div>
    <div class="ed-controls__row">
      <label class="visually-hidden" for="ed-rate">${ui('speed')}</label>
      <select class="select ed-select" id="ed-rate" title="${ui('speed')}">${RATES.map(r => html`<option value="${r}"${r === 1 ? raw(' selected') : ''}>${r}×</option>`)}</select>
      <div class="ed-volume">
        <button type="button" class="icon-btn" id="ed-mute" aria-pressed="false" aria-label="${ui('mute')}" data-state="on">${icon('volume-2', { size: 18, className: 'ed-mute__on' })}${icon('volume-x', { size: 18, className: 'ed-mute__off' })}</button>
        <input type="range" class="ed-range" id="ed-volume" min="0" max="100" step="5" value="100" aria-label="${ui('volume')}">
      </div>
      ${tb('jump-selected', 'locate-fixed', ui('jumpSelected'), 'btn btn--sm btn--ghost')}
      <button type="button" class="btn btn--sm btn--ghost" id="ed-loop" data-act="loop" aria-pressed="false">${icon('repeat', { size: 16 })}<span>${ui('loop')}</span></button>
      <button type="button" class="icon-btn" id="ed-fullscreen" aria-pressed="false" aria-label="${ui('fullscreen')}" title="${ui('fullscreen')}">${icon('maximize', { size: 18 })}</button>
    </div>
  </div>
  <details class="ed-pv">
    <summary>${icon('sliders-horizontal', { size: 16 })}<span>${ui('previewSettings')}</span></summary>
    <p class="notice notice--info ed-pv__note">${icon('info', { size: 18 })}<span>${ui('previewOnly')}</span></p>
    <div class="ed-pv__grid">
      <div class="field"><label class="field__label" for="ed-pv-size">${ui('pvSize')} <output id="ed-pv-size-out" for="ed-pv-size">100%</output></label><input type="range" class="ed-range" id="ed-pv-size" min="50" max="200" step="10" value="100"></div>
      <div class="field"><label class="field__label" for="ed-pv-color">${ui('pvColor')}</label><input type="color" class="ed-color" id="ed-pv-color" value="#ffffff"></div>
      <div class="field"><label class="field__label" for="ed-pv-bg">${ui('pvBackground')} <output id="ed-pv-bg-out" for="ed-pv-bg">60%</output></label><input type="range" class="ed-range" id="ed-pv-bg" min="0" max="100" step="5" value="60"></div>
      <div class="field"><label class="field__label" for="ed-pv-position">${ui('pvPosition')}</label><select class="select" id="ed-pv-position"><option value="bottom">${ui('pvBottom')}</option><option value="top">${ui('pvTop')}</option></select></div>
      <div class="field"><label class="field__label" for="ed-pv-margin">${ui('pvMargin')} <output id="ed-pv-margin-out" for="ed-pv-margin">6%</output></label><input type="range" class="ed-range" id="ed-pv-margin" min="0" max="20" step="1" value="6"></div>
      <div class="field"><label class="field__label" for="ed-pv-effect">${ui('pvEffect')}</label><select class="select" id="ed-pv-effect"><option value="box">${ui('pvBox')}</option><option value="outline">${ui('pvOutline')}</option><option value="shadow">${ui('pvShadow')}</option></select></div>
    </div>
    <button type="button" class="btn btn--sm btn--ghost" id="ed-pv-reset">${icon('rotate-ccw', { size: 16 })}<span>${ui('pvReset')}</span></button>
  </details>
</section>`;
}

function inspectorPanel(ctx: PageContext, ui: UiText): Raw {
  const timeField = (field: 'start' | 'end') => html`<div class="field ed-insp-time">
    <label class="field__label" for="ed-insp-${field}">${ctx.t(`cue.${field}`)}</label>
    <input type="text" class="input input--time" id="ed-insp-${field}" inputmode="decimal" autocomplete="off" spellcheck="false" aria-describedby="ed-insp-${field}-err ed-time-hint">
    <div class="ed-nudge" role="group" aria-label="${ui(field === 'start' ? 'adjustStart' : 'adjustEnd')}">
      <button type="button" class="btn btn--sm" data-act="nudge:${field}:-100" aria-label="${ui(field === 'start' ? 'startEarlier' : 'endEarlier')}">−0.1</button>
      <button type="button" class="btn btn--sm" data-act="nudge:${field}:100" aria-label="${ui(field === 'start' ? 'startLater' : 'endLater')}">+0.1</button>
      <button type="button" class="btn btn--sm" data-act="set-${field}" title="${ui(field === 'start' ? 'setStart' : 'setEnd')}">${icon('crosshair', { size: 14 })}<span>${ui('toPlayhead')}</span><kbd aria-hidden="true">${field === 'start' ? '[' : ']'}</kbd></button>
    </div>
    <p class="field__error" id="ed-insp-${field}-err" hidden></p>
  </div>`;
  return html`<section class="ed-panel ed-inspector" aria-labelledby="ed-insp-title">
  <div class="ed-panel__head"><h2 class="ed-panel__title" id="ed-insp-title">${ui('inspectorTitle')}</h2><span class="ed-panel__meta" id="ed-insp-pos" aria-live="polite"></span></div>
  <p class="ed-insp-empty" id="ed-insp-empty">${ui('inspectorEmpty')}</p>
  <div class="ed-insp" id="ed-insp-single" hidden>
    <div class="ed-insp-times">${timeField('start')}${timeField('end')}</div>
    <p class="field__hint" id="ed-time-hint">${ui('timeHint')} · ${ctx.t('cue.duration')}: <output id="ed-insp-dur"></output></p>
    <div class="field">
      <label class="field__label" for="ed-insp-text">${ctx.t('cue.text')}</label>
      <textarea class="input ed-insp-text" id="ed-insp-text" rows="4" dir="auto" spellcheck="true" aria-describedby="ed-insp-stats" data-user-content></textarea>
    </div>
    <div class="ed-stats" id="ed-insp-stats"></div>
    <div class="ed-insp-actions">
      ${tb('split', 'scissors', ui('split'), 'btn btn--sm', ` title="${esc(ui('splitHint'))} (S)"`)}
      ${tb('merge', 'merge', ui('mergeNext'), 'btn btn--sm', ' title="M"')}
      ${tb('duplicate', 'copy', ui('duplicate'))}
      ${tb('insert-after', 'plus', ui('insertAfter'))}
      ${tb('delete', 'trash-2', ui('delete'), 'btn btn--sm btn--danger', ` title="${esc(ui('delete'))} (Delete)"`)}
    </div>
  </div>
  <div class="ed-insp" id="ed-insp-multi" hidden>
    <p class="ed-insp-count" id="ed-insp-count"></p>
    <div class="field ed-shift">
      <label class="field__label" for="ed-shift-ms">${ui('shiftBy')}</label>
      <input type="number" class="input" id="ed-shift-ms" min="1" max="3600000" step="1" value="100" inputmode="numeric">
    </div>
    <div class="cluster">
      ${tb('shift-earlier', 'arrow-left', ui('shiftEarlier'))}
      ${tb('shift-later', 'arrow-right', ui('shiftLater'))}
      ${tb('duplicate', 'copy', ui('duplicate'))}
      ${tb('delete', 'trash-2', ui('deleteSelected'), 'btn btn--sm btn--danger')}
    </div>
  </div>
</section>`;
}

function timelinePanel(ui: UiText): Raw {
  return html`<section class="ed-panel ed-timeline" id="ed-timeline" aria-labelledby="ed-tl-title">
  <div class="ed-panel__head">
    <h2 class="ed-panel__title" id="ed-tl-title">${ui('timelineTitle')}</h2>
    <div class="ed-tl__tools">
      ${ib('zoom-out', 'zoom-out', ui('zoomOut'))}
      ${ib('zoom-in', 'zoom-in', ui('zoomIn'))}
      ${ib('zoom-fit', 'scan', ui('zoomFit'))}
      <div class="check ed-snap"><input type="checkbox" id="ed-snap" checked><label for="ed-snap">${ui('snap')}</label></div>
      <button type="button" class="btn btn--sm btn--ghost" id="ed-wave-btn" data-act="waveform" aria-pressed="false" aria-describedby="ed-wave-hint">${icon('audio-lines', { size: 16 })}<span id="ed-wave-label">${ui('showWaveform')}</span></button>
      <span class="visually-hidden" id="ed-wave-hint">${ui('waveHint')}</span>
    </div>
  </div>
  <p class="visually-hidden" id="ed-tl-help">${ui('timelineHelp')}</p>
  <div class="ed-tl__viewport">
    <canvas class="ed-tl__wave" id="ed-wave" aria-hidden="true" hidden></canvas>
    <div class="ed-tl__scroll" id="ed-tl-scroll">
      <div class="ed-tl__content" id="ed-tl-content">
        <div class="ed-tl__ruler" id="ed-tl-ruler" aria-hidden="true"></div>
        <div class="ed-tl__track" id="ed-tl-track" role="listbox" aria-multiselectable="true" aria-label="${ui('timelineCues')}" aria-describedby="ed-tl-help"></div>
        <div class="ed-tl__playhead" id="ed-tl-playhead" aria-hidden="true"></div>
        <div class="ed-tl__guide" id="ed-tl-guide" aria-hidden="true" hidden></div>
        <div class="ed-tl__tip timecode" id="ed-tl-tip" aria-hidden="true" hidden></div>
      </div>
    </div>
  </div>
  <p class="field__hint ed-tl__hint">${ui('timelineHint')}</p>
</section>`;
}

function cuesPanel(ctx: PageContext, ui: UiText): Raw {
  const { t } = ctx;
  return html`<section class="ed-panel ed-cues" aria-labelledby="ed-cues-title">
  <div class="ed-panel__head">
    <h2 class="ed-panel__title" id="ed-cues-title">${ui('cuesTitle')}</h2>
    <div class="ed-cues__tools">
      ${tb('add', 'plus', ui('addCue'), 'btn btn--sm', ` title="${esc(ui('addCueHint'))} (Insert)"`)}
      ${tb('next-issue', 'triangle-alert', ui('nextIssue'), 'btn btn--sm btn--ghost', ' title="N"')}
      ${tb('jump-playing', 'locate', ui('jumpPlaying'), 'btn btn--sm btn--ghost')}
    </div>
  </div>
  <div class="ed-find" role="search" aria-label="${ui('findLabel')}">
    <div class="ed-find__row">
      <label class="visually-hidden" for="ed-search">${ui('search')}</label>
      <input type="search" class="input ed-find__input" id="ed-search" placeholder="${ui('searchPlaceholder')}" autocomplete="off" spellcheck="false" aria-describedby="ed-find-count">
      <div class="check"><input type="checkbox" id="ed-case"><label for="ed-case">${ui('matchCase')}</label></div>
      ${ib('find-prev', 'chevron-up', ui('findPrev'))}
      ${ib('find-next', 'chevron-down', ui('findNext'))}
      <span class="ed-find__count" id="ed-find-count" aria-live="polite"></span>
      <button type="button" class="btn btn--sm btn--ghost" id="ed-replace-toggle" aria-expanded="false" aria-controls="ed-replace-row">${icon('replace', { size: 16 })}<span>${ui('replaceToggle')}</span></button>
    </div>
    <div class="ed-find__row" id="ed-replace-row" hidden>
      <label class="visually-hidden" for="ed-replace">${ui('replaceWith')}</label>
      <input type="text" class="input ed-find__input" id="ed-replace" placeholder="${ui('replaceWith')}" autocomplete="off" spellcheck="false">
      <button type="button" class="btn btn--sm" data-act="replace-one">${ui('replace')}</button>
      <button type="button" class="btn btn--sm" data-act="replace-all">${ui('replaceAll')}</button>
    </div>
  </div>
  <div class="ed-list-empty" id="ed-list-empty">
    ${dropzone(ctx, { id: 'ed-drop', title: ui('dropTitle'), label: ui('dropTitle') })}
    <p class="ed-list-empty__or">${ui('orStart')} <button type="button" class="text-btn" data-act="add">${ui('startEmpty')}</button></p>
  </div>
  <div class="ed-list" id="ed-list" hidden>
    <table class="table ed-table" id="ed-table" aria-labelledby="ed-cues-title" aria-rowcount="1">
      <thead><tr aria-rowindex="1">
        <th scope="col" class="ed-c-sel"><input type="checkbox" class="ed-check" id="ed-select-all" aria-label="${ui('selectAll')}"></th>
        <th scope="col" class="ed-c-num">${t('cue.number')}</th>
        <th scope="col">${t('cue.start')}</th>
        <th scope="col">${t('cue.end')}</th>
        <th scope="col">${t('cue.duration')}</th>
        <th scope="col" class="ed-c-text">${t('cue.text')}</th>
        <th scope="col">${ui('qualityStatus')}</th>
        <th scope="col"><span class="visually-hidden">${ui('actions')}</span></th>
      </tr></thead>
      <tbody id="ed-tbody"></tbody>
    </table>
    <ol class="ed-cards" id="ed-cards" aria-labelledby="ed-cues-title" hidden></ol>
  </div>
</section>`;
}

function qualityPanel(ui: UiText): Raw {
  return html`<section class="ed-panel ed-quality" aria-labelledby="ed-q-title">
  <div class="ed-panel__head"><h2 class="ed-panel__title" id="ed-q-title">${ui('qualityTitle')}</h2></div>
  <div id="ed-q-summary"></div>
  <ul class="ed-q-list" id="ed-q-list" aria-label="${ui('qualityList')}"></ul>
  <p class="field__hint" id="ed-q-more"></p>
  <p class="field__hint">${ui('qualityHint')}</p>
</section>`;
}

function mobileBar(ctx: PageContext, ui: UiText): Raw {
  const b = (act: string, iconName: string, label: string, extra = '') => html`<button type="button" class="ed-mbar__btn" data-act="${act}"${raw(extra)}>${icon(iconName, { size: 20 })}<span>${label}</span></button>`;
  return html`<div class="ed-mbar" role="group" aria-label="${ui('quickActions')}">
  ${b('play', 'play', ui('playPause'))}
  ${b('prev', 'chevron-up', ui('prevCue'))}
  ${b('next', 'chevron-down', ui('nextCue'))}
  ${b('add', 'plus', ui('addShort'))}
  ${b('split', 'scissors', ui('split'))}
  ${b('edit-text', 'pencil', ui('editShort'))}
  ${b('delete', 'trash-2', ui('delete'))}
  ${b('undo', 'undo-2', ctx.t('action.undo'), ' disabled')}
</div>`;
}

function editorApp(ctx: PageContext, ui: UiText): Raw {
  return html`<section class="ed" id="editor" data-tool="${SLUG}" aria-label="${ui('editorLabel')}" data-max-bytes="${ctx.site.maxFileBytes}">
${toolbar(ctx, ui)}
<div class="ed-notices" id="ed-notices" hidden>
  <div id="ed-notices-list"></div>
  <button type="button" class="icon-btn" data-act="dismiss-notices" aria-label="${ui('dismiss')}">${icon('x', { size: 16 })}</button>
</div>
<p class="status ed-status" id="ed-status" role="status" aria-live="polite"></p>
<div class="ed-grid">
  ${playerPanel(ui)}
  ${inspectorPanel(ctx, ui)}
  ${timelinePanel(ui)}
  ${cuesPanel(ctx, ui)}
  ${qualityPanel(ui)}
</div>
${mobileBar(ctx, ui)}
<div class="visually-hidden" id="ed-live" aria-live="polite" aria-atomic="true"></div>
${dialogs(ctx, ui)}
<template id="ed-icons">${CLIENT_ICONS.map(name => raw(String(icon(name, { size: 16 })).replace('<svg ', `<svg data-icon="${name}" `)))}</template>
<noscript><p class="notice notice--warning">${ui('noscript')}</p></noscript>
</section>`;
}

function contentSections(ctx: PageContext, content: ToolContent): Raw {
  const { t } = ctx;
  const tool = toolBySlug(SLUG);
  return html`<div class="tool-content ed-content">
  <section class="tool-section" aria-labelledby="howto">
    <h2 id="howto">${t('tool.howTo')}</h2>
    <ol class="steps">${content.steps.map(s => html`<li><h3>${s.title}</h3><p>${inline(s.body)}</p></li>`)}</ol>
  </section>
  ${content.sections.map((s, i) => html`<section class="tool-section prose" aria-labelledby="s${i}"><h2 id="s${i}">${s.heading}</h2>${markdown(s.body)}</section>`)}
  ${content.limitations.length ? html`<section class="tool-section" aria-labelledby="limits">
    <h2 id="limits">${t('tool.limitations')}</h2>
    <ul class="bullets">${content.limitations.map(l => html`<li>${inline(l)}</li>`)}</ul>
  </section>` : ''}
  ${content.faq.length ? html`<section class="tool-section" aria-labelledby="faq">
    <h2 id="faq">${t('tool.faq')}</h2>
    ${faqList(content.faq)}
  </section>` : ''}
  <section class="tool-section" aria-labelledby="related">
    <h2 id="related">${t('tool.related')}</h2>
    <div class="card-grid">${tool.related.map(r => toolCard(ctx, r))}</div>
  </section>
  ${tool.guides.length ? html`<section class="tool-section" aria-labelledby="guides">
    <h2 id="guides">${t('tool.guides')}</h2>
    <ul class="link-list">${tool.guides.map(g => html`<li><a href="${ctx.link('guide:' + g)}"${ctx.locale !== 'en' ? raw(' hreflang="en"') : ''}>${icon('book-open', { size: 16 })}<span>${guideTitle(g)}</span></a>${ctx.locale !== 'en' ? html` <span class="badge">${t('tool.englishContent')}</span>` : ''}</li>`)}</ul>
  </section>` : ''}
</div>`;
}

function editorPage(): PageDef {
  const contents = loadToolContent(SLUG);
  const tool = toolBySlug(SLUG);
  return {
    id: `tool:${SLUG}`,
    path: `/${SLUG}/`,
    kind: 'editor',
    locales: Object.keys(contents) as PageLocale[],
    sources: [`src/content/tools/en/${SLUG}.json`, 'src/pages/tools/subtitle-editor.ts', 'src/client/editor/main.ts'],
    render(ctx) {
      const content = contents[ctx.locale] as ToolContent;
      const en = contents.en as ToolContent;
      const ui = uiText(content, en);
      const { t } = ctx;
      const crumbs = [
        { name: t('breadcrumb.home'), href: ctx.link('home') },
        { name: t('breadcrumb.tools'), href: ctx.link('tools') },
        { name: t(`tool.${SLUG}.name`), href: ctx.path }
      ];
      const messages: Record<string, string> = {};
      for (const [key, value] of Object.entries({ ...en.ui, ...content.ui })) messages[`ui.${key}`] = value;

      const body = html`<div class="container ed-head">
  ${breadcrumbs(ctx, crumbs)}
  <header class="tool-hero ed-hero">
    <div class="tool-hero__text">
      <p class="eyebrow"><span class="eyebrow__icon">${icon(tool.icon, { size: 16 })}</span><span data-i18n="cat.${tool.category}">${t(`cat.${tool.category}`)}</span></p>
      <h1>${content.h1}</h1>
      <p class="lead">${inline(content.intro)}</p>
    </div>
    <div class="tool-hero__actions">
      <button type="button" class="icon-btn" data-favorite="${SLUG}" aria-pressed="false" aria-label="${t('action.favorite')}" title="${t('action.favorite')}">${icon('star', { size: 18 })}</button>
      <button type="button" class="icon-btn" data-share aria-label="${t('action.share')}" title="${t('action.share')}">${icon('share-2', { size: 18 })}</button>
    </div>
  </header>
</div>
${editorApp(ctx, ui)}
<div class="container">
  ${privacyNote(ctx)}
  ${contentSections(ctx, content)}
</div>`;

      const faqLd = content.faq.length ? [{
        '@type': 'FAQPage',
        mainEntity: content.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '') } }))
      }] : [];

      return {
        title: content.meta.title,
        description: content.meta.description,
        body,
        entries: ['editor'],
        breadcrumbs: crumbs,
        messages,
        layout: 'app',
        bodyClass: 'page-editor',
        adEligible: true,
        jsonLd: [{
          '@type': 'WebApplication',
          name: content.h1,
          url: ctx.absolute(ctx.path),
          description: content.meta.description,
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript and a modern web browser',
          isAccessibleForFree: true,
          inLanguage: ctx.locale,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }, ...faqLd]
      };
    }
  };
}

export const pages: PageDef[] = [editorPage()];
