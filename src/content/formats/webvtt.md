---
title: WebVTT (.vtt) Subtitle Format Explained | Subtitle Studio
description: The WebVTT caption format for HTML5 video: file header, timestamps, cue settings, NOTE and STYLE blocks, voice tags, common pitfalls and conversion tips.
h1: WebVTT (.vtt) subtitle format
lead: WebVTT is the caption format of the web. It looks like SRT with a header, but adds positioning, styling hooks, comments and speaker voices — and it is specified by the W3C.
name: WebVTT
extension: `.vtt`
mime: `text/vtt`
timing: `HH:MM:SS.mmm --> HH:MM:SS.mmm` (hours optional, dot before milliseconds)
styling: Tags, classes and voices; CSS through the `::cue` selector
spec: [WebVTT: The Web Video Text Tracks Format](https://www.w3.org/TR/webvtt1/) (W3C)
updated: 2026-12-22
tools: vtt-to-srt, vtt-to-txt, srt-to-vtt, remove-timestamps, subtitle-converter, subtitle-editor
guides: convert-webvtt-to-srt, convert-srt-to-webvtt, create-accessible-captions, extract-transcript-from-subtitles, srt-vs-webvtt-vs-ass
---
## What WebVTT is

WebVTT (Web Video Text Tracks) is a text format for timed text that browsers play through the HTML `<track>` element. Besides subtitles it is used for captions, chapter titles, audio descriptions and timed metadata. Streaming formats such as HLS also carry subtitles as WebVTT.

## Where it comes from

WebVTT grew out of a WHATWG proposal called WebSRT, which deliberately started from the SRT layout. It is now specified by the W3C Timed Text Working Group in [WebVTT: The Web Video Text Tracks Format](https://www.w3.org/TR/webvtt1/). The specification defines exactly how browsers must parse a file, so behaviour is far more predictable than with SRT.

## File structure

```vtt
WEBVTT - optional title after a space   ← required header line

NOTE Comments start with NOTE and run   ← ignored by players
until the next blank line.

STYLE                                   ← CSS for cues (before the first cue)
::cue(.highlight) { color: yellow; }

intro                                   ← optional cue identifier
00:00:01.000 --> 00:00:04.000 line:85% align:center   ← times + cue settings
Cue settings change where text is drawn.

00:05.000 --> 00:07.500                 ← hours can be omitted
<v Maya>The voice tag names who is speaking.</v>
```

Annotations after `←` are explanations, not file content. The full file shows every feature in context:

::sample[sample-webvtt-settings.vtt]

## Timing syntax

- Timestamps use a **dot** before milliseconds: `00:01:02.500`. Hours are optional (`01:02.500`), but minutes, seconds and three-digit milliseconds are required.
- The arrow ` --> ` separates start and end. Cue settings follow the end time on the same line.
- Inside cue text, timestamp tags such as `<00:00:19.300>` mark when each part of the text becomes current — used for karaoke-style highlighting where players support it.
- Cue identifiers are optional and can be any text without `-->`. Numbers copied from SRT are valid identifiers.

## Positioning: cue settings

| Setting | Example | What it does |
|---|---|---|
| `line` | `line:10%` or `line:-1` | Vertical position (or horizontal for vertical text): a percentage, or a line number counted from the top (negative: from the bottom) |
| `position` | `position:20%` | Position of the cue box along the line direction |
| `size` | `size:50%` | Width of the cue box |
| `align` | `align:start` | Text alignment: `start`, `center`, `end`, `left`, `right` |
| `vertical` | `vertical:rl` | Vertical text for languages such as Japanese |
| `region` | `region:roll` | Attach the cue to a REGION block (used for roll-up captions) |

Players differ in how completely they honour these settings, so test in your target player. More background is in the glossary entry on [WebVTT cue settings](page:glossary#webvtt-positioning).

## Styling

Cue text can contain `<i>`, `<b>`, `<u>`, `<ruby>`/`<rt>`, `<lang>`, class spans such as `<c.highlight>` and voice spans `<v Speaker>`. Pages can style cues with the CSS `::cue` pseudo-element, and files can carry their own CSS in `STYLE` blocks. Special characters in text must be escaped: `&amp;`, `&lt;`, `&gt;`; `&lrm;` and `&rlm;` help with mixed-direction text.

## Metadata

There is no formal metadata block. The text after `WEBVTT` on the first line is free-form, and some producers add lines such as `Kind: captions` and `Language: en` directly below it; parsers treat those as part of the ignored header. The language and kind of a track are normally declared in HTML on the `<track>` element instead (`srclang`, `kind`, `label`).

## Common pitfalls

- **Missing `WEBVTT` header** — browsers reject the whole file.
- **Comma before milliseconds** (`00:00:01,000`) — that is SRT syntax and is invalid in WebVTT.
- **Blank line inside cue text** — it ends the cue; the rest is treated as a new block.
- **`-->` inside a NOTE or cue text** — breaks parsing.
- **STYLE blocks after the first cue** — they are ignored.
- **Serving with the wrong MIME type** — some browsers refuse tracks not served as `text/vtt`.
- **Cross-origin tracks** — a `.vtt` file on another domain needs CORS headers and the `crossorigin` attribute on the video.
- **Rolling auto-captions** — files exported from automatic captioning often repeat each line in two consecutive cues. See the rolling captions sample on the [examples page](page:examples).

## Player and editor support

All modern browsers support WebVTT through `<track>`, and most web video players and many desktop players read it. Some video editors and older devices still prefer SRT; [VTT to SRT](tool:vtt-to-srt) converts timing and text, and lists which settings and styles are dropped.

## Converting WebVTT

Converting to SRT keeps text and timing but drops cue settings, regions, STYLE blocks, NOTE comments and voice markup. Converting from SRT to WebVTT is lossless. For a plain transcript, use [VTT to TXT](tool:vtt-to-txt).
