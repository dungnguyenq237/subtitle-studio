import { html } from '../../build/html';
import { converterPage, optCheck, optColor, optNumber, optSelect, optText } from './_converters';

const ALIGNMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const pages = [converterPage({
  slug: 'srt-to-ass',
  from: ['srt'],
  to: 'ass',
  next: ['subtitle-sync', 'subtitle-editor'],
  options: (_ctx, ui) => html`
    ${optSelect({
      opt: 'assResolution', label: ui('resolution'), hint: ui('resolutionHint'), value: '1920x1080',
      options: [{ value: '1920x1080', label: ui('resolution1080') }, { value: '1280x720', label: ui('resolution720') }]
    })}
    ${optText({ opt: 'assFont', label: ui('fontName'), hint: ui('fontNameHint'), value: 'Arial', maxlength: 60 })}
    ${optNumber({ opt: 'assSize', label: ui('fontSize'), hint: ui('fontSizeHint'), value: 60, min: 8, max: 300 })}
    ${optColor({ opt: 'assColour', label: ui('primaryColour'), hint: ui('primaryColourHint'), value: '#ffffff' })}
    ${optCheck({ opt: 'assBold', label: ui('bold') })}
    ${optCheck({ opt: 'assItalic', label: ui('italic') })}
    ${optSelect({
      opt: 'assAlign', label: ui('alignment'), hint: ui('alignmentHint'), value: '2',
      options: ALIGNMENTS.map(n => ({ value: String(n), label: ui(`align${n}`) }))
    })}
    ${optNumber({ opt: 'assOutline', label: ui('outline'), hint: ui('outlineHint'), value: 2, min: 0, max: 20 })}
    ${optNumber({ opt: 'assShadow', label: ui('shadow'), hint: ui('shadowHint'), value: 1, min: 0, max: 20 })}
    ${optNumber({ opt: 'assMarginV', label: ui('marginV'), hint: ui('marginVHint'), value: 40, min: 0, max: 1000 })}`
})];
