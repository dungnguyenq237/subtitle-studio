---
title: SRT Subtitle Format (SubRip) Explained | Subtitle Studio
description: How SRT subtitle files work: cue numbers, the HH:MM:SS,mmm timestamp syntax, supported tags, encoding, common mistakes and how to convert SRT safely.
h1: SRT (SubRip) subtitle format
lead: SRT is the plainest and most widely accepted subtitle format: numbered cues, a time range and text. Its simplicity is also its weakness — there is no official specification, so small variations cause real-world problems.
name: SRT
extension: `.srt`
mime: `application/x-subrip` (common, but not officially registered)
timing: `HH:MM:SS,mmm --> HH:MM:SS,mmm` (comma before milliseconds)
styling: A few HTML-like tags; support depends on the player
spec: No formal specification from a standards body
updated: 2026-12-22
tools: srt-to-vtt, srt-to-ass, srt-to-sbv, srt-to-txt, subtitle-repair, subtitle-sync
guides: convert-srt-to-webvtt, edit-srt-files-online, repair-corrupted-subtitle-files, fix-vietnamese-subtitle-encoding, srt-vs-webvtt-vs-ass
---
## What SRT is

An SRT file is a plain text file that lists subtitle cues in playback order. Each cue says *what* to show and *when* to show it. There is no header, no style sheet and no metadata section, which is why almost every media player, video editor and video platform can read it.

## Where it comes from

The format takes its name from **SubRip**, a Windows program from the early 2000s that extracted subtitles from video and saved them as text. The text layout it wrote became a de facto standard. No standards body has ever published an SRT specification, so what counts as "valid SRT" is defined by what common players and editors accept.

## File structure

Every cue is a block of lines, and blocks are separated by one blank line:

```srt
1                                   ← cue number (counter, starting at 1)
00:00:01,000 --> 00:00:03,500       ← start --> end
Welcome to the Subtitle Studio sample file.   ← text line 1

2
00:00:04,000 --> 00:00:06,800
Every cue has a number, a time range
and one or two lines of text.       ← text line 2 (a real line break)

3
00:00:07,200 --> 00:00:09,900
<i>Italic text</i> uses simple HTML-like tags.
```

The annotations after `←` are for explanation only; they are not part of the file. Download the complete file to try it:

::sample[sample-basic.srt]

## Timing syntax

- Timestamps are written `HH:MM:SS,mmm`: two-digit hours, minutes and seconds, then a **comma** and three-digit milliseconds.
- The separator between start and end is ` --> ` (space, two hyphens, greater-than sign, space).
- Times are absolute positions from the start of the video. There is no frame rate in the file, so the same SRT works with any frame rate — as long as the video's *running time* matches. If it does not, see [frame rates and subtitle sync](guide:frame-rates-and-subtitle-sync).
- Cues should be in chronological order and should not overlap unless you want two lines on screen at once.

## Styling and positioning

SRT has no style sheet. Many players understand a small set of HTML-like tags inside the text:

| Tag | Effect | Support |
|---|---|---|
| `<i>…</i>` | Italic | Very common |
| `<b>…</b>` | Bold | Common |
| `<u>…</u>` | Underline | Common |
| `<font color="#ffcc00">…</font>` | Text colour | Some players and editors |
| `{\an8}` at the start of a cue | Move to top of the screen (borrowed from ASS) | Some players only |

Treat everything except italics as optional: platforms and editors may strip or ignore it. If you need reliable positioning or styling, use [WebVTT](format:webvtt) for the web or [ASS](format:ass) for typeset subtitles.

## Metadata and encoding

SRT has no place for a title, language or author, and it does not declare its character encoding. Save SRT files as **UTF-8**. Older files are often in a legacy code page such as Windows-1252, or Windows-1258 for Vietnamese; when they are opened as UTF-8, accented letters turn into garbage such as `Ã©` (this is called *mojibake*). The [Subtitle Encoding Fixer](tool:subtitle-encoding-fixer) can detect and repair this. A UTF-8 byte order mark (BOM) at the start of the file is accepted by most players but trips up some strict parsers.

## Common pitfalls

- **Dot instead of comma** before milliseconds (`00:00:01.000`) — that is WebVTT syntax; some SRT players reject it.
- **Missing blank line** between cues, so two cues merge into one.
- **Empty cues** or missing cue numbers after manual editing.
- **End time before start time**, often after a bad manual shift.
- **Overlapping cues** that make text jump or stack unexpectedly. See [how to avoid overlapping captions](guide:avoid-overlapping-captions).
- **Wrong encoding**, producing mojibake for non-English text.
- **Lines that are too long** to read comfortably. A common guideline is at most about 42 characters per line and two lines per cue — check your platform's own rules.

The [Subtitle Repair](tool:subtitle-repair) tool fixes most structural problems, and the [Quality Checker](tool:subtitle-quality-checker) reports timing and readability issues. A deliberately broken file is available on the [examples page](page:examples).

## Player and editor support

SRT is supported by nearly all desktop media players, most video editors and the major video platforms. The notable exception is the web: the HTML `<track>` element plays WebVTT, not SRT, so convert with [SRT to VTT](tool:srt-to-vtt) before adding subtitles to a web page.

## Converting SRT

Converting *from* SRT is lossless for timing and text. Converting *to* SRT from a richer format drops styling, positions and comments; Subtitle Studio's converters list those losses before you download.
