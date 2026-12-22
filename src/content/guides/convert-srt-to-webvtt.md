---
title: How do I convert SRT to WebVTT for HTML5 video?
description: Convert SRT subtitles to WebVTT that browsers accept: the header, dot timestamps, cue settings, a working track example, MIME type and CORS fixes.
summary: Add the WEBVTT header, switch timestamp commas to dots and serve the file correctly so the browser's track element shows your captions.
published: 2026-12-22
updated: 2026-12-22
category: conversion
tools: srt-to-vtt, subtitle-repair
related: convert-webvtt-to-srt, srt-vs-webvtt-vs-ass, preserve-subtitle-formatting, create-accessible-captions
---

To turn SRT into WebVTT, add a `WEBVTT` line at the top of the file, change the comma before the milliseconds in every timestamp to a dot (`00:00:04,600` becomes `00:00:04.600`) and save the file as UTF-8 with a `.vtt` extension. Renaming `.srt` to `.vtt` is not enough. Browsers reject the file without the header, and the HTML `<track>` element does not play SRT at all.

## What actually differs between SRT and WebVTT

The two formats look almost identical, which is why small mistakes are easy to miss.

| | SRT | WebVTT |
|---|---|---|
| First line | Cue number `1` | `WEBVTT` (optionally followed by a space and a title) |
| Millisecond separator | Comma `00:00:01,200` | Dot `00:00:01.200` |
| Hours in timestamps | Always written | Optional (`01:02.040` is valid) |
| Cue numbers | Expected in most players | Optional identifiers, can be any text |
| Positioning | Not in the format (some players read `{\an8}`) | Cue settings: `line`, `position`, `size`, `align`, `vertical`, `region` |
| Styling | `<i>`, `<b>`, `<u>`, often `<font color>` | `<i>`, `<b>`, `<u>`, classes `<c.name>`, voices `<v Name>`, CSS via `STYLE` blocks |
| Encoding | Whatever the author used | UTF-8 required |
| Browser `<track>` support | No | Yes |

The full syntax is defined in the [W3C WebVTT specification](https://www.w3.org/TR/webvtt1/). MDN has a readable overview of the [WebVTT format](https://developer.mozilla.org/en-US/docs/Web/API/WebVTT_API).

## Example: a product demo in both formats

Source SRT:

```srt
1
00:00:01,200 --> 00:00:04,000
This is the Model K hand grinder.

2
00:00:04,600 --> 00:00:08,250
Turn the dial clockwise
for a finer grind.

3
00:00:09,000 --> 00:00:12,500
<i>(burrs crunching)</i>
```

Converted WebVTT:

```vtt
WEBVTT

1
00:00:01.200 --> 00:00:04.000
This is the Model K hand grinder.

2
00:00:04.600 --> 00:00:08.250
Turn the dial clockwise
for a finer grind.

3
00:00:09.000 --> 00:00:12.500
<i>(burrs crunching)</i>
```

The blank line after `WEBVTT` is required. The cue numbers are optional in WebVTT and harmless if kept, and the `<i>` tag works in both formats.

::sample[guide-webvtt-input.srt]

::sample[guide-webvtt-output.vtt]

## Convert a file step by step

1. Open [SRT to VTT](/srt-to-vtt/) and drop in your `.srt` file. It is converted in your browser, and nothing is uploaded.
2. Read any warnings. Common ones: `<font>` colour tags (not part of WebVTT), `{\an8}` position codes, or cues with broken timestamps.
3. Download the `.vtt` file. It is written as UTF-8.
4. Test it in the place you will publish it: a page with a `<track>` element, your video platform or your player.

::tool[srt-to-vtt]

If the converter reports unreadable blocks, fix the source first with [Subtitle Repair](/subtitle-repair/). Converting a broken SRT gives you a broken VTT.

## Characters that need escaping

SRT players tend to be forgiving with stray symbols. WebVTT is stricter, because `<` starts a tag:

- Write a literal `<` as `&lt;` and `&` as `&amp;` (for example `Salt &amp; pepper`). An unescaped `<3` can make the rest of a cue disappear.
- A cue's text cannot contain the arrow `-->`.
- A blank line ends a cue, so a cue cannot contain an empty line in either format.

## Using the file with HTML5 video

```html
<video controls width="640" crossorigin="anonymous">
  <source src="grinder-demo.mp4" type="video/mp4">
  <track kind="subtitles" src="grinder-demo.en.vtt" srclang="en" label="English" default>
  <track kind="subtitles" src="grinder-demo.vi.vtt" srclang="vi" label="Tiếng Việt">
</video>
```

- `kind="subtitles"` is for translation or dialogue. Use `kind="captions"` when the track also describes sounds for viewers who are deaf or hard of hearing.
- `srclang` is required for subtitle tracks, and `label` is the name viewers see in the menu.
- `default` turns the track on automatically. Use it on one track only.

See MDN's [`<track>` element reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/track) for all attributes.

### Serve it with the right MIME type

The server should send `.vtt` files as `Content-Type: text/vtt`. Some servers send unknown extensions as `text/plain` or `application/octet-stream`, and browsers may refuse the track. On Apache, add `AddType text/vtt .vtt`. On nginx, add `text/vtt vtt;` to the `types` block. Static hosts usually let you set headers per file type.

### Cross-origin tracks (CORS)

If the `.vtt` file is on a different domain from the page, for example a CDN, the browser treats it as a cross-origin request:

1. Add `crossorigin="anonymous"` to the `<video>` element.
2. Configure the subtitle host to send an `Access-Control-Allow-Origin` header that includes your page's origin.

Without both, the track silently fails to load. The browser console usually shows a CORS error. MDN's [CORS guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS) explains the headers.

## Common failures and fixes

| Symptom | Likely cause | Fix |
|---|---|---|
| Track menu is empty or captions never show | Missing `WEBVTT` header, or the file is actually SRT | Convert properly, and check that the first line is exactly `WEBVTT` |
| Only some cues appear | A comma timestamp left in, or a broken cue earlier in the file | Search for `,` inside timing lines, then run Subtitle Repair |
| Works on your server, not when opened from disk | Some browsers block tracks on `file://` pages | Test through a local web server |
| Works on one domain, not on a CDN | CORS | Add `crossorigin` and the response header |
| Accented letters look garbled | File saved in a legacy encoding | Re-save as UTF-8, or use the [Encoding Fixer](/subtitle-encoding-fixer/) |
| Colours from SRT are gone | `<font color>` is not WebVTT | Use `<c.classname>` with a `STYLE` block, or accept the default style |

## Limitations

A converter can only carry over what SRT contains. If your SRT relies on player-specific extras like `<font>` tags or `{\an8}` positioning, the WebVTT output loses them or needs manual cue settings (for example `line:0` to place a cue at the top). Browser caption rendering also varies: font, size and background follow the browser and the viewer's caption preferences, so check the result in the browsers your audience uses.

For a broader comparison of formats, see [SRT vs WebVTT vs ASS](/guides/srt-vs-webvtt-vs-ass/) and the format pages for [SRT](/formats/srt/) and [WebVTT](/formats/webvtt/).
