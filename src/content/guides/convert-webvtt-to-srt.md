---
title: How do I convert WebVTT to SRT without surprises?
description: Convert VTT captions to SRT for editors, TVs and players, and know what is lost on the way: cue settings, regions, STYLE blocks, voices and cue IDs.
summary: Get a clean, renumbered SRT from a WebVTT file and decide what to do about the positioning, styling and speaker names SRT cannot hold.
published: 2026-12-22
updated: 2026-12-22
category: conversion
tools: vtt-to-srt, subtitle-editor
related: convert-srt-to-webvtt, preserve-subtitle-formatting, srt-vs-webvtt-vs-ass, import-subtitles-into-premiere-pro
---

Converting WebVTT to SRT means removing the `WEBVTT` header and any `NOTE`, `STYLE` and `REGION` blocks, numbering the cues 1, 2, 3…, writing every timestamp in full `hh:mm:ss,mmm` form with a comma, and dropping the cue settings that follow the timing. The words and timing survive intact. Layout, colour and speaker markup do not, so read the converter's loss report before you delete the original.

## Why convert to SRT at all?

WebVTT is the browser format, but many desktop tools still expect SRT:

- Video editors and their caption import features often accept SRT more reliably than VTT. Supported formats vary by product and version, so check the import dialog.
- Smart TVs, set-top boxes and older media players frequently recognise only `.srt` next to the video file.
- Translation and subtitle-editing tools commonly use SRT as their exchange format.
- Captions downloaded from a web player or an online course often arrive as `.vtt`.

## What SRT cannot hold

| WebVTT feature | Example | What happens in SRT |
|---|---|---|
| Header text | `WEBVTT - Bike workshop` | Removed |
| `NOTE` comments | `NOTE Speaker names come from…` | Removed |
| `STYLE` blocks (CSS) | `::cue(.tool) { color: yellow; }` | Removed. SRT has no stylesheet |
| `REGION` definitions | scrolling caption areas | Removed |
| Cue settings | `line:10% align:center`, `position:20%` | Removed, and cues fall back to the player's default position |
| Cue identifiers | `intro`, `pads` | Replaced with sequential numbers |
| Voice spans | `<v Mai>` | Tag removed. The name is lost unless converted to a `Mai:` prefix |
| Class spans | `<c.tool>…</c>` | Tag removed, text kept |
| Karaoke timestamps | `<00:00:05.000>` inside text | Removed |
| `<i>`, `<b>`, `<u>` | | Kept. SRT players widely support these |

Most of these losses are harmless for plain dialogue subtitles. They matter when **position carries meaning**, for example a caption moved to the top so it does not cover on-screen text, or when **voice tags identify speakers** for viewers who cannot hear who is talking.

## Worked example: a bike repair tutorial

Input WebVTT, with a title, a stylesheet, a comment, named cues, settings and voices:

```vtt
WEBVTT - Bike workshop, episode 3

STYLE
::cue(.tool) {
  color: yellow;
}

NOTE Speaker names come from the shooting script.

intro
00:00.500 --> 00:03.000 line:10% align:center
<v Mai>Today we're replacing a brake pad.

pads
00:03.400 --> 00:07.200
<v Mai>You need a <c.tool>4 mm hex key</c> and a clean rag.

00:07.900 --> 00:10.000 position:20% align:start
<v Tom>And gloves, unless you like black fingers.
```

A plain SRT result:

```srt
1
00:00:00,500 --> 00:00:03,000
Today we're replacing a brake pad.

2
00:00:03,400 --> 00:00:07,200
You need a 4 mm hex key and a clean rag.

3
00:00:07,900 --> 00:00:10,000
And gloves, unless you like black fingers.
```

Notice three things:

1. `00:00.500` had no hours. SRT needs them, so it becomes `00:00:00,500`.
2. The identifiers `intro` and `pads` became `1` and `2`. The third cue had no identifier at all and still gets a number.
3. Mai and Tom are no longer named. If the speaker change matters, add `MAI:` / `TOM:` prefixes or a leading dash in the [Subtitle Editor](/subtitle-editor/) before exporting.

::sample[guide-vtt-to-srt-input.vtt]

::sample[guide-vtt-to-srt-output.srt]

## Convert step by step

1. Open [VTT to SRT](/vtt-to-srt/) and load the `.vtt` file. Processing happens locally in your browser.
2. Review the loss report. It lists how many cues had settings, voices, styles or identifiers that SRT cannot represent.
3. If speakers or positions matter, fix those cues before downloading (see the next section).
4. Download the `.srt` and keep the original `.vtt` as your master copy.
5. Open the SRT in its destination (editor, TV, player) and spot-check the first cue, a two-line cue and the last cue.

::tool[vtt-to-srt]

## Deciding what to do with lost features

**Positions.** For dialogue subtitles, the default bottom position is usually fine. If a cue was moved up to avoid burned-in text, some players honour the unofficial `{\an8}` tag at the start of an SRT cue to place it at the top. Support varies, so test it in your player. If position is essential, keep a WebVTT or ASS version instead. See [Preserve subtitle formatting](/guides/preserve-subtitle-formatting/).

**Speakers.** Captions for deaf and hard-of-hearing viewers should identify off-screen or unclear speakers. Turn voice tags into a visible label such as `MAI: Today we're…`, or use a leading hyphen when two speakers share one cue.

**Colours.** SRT has no standard colour markup. Many desktop players render `<font color="#ffff00">`, but web platforms and editors often strip it. Treat colour as decoration that may disappear, not as the only carrier of meaning.

**Comments.** If `NOTE` blocks hold useful production information (translator remarks, source references), copy them somewhere else before converting.

## Problems after conversion

- **Cues appear in the wrong order.** WebVTT allows cues listed out of time order in some files. The SRT is numbered as listed. Sort by start time in the editor and renumber.
- **Overlapping cues.** WebVTT players can show two cues at once in different positions. With positions stripped, an SRT player may stack them or show only one. Check overlaps with the [Quality Checker](/subtitle-quality-checker/).
- **`&amp;` or `&lt;` appear in the text.** These are WebVTT escapes for `&` and `<`. A good converter decodes them. If you see them in the SRT, replace them by hand.
- **The SRT will not load on a TV.** Some devices want CRLF line endings or a UTF-8 byte order mark (BOM). Try saving with both. See [Fix Vietnamese subtitle encoding](/guides/fix-vietnamese-subtitle-encoding/) for how BOMs work.

## Limitations

Conversion goes one way only in terms of fidelity. Converting the SRT back to WebVTT gives you a valid file, but it will not bring back the styles, regions, positions or voice tags. Keep the original if you might need them again. For the format details, see the [WebVTT](/formats/webvtt/) and [SRT](/formats/srt/) reference pages.
