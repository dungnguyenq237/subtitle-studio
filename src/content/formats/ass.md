---
title: ASS and SSA Subtitle Format Explained | Subtitle Studio
description: How Advanced SubStation Alpha (ASS) and SSA work: script info, styles, events, override tags, colours and karaoke, plus what is lost when converting to SRT.
h1: ASS and SSA (SubStation Alpha) subtitle format
lead: ASS is the format for typeset subtitles: named styles, exact positions, fonts, colours, karaoke timing and animation. That power comes with complexity, and most of it disappears when you convert to a simpler format.
name: ASS / SSA
extension: `.ass` (Advanced SubStation Alpha), `.ssa` (SubStation Alpha)
mime: None registered (often served as `text/x-ssa` or `text/plain`)
timing: `H:MM:SS.cc` (centiseconds — two digits after the dot)
styling: Named styles plus inline override tags (fonts, colours, borders, positions, effects)
spec: No formal specification from a standards body; renderer behaviour (VSFilter, libass) is the practical reference
updated: 2026-12-22
tools: ass-to-srt, srt-to-ass, subtitle-converter, bilingual-subtitles, subtitle-editor
guides: preserve-subtitle-formatting, srt-vs-webvtt-vs-ass, create-bilingual-subtitles
---
## What ASS is

An ASS file is a small script: a header with settings, a table of named styles and a list of events (subtitle lines) that refer to those styles. Inline override tags change formatting for part of a line. Fan subtitling communities, karaoke makers and anyone who needs signs translated in place rely on it.

## Where it comes from

SSA (SubStation Alpha) was the file format of the SubStation Alpha subtitle editor in the 1990s. Advanced SubStation Alpha — script type `v4.00+` — extended it with more style fields and override tags and is the version almost every current tool writes. Its de facto reference is the behaviour of widely used renderers such as VSFilter and libass and editors such as Aegisub. There is no standards body specification, and rarely used tags may render differently between players.

## File structure

```ass
[Script Info]                         ← settings for the whole script
; Lines starting with a semicolon are comments
ScriptType: v4.00+                    ← v4.00+ = ASS, v4.00 = SSA
PlayResX: 1920                        ← coordinate space for positions and sizes
PlayResY: 1080

[V4+ Styles]                          ← "Format" names the columns of each Style line
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,80,80,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:04.00,Default,Narrator,0,0,0,,Advanced SubStation Alpha keeps named styles.
Dialogue: 0,0:00:08.50,0:00:12.00,Default,,0,0,0,,{\an8}A sign at the top of the screen
Comment: 0,0:00:24.50,0:00:26.00,Default,,0,0,0,,Comment lines are not displayed.
```

The `Text` field is always last, so it may contain commas. Optional `[Fonts]` and `[Graphics]` sections can embed data. The complete sample also shows karaoke, colours and overlapping events:

::sample[sample-styled.ass]

An older SSA (v4.00) file uses a `[V4 Styles]` section with different columns and decimal colour values:

::sample[sample-basic.ssa]

## Timing syntax

- Times are `H:MM:SS.cc` — usually a single-digit hour and **centiseconds** (hundredths of a second). `0:00:04.50` is 4.5 seconds.
- Converting from millisecond formats rounds to the nearest 10 ms. That is invisible in practice, but repeated round trips can shift cue edges by a frame.
- Events do not have to be in order, and overlapping events are normal: a sign at the top and dialogue at the bottom can be on screen together. `Layer` decides which is drawn on top.

## Styling and positioning

| Feature | How it is written |
|---|---|
| Line break | `\N` (hard break); `\h` is a non-breaking space |
| Alignment | `\an1`…`\an9` — numeric keypad layout (`\an2` bottom centre, `\an8` top centre) |
| Exact position | `\pos(x,y)` in PlayRes coordinates; `\move(x1,y1,x2,y2)` animates |
| Bold, italic, underline | `\b1`, `\i1`, `\u1` (turn off with `0`) |
| Colour | `\c&HBBGGRR&` — note the **blue-green-red** order |
| Fade | `\fad(in,out)` in milliseconds |
| Karaoke | `\k` durations in centiseconds before each syllable |
| Font and size | `\fnArial`, `\fs48` |

Colours in styles are `&HAABBGGRR`, where alpha `00` is opaque and `FF` is fully transparent — the reverse of what many people expect.

## Common pitfalls

- **Missing or wrong PlayResX/PlayResY** — positions and font sizes scale unexpectedly.
- **Fonts not installed** on the viewer's system — the player substitutes another font unless fonts are embedded.
- **RGB instead of BGR** colours, turning blue text orange.
- **Style names that do not exist** in the styles section — players fall back to Default.
- **Converting to SRT** drops styles, positions, karaoke, effects and comment lines. Signs drawn on screen become ordinary bottom-of-screen lines and may overlap dialogue. Read [how to preserve subtitle formatting](guide:preserve-subtitle-formatting) before replacing an ASS master.
- **Drawing commands** (`\p1`) produce vector shapes, not text; converters must skip them.

## Player and editor support

Desktop players built on libass or VSFilter, such as mpv and VLC, render most of ASS. Web browsers do not play ASS natively, many video platforms reject it, and video editors often import only the text. Keep ASS as your master and export [SRT](format:srt) or [WebVTT](format:webvtt) for distribution.

## Converting ASS

[ASS to SRT](tool:ass-to-srt) keeps text and timing, converts what SRT can express (such as italics) and reports the styling, positions and effects it had to remove. [SRT to ASS](tool:srt-to-ass) creates a clean script with a default style you can adjust. For bilingual subtitles with two styles, use [Bilingual Subtitles](tool:bilingual-subtitles) with ASS output.
