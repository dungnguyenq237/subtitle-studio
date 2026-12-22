---
title: SRT vs WebVTT vs ASS: Which Subtitle Format to Use
description: Compare SRT, WebVTT and ASS subtitles side by side, plus SBV and TTML: timing syntax, styling, positioning, support and when each format is the right pick.
summary: A side-by-side comparison of the main subtitle formats and a simple rule for choosing the right one for each destination.
published: 2026-12-22
updated: 2026-12-22
category: formats
tools: subtitle-converter
related: preserve-subtitle-formatting, convert-srt-to-webvtt, troubleshoot-unsupported-subtitle-formats, add-subtitles-to-youtube
---

Use **SRT** when you need the widest compatibility with players, editors and upload forms. Use **WebVTT** for video on web pages, because it is the format browsers support natively through the HTML `<track>` element. Use **ASS** when the look matters: fonts, colours, exact positioning and karaoke effects, usually for files played in desktop players or burned into the video. SBV and TTML are niche formats you will meet mostly on YouTube and in broadcast or streaming workflows.

## The same subtitle in five formats

The clearest way to see the differences is one short travel vlog cue pair written in each format. The second cue is italic and, where the format allows, placed at the top of the frame.

**SRT** (SubRip): numbered blocks, comma before milliseconds, no positioning.

```
1
00:00:01,000 --> 00:00:03,500
Pack light for the night train.

2
00:00:04,000 --> 00:00:06,250
<i>Next stop: Huế.</i>
```

**WebVTT**: a `WEBVTT` header, a dot before milliseconds, and optional cue settings after the timing.

```
WEBVTT

1
00:00:01.000 --> 00:00:03.500
Pack light for the night train.

2
00:00:04.000 --> 00:00:06.250 line:10%
<i>Next stop: Huế.</i>
```

**ASS** (Advanced SubStation Alpha): a script header, named styles, and one `Dialogue:` line per event with centisecond timing. `{\an8}` moves the line to top centre; `{\i1}` turns on italics.

```
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:03.50,Default,,0,0,0,,Pack light for the night train.
Dialogue: 0,0:00:04.00,0:00:06.25,Default,,0,0,0,,{\an8\i1}Next stop: Huế.{\i0}
```

**SBV** (YouTube): start and end on one line separated by a comma; plain text only.

```
0:00:01.000,0:00:03.500
Pack light for the night train.
```

**TTML**: XML, with regions for placement and `tts:` attributes for styling.

```
<p begin="00:00:04.000" end="00:00:06.250" region="top">
  <span tts:fontStyle="italic">Next stop: Huế.</span>
</p>
```

Download the complete files to open them in your own player or editor:

::sample[guide-formats-compare.srt]

::sample[guide-formats-compare.vtt]

::sample[guide-formats-compare.ass]

::sample[guide-formats-compare.sbv]

::sample[guide-formats-compare.ttml]

## Comparison table

| Feature | SRT | WebVTT | ASS | SBV | TTML |
|---|---|---|---|---|---|
| Timing syntax | `00:00:01,000` | `00:00:01.000` (hours optional) | `0:00:01.00` (centiseconds) | `0:00:01.000,0:00:03.500` | `begin`/`end` attributes; clock, frames or ticks |
| Basic styling | `<i>`, `<b>`, `<u>` widely; `<font>` in some players | `<i>`, `<b>`, `<u>`, classes, voices, CSS via `::cue` | Full: fonts, sizes, colours, outlines, shadows | None | Rich, via `tts:` attributes |
| Positioning | No standard way | Cue settings: `line`, `position`, `align`, `size`, regions | Alignment, margins, `\pos`, `\move` | None | Regions with origin and extent |
| Metadata and comments | None | `NOTE` blocks, header text, cue IDs | Script info, style definitions, comments | None | Full XML head: language, styles, layout |
| Effects | None | Limited | Karaoke, animation, drawing | None | Limited |
| Players | Almost universal | Browsers, many players | Desktop players such as VLC and mpv; limited elsewhere | YouTube | Broadcast, streaming, some web players |
| Editors and upload forms | Almost universal | Common | Specialist subtitle editors | YouTube Studio | Professional tools |
| Web pages | Needs conversion | Native via `<track>` | Needs a JavaScript renderer | No | Some players and libraries |

Format details are on the reference pages for [SRT](/formats/srt/), [WebVTT](/formats/webvtt/), [ASS](/formats/ass/), [SBV](/formats/sbv/) and [TTML](/formats/ttml/).

## How to choose

1. **Where will the file be played or uploaded?** That decides almost everything. Check what the destination accepts before thinking about features.
2. **HTML5 video on your own site:** WebVTT. Browsers only load WebVTT through `<track>`, and MDN's [WebVTT documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebVTT_API) covers the cue settings and styling.
3. **Uploading to a platform, video editor or media server:** SRT unless the documentation says otherwise. It is the format most likely to be accepted without surprises.
4. **Styled subtitles, signs, karaoke or anime-style typesetting:** ASS, and keep the ASS file as your master even if you also export SRT.
5. **YouTube:** SRT, SBV and WebVTT all work. See [adding subtitles to YouTube](/guides/add-subtitles-to-youtube/).
6. **Broadcast or a streaming service's delivery spec:** whatever the spec names, often a TTML profile. Follow the spec exactly; generic TTML may not pass validation.
7. **Need several targets?** Keep one master in the richest format you use and convert to each target, rather than converting one output into another.

::tool[subtitle-converter]

## Converting between them

Converting downwards (ASS to SRT, WebVTT to SRT, anything to SBV) removes features the target cannot express. Subtitle Studio's [Subtitle Converter](/subtitle-converter/) lists what will be lost, such as styles, positioning, karaoke tags or WebVTT notes, before you download. Converting upwards (SRT to ASS or WebVTT) is lossless for text and timing, but it does not invent styling: you get a default style you can then edit.

Timing precision also differs. ASS stores centiseconds, so a cue ending at `00:00:06,255` in SRT becomes `0:00:06.25` or `0:00:06.26` in ASS depending on rounding. That is a 5 ms difference and invisible on screen, but it can turn a zero gap into a tiny overlap. The [preserving formatting guide](/guides/preserve-subtitle-formatting/) covers losses in more detail.

## Common mistakes

- **Renaming instead of converting.** Changing `.srt` to `.vtt` leaves the commas and missing header in place, and browsers will refuse it. Convert the content.
- **Expecting SRT positioning to work everywhere.** Some players read `{\an8}` tags inside SRT text, others show them literally. If position matters, use WebVTT or ASS.
- **Using ASS on the web.** Browsers do not render ASS natively. Convert to WebVTT, accepting the styling loss, or use a dedicated renderer.
- **Assuming TTML is one format.** TTML has several profiles (for example IMSC and DFXP-style files). A file valid in one tool may be rejected by another.

## Limitations

Player support changes over time and varies between devices, apps and versions, so the table describes typical support rather than guarantees. When a specific platform publishes a list of accepted formats, that list is the authority. For the WebVTT syntax itself, the W3C publishes the [WebVTT specification](https://www.w3.org/TR/webvtt1/).
