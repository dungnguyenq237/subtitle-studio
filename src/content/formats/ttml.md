---
title: TTML and DFXP Subtitle Format Explained | Subtitle Studio
description: How TTML (Timed Text Markup Language) and DFXP files work: XML structure, time expressions, frame rates, styles, regions, profiles and converting to SRT.
h1: TTML and DFXP subtitle format
lead: TTML is the W3C's XML format for timed text, used in broadcast and streaming delivery. It can describe rich styling and layout precisely — and its many timing options are the most common reason conversions go wrong.
name: TTML
extension: `.ttml`, `.dfxp`, sometimes `.xml`
mime: `application/ttml+xml`
timing: Clock times (`00:01:02.500`), frames (`00:01:02:12`) or offsets (`62.5s`, `1500ms`, `25f`, ticks)
styling: XML styling attributes (`tts:*`), named styles and regions
spec: W3C [TTML1](https://www.w3.org/TR/ttml1/) and [TTML2](https://www.w3.org/TR/ttml2/)
updated: 2026-12-22
tools: ttml-to-srt, subtitle-converter, batch-subtitle-converter, subtitle-repair
guides: troubleshoot-unsupported-subtitle-formats, preserve-subtitle-formatting, frame-rates-and-subtitle-sync
---
## What TTML is

TTML (Timed Text Markup Language) is an XML vocabulary for subtitles and captions. A document has a `<head>` with styles and layout regions and a `<body>` with timed paragraphs. Because it is XML, it can carry detailed styling, positioning and metadata, and it can be validated against a schema.

## Where it comes from

TTML is a W3C standard. The first version was developed under the name **DFXP** (Distribution Format Exchange Profile) and published as [TTML1](https://www.w3.org/TR/ttml1/); [TTML2](https://www.w3.org/TR/ttml2/) adds features such as richer text layout, ruby and audio description support. Industry groups define **profiles** that restrict TTML for specific uses — for example IMSC (for internet media subtitles and captions), EBU-TT-D and SMPTE-TT. A service asking for "TTML" usually means one of these profiles, so check its delivery specification.

## What DFXP means today

"DFXP" survives mainly as a file extension and a name in older tools. A `.dfxp` file is normally a TTML1 document. Files written against draft versions may use an older namespace such as `http://www.w3.org/2006/10/ttaf1` instead of `http://www.w3.org/ns/ttml`; some tools reject those until the namespace is updated.

## File structure

```xml
<?xml version="1.0" encoding="UTF-8"?>
<tt xmlns="http://www.w3.org/ns/ttml"                     ← TTML namespace
    xmlns:tts="http://www.w3.org/ns/ttml#styling"         ← styling attributes
    xmlns:ttp="http://www.w3.org/ns/ttml#parameter"       ← timing parameters
    ttp:timeBase="media" xml:lang="en">
  <head>
    <styling>
      <style xml:id="emphasis" tts:fontStyle="italic"/>   ← named style
    </styling>
    <layout>
      <region xml:id="top" tts:origin="10% 5%" tts:extent="80% 15%"/>  ← screen area
    </layout>
  </head>
  <body>
    <div>
      <p begin="00:00:01.000" end="00:00:03.500">TTML is an XML format for timed text.</p>
      <p begin="00:00:04.000" end="00:00:06.800">Line breaks use the<br/>br element.</p>
      <p begin="00:00:10.400" end="00:00:13.000" region="top"><span style="emphasis">Spans</span> can be styled.</p>
      <p begin="13.5s" dur="2.75s">An offset plus a duration.</p>   ← dur instead of end
    </div>
  </body>
</tt>
```

Annotations after `←` are explanations, not file content.

::sample[sample-basic.ttml]

## Timing syntax

TTML has several time expressions, and a converter must support the ones your file uses:

| Expression | Example | Meaning |
|---|---|---|
| Clock time | `00:01:02.500` | Hours, minutes, seconds and a decimal fraction |
| Clock time with frames | `00:01:02:12` | The last field is a frame number; needs `ttp:frameRate` |
| Offset in seconds | `62.5s` | Also `h`, `m`, `ms` units |
| Offset in frames | `1500f` | Frames at the document frame rate |
| Offset in ticks | `625000000t` | Ticks at `ttp:tickRate` (common in streaming exports) |

Elements can use `begin` with `end` or `dur`, and times on nested elements are relative to their parent by default. Frame-based times also depend on `ttp:frameRateMultiplier` (for example `1000 1001` for 29.97 fps). If these parameters are missing or misread, every cue drifts. Try the frame-based DFXP sample to test a converter:

::sample[sample-frames.dfxp]

## Styling and positioning

Styles use attributes in the `tts:` namespace — `tts:color`, `tts:backgroundColor`, `tts:fontFamily`, `tts:fontSize`, `tts:fontStyle`, `tts:textAlign`, `tts:textOutline` and more — applied inline, through named `<style>` elements or inherited from regions. Regions define rectangular screen areas with `tts:origin` and `tts:extent`, and `tts:displayAlign` decides whether text sits at the top or bottom of the region.

## Metadata

The `<head>` can contain `<metadata>` with elements such as `ttm:title`, `ttm:desc`, `ttm:copyright` and `ttm:agent` (speakers). `xml:lang` declares the language. Profiles often require additional metadata.

## Common pitfalls

- **Namespaces** — a missing or outdated namespace makes elements unrecognised.
- **Frame rate parameters** missing for frame-based times, or a forgotten `ttp:frameRateMultiplier`.
- **Tick rate** not taken into account for `t` offsets.
- **Relative timing** in nested `<div>` or `<span>` elements interpreted as absolute.
- **Whitespace** — line breaks in the XML source are not line breaks on screen; only `<br/>` is.
- **Escaping** — `&` and `<` in text must be written `&amp;` and `&lt;`.
- **Regions lost on conversion** — SRT has no regions, so text placed at the top moves to the bottom.

## Player and editor support

TTML is common in professional workflows, broadcast, streaming platforms and video delivery pipelines. Browsers do not play TTML through `<track>`, and many desktop players do not open it. Professional subtitle editors and some media frameworks support it, often limited to particular profiles.

## Converting TTML

[TTML to SRT](tool:ttml-to-srt) converts text and timing and reports styles and regions that cannot be represented. It accepts `.ttml`, `.dfxp` and `.xml` files. To convert many delivery files at once, use the [Batch Subtitle Converter](tool:batch-subtitle-converter).
