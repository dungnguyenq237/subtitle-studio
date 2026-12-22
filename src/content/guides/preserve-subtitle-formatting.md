---
title: How to Keep Subtitle Formatting When Converting
description: See which subtitle formats keep italics, colours, positions, styles and karaoke, what ASS to SRT conversion drops, and how to convert without losing work.
summary: Know what each subtitle format can carry, what disappears in each conversion, and how to keep a master file so nothing is lost for good.
published: 2026-12-22
updated: 2026-12-22
category: conversion
tools: subtitle-converter, ass-to-srt, srt-to-ass
related: srt-vs-webvtt-vs-ass, convert-webvtt-to-srt, batch-convert-subtitle-files
---

Formatting survives a conversion only if the target format can express it. Italics and bold survive almost everywhere; colours, fonts, exact positions, named styles and karaoke timing survive only in formats as rich as the source, which in practice means staying in ASS or moving between ASS, WebVTT and TTML with care. The reliable strategy is to keep one rich master file and export a separate copy for each destination, reading the loss report each time.

## What each format can carry

| Feature | SRT | WebVTT | ASS | SBV | TTML |
|---|---|---|---|---|---|
| Italic, bold, underline | Yes (`<i>`, `<b>`, `<u>`) | Yes | Yes | No | Yes |
| Text colour | Non-standard `<font color>`; player-dependent | Via CSS classes | Yes, per style or inline | No | Yes |
| Font and size | No | Via CSS, limited | Yes | No | Yes |
| Outline, shadow, background box | No | Background via CSS | Yes | No | Partly |
| Position on screen | No standard method | Yes: `line`, `position`, `align`, regions | Yes: alignment, margins, `\pos` | No | Yes: regions |
| Named, reusable styles | No | CSS classes | Yes | No | Yes |
| Speaker or voice | Only as text | Voice tags `<v Name>` | Name field | Only as text | Via metadata or styles |
| Karaoke and animation | No | Limited timestamp tags | Yes (`\k`, `\move`, `\fad`, …) | No | Limited |
| Comments and notes | No | `NOTE` blocks | Comment lines | No | XML comments, metadata |

Treat "yes" as "the format can describe it". Whether a given player renders it is a separate question; see [SRT vs WebVTT vs ASS](/guides/srt-vs-webvtt-vs-ass/) for support details.

## What is lost in common conversions

- **ASS → SRT:** styles, fonts, colours, positions, karaoke and drawing commands are removed. Italic, bold and underline become `<i>`, `<b>` and `<u>`. Lines that were placed separately, such as a sign at the top and dialogue at the bottom, become plain cues that a player will usually stack at the bottom.
- **ASS → WebVTT:** inline italics and bold carry over; colours, fonts and exact positions do not map one-to-one. Simple top or bottom placement can be approximated with cue settings.
- **WebVTT → SRT:** cue settings (positioning), `NOTE` blocks, `STYLE` blocks, regions and voice tags are removed. Cue identifiers that are not numbers are replaced by numbering.
- **Anything → SBV or TXT:** all formatting is removed; only timing (SBV) or text (TXT) remains.
- **SRT → ASS or WebVTT:** nothing is lost, but nothing is gained either. You get a default style and can then add styling.
- **Timing precision:** ASS stores hundredths of a second, so converting to ASS rounds milliseconds. The difference is up to 5 ms.

## Worked example: ASS to SRT

The sample ASS file is a pottery class with four kinds of formatting: an italic word, a yellow bold sign positioned at the top right, a bold word, and a coloured music note with karaoke timing.

::sample[guide-styling-master.ass]

```
Dialogue: 0,0:00:01.00,0:00:03.50,Default,Teacher,0,0,0,,Centre the clay {\i1}before{\i0} you add water.
Dialogue: 0,0:00:01.00,0:00:03.50,Sign,,0,0,0,,{\pos(1500,120)}KILN: 1200°C
Dialogue: 0,0:00:04.00,0:00:06.00,Default,Teacher,0,0,0,,{\b1}Slow{\b0} the wheel down now.
Dialogue: 0,0:00:06.50,0:00:09.00,Default,,0,0,0,,{\c&H0080FF&}♪{\r} {\k40}Spin {\k40}and {\k60}shape ♪
```

Converted to SRT:

```
1
00:00:01,000 --> 00:00:03,500
Centre the clay <i>before</i> you add water.

2
00:00:01,000 --> 00:00:03,500
KILN: 1200°C

3
00:00:04,000 --> 00:00:06,000
<b>Slow</b> the wheel down now.

4
00:00:06,500 --> 00:00:09,000
♪ Spin and shape ♪
```

::sample[guide-styling-converted.srt]

What survived: all text, all timing, the italic and the bold. What was lost: the Sign style (yellow, bold, smaller), its top-right position, the speaker name "Teacher", the orange colour of the music note and the karaoke syllable timing. Cues 1 and 2 now start and end together with no position, so most players will stack the sign above the dialogue at the bottom. That is a real readability change, not just a cosmetic one, and you may want to merge them or shorten the sign text.

## Convert without losing your work

1. **Keep a master.** Keep the richest version, usually ASS for styled work or WebVTT for web captions, and never overwrite it with a converted copy.
2. **Export per destination.** Convert from the master to each target separately. Converting ASS to SRT and then that SRT back to ASS does not bring the styles back.
3. **Read the loss report.** The [Subtitle Converter](/subtitle-converter/) lists what the target cannot represent, with the number of affected cues, before you download. Use it to decide whether the loss matters.
4. **Fix the consequences.** After a downward conversion, look for cues that now collide (former positioned lines), speaker names that need to become text, and sign translations that need rewording.
5. **Name outputs clearly**, for example `pottery.master.ass`, `pottery.en.srt`, `pottery.en.vtt`, so nobody edits the wrong file.
6. **Check in the target player.** A format that can describe a feature is not a guarantee every player displays it.

::tool[subtitle-converter]

## Dedicated converters

For the two most common directions there are single-purpose tools with sensible defaults:

- [ASS to SRT](/ass-to-srt/) keeps italic, bold and underline and reports dropped styling.
- [SRT to ASS](/srt-to-ass/) creates a clean ASS script with an editable default style, so you can start adding positions and colours.

::tool[ass-to-srt]

## Troubleshooting

- **`{\an8}` or `{\i1}` appear inside SRT text.** The file was converted by a tool that copied ASS tags into SRT. Some players understand a few of them, many show them literally. Re-convert from the ASS master, or strip the tags.
- **`<font color="...">` ignored.** Colour in SRT is non-standard. Many platforms strip it. Use WebVTT classes or ASS when colour carries meaning, and never use colour alone to identify speakers.
- **All styling vanished after uploading.** The platform may apply its own styling and discard yours regardless of format. Check the platform's documentation.
- **Converted file looks fine, but the sign and dialogue overlap.** That is the positioning loss described above; resolve it by editing cues, not by changing format settings.

## Limitations

No converter can turn ASS drawings, animated movement or complex karaoke into SRT, because SRT has no way to describe them. If the visual result must be exact everywhere, the only universal option is burning subtitles into the video, which removes the viewer's ability to turn them off or resize them. WebVTT's own styling is covered in the W3C [WebVTT specification](https://www.w3.org/TR/webvtt1/).
