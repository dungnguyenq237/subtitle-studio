---
title: SBV Subtitle Format (YouTube) Explained | Subtitle Studio
description: What the SBV caption format is, how its comma-separated timestamps work, its limitations compared with SRT and WebVTT, and how to convert SBV files safely.
h1: SBV subtitle format
lead: SBV is a minimal caption format associated with YouTube: a time range on one line, text below, and nothing else. It is easy to read and write, but it has no styling, no positioning and no specification.
name: SBV
extension: `.sbv`
mime: None registered (served as `text/plain`)
timing: `H:MM:SS.mmm,H:MM:SS.mmm` (comma between start and end)
styling: None
spec: No formal specification; the format is defined by common practice
updated: 2026-12-22
tools: sbv-to-srt, srt-to-sbv, subtitle-converter, subtitle-sync
guides: add-subtitles-to-youtube, troubleshoot-unsupported-subtitle-formats
---
## What SBV is

SBV is a plain text caption format. Each cue is a timing line followed by one or more text lines, and cues are separated by blank lines. It resembles the older SubViewer format, and YouTube's help documentation lists it among the caption file types it accepts.

## Where it comes from

SBV became known through YouTube, which has offered it for caption upload and download. There is no published specification from YouTube or a standards body, so tools follow the layout seen in real files. If you are not tied to SBV, [SRT](format:srt) is accepted by more software.

## File structure

```sbv
0:00:01.000,0:00:03.500          ← start,end (no spaces, no arrow)
Welcome to the Subtitle Studio sample file.

0:00:04.000,0:00:06.800
SBV cues have no numbers         ← text, one or more lines
and use a comma between the two times.
```

Annotations after `←` are explanations, not file content.

::sample[sample-basic.sbv]

## Timing syntax

- Each timing line holds two timestamps separated by a **comma**: `H:MM:SS.mmm,H:MM:SS.mmm`.
- Hours are usually a single digit; milliseconds have three digits after a **dot**.
- There are no cue numbers or identifiers.

## Styling, positioning and metadata

SBV has none of these. Anything that looks like markup is shown as literal text by most players. Speaker names, if needed, are written into the text (for example `>> MAYA:` or `[Maya]`). There is no header, so the language must be chosen when you upload the file.

## Common pitfalls

- **Spaces around the comma** or an SRT-style arrow in the timing line — strict parsers reject the cue.
- **Confusing the separators**: the comma separates start and end, the dot separates seconds from milliseconds — the opposite of SRT's millisecond comma.
- **Expecting styles to survive**: italics and colours from SRT or ASS are lost when converting to SBV.
- **Encoding**: save as UTF-8 so non-English text displays correctly.

## Player and editor support

Support outside YouTube is limited; many desktop players and editors do not open `.sbv` files. Convert to SRT for players and editors with [SBV to SRT](tool:sbv-to-srt).

## Converting SBV

SBV to SRT and SBV to WebVTT are lossless for text and timing. Converting other formats to SBV with [SRT to SBV](tool:srt-to-sbv) keeps text and timing but removes all styling and positioning; the converter lists what was removed.
