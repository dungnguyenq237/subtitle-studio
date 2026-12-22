---
title: How to Import SRT Subtitles into CapCut
description: Prepare an SRT file CapCut can import, find the caption import option in desktop or mobile, and fix encoding, format and timing problems after importing.
summary: Get a clean SRT file into CapCut as editable captions and solve the usual import, character and timing problems.
published: 2026-12-22
updated: 2026-12-22
category: platforms
tools: subtitle-converter, subtitle-repair, subtitle-encoding-fixer
related: fix-vietnamese-subtitle-encoding, repair-corrupted-subtitle-files, import-subtitles-into-premiere-pro, srt-vs-webvtt-vs-ass
---

Many versions of CapCut can import an SRT file as editable captions, so you can write or fix subtitles elsewhere and bring them in instead of relying only on auto-captions. Save the file as clean, UTF-8 SRT, then look for the option to import or upload a local captions file in CapCut's text or captions area. Feature names and availability vary between desktop, mobile and web versions, regions and plans.

## Why import captions instead of auto-generating them

CapCut's automatic captions are quick, but importing your own file is useful when you already have an accurate script, when you need a language or spelling the recogniser handles poorly, when someone else translated your video, or when you want the same captions across several edits. It also keeps your caption text in a plain file you control.

## Prepare the file

CapCut's importers are generally stricter than desktop players. A file that VLC tolerates can still fail to import. Before importing:

1. **Use SRT.** It is the format most commonly accepted for caption import. If you have WebVTT, ASS, SBV or TTML, convert it with the [Subtitle Converter](/subtitle-converter/).
2. **Save as UTF-8.** Vietnamese, Thai, Chinese, accented European letters and emoji depend on it. The [Subtitle Encoding Fixer](/subtitle-encoding-fixer/) detects the current encoding and re-saves as UTF-8.
3. **Repair the structure.** Each cue needs a number, a timing line with `-->` and comma milliseconds, the text, and a blank line. The [Subtitle Repair](/subtitle-repair/) tool fixes missing numbers, wrong separators, empty cues and blocks out of order.
4. **Remove styling tags.** CapCut applies its own text styles. HTML-style tags such as `<i>` or `<font color>` and ASS override tags such as `{\an8}` may be ignored or displayed as literal text, depending on the version. Converting with formatting stripped avoids the question.
5. **Keep lines short for vertical video.** On a 9:16 frame, a 42-character line is wide. Shorter cues with one line each usually work better and are easier to restyle in CapCut.

::tool[subtitle-repair]

## Import in CapCut

Menus differ between CapCut desktop, mobile apps and the web editor, and they change with updates, so treat this as a general route rather than exact labels:

1. Open your project and place the video on the timeline, starting at the very beginning.
2. Open the **Text** or **Captions** area of the editor.
3. Look for an option to import, upload or add **local captions** or a captions file, as opposed to generating auto-captions.
4. Select your `.srt` file. CapCut usually adds the captions as a caption track aligned to the start of the timeline.
5. Select the caption track to change font, size, position and animation for all captions at once.
6. Play through the video and check timing, especially near cuts you made after the subtitles were written.

If you cannot find an import option, check CapCut's official [help center](https://www.capcut.com/help) for your platform. Some features are limited to particular versions, regions or plans.

## Example: herb storage short video

This four-cue SRT for a short cooking tip uses one short line per cue, which suits a vertical frame.

::sample[guide-capcut-captions.srt]

```
1
00:00:00,300 --> 00:00:01,800
3 ways to store herbs

2
00:00:02,000 --> 00:00:03,900
1. Stems in a jar of water
```

The same video with Vietnamese captions is a good test file for encoding. Saved as UTF-8, every diacritic should appear exactly as written after import:

::sample[guide-capcut-captions-vi.srt]

```
1
00:00:00,300 --> 00:00:01,800
3 cách bảo quản rau thơm
```

If the imported text shows question marks, empty boxes or sequences such as `cÃ¡ch` instead of `cách`, the file is not clean UTF-8, or the garbled text was already saved into it by an earlier tool. The encoding fixer handles both cases; run the file through it and import again.

## Troubleshooting

### The file will not import

- The extension is right but the content is not SRT, for example a WebVTT file renamed to `.srt`. WebVTT starts with `WEBVTT` and uses dots in timestamps. Convert it properly.
- A timestamp is malformed, such as `00:00:03.900` with a dot, `0:00:03,900` with a single-digit hour, or a missing `-->`. Repair the file.
- Windows saved it as `captions.srt.txt`. Turn on file name extensions in File Explorer and rename it.
- The file has a cue with no text or text with no timing. Repair removes or reports these.

### Characters look wrong

- Accents or Vietnamese tones are broken: convert to UTF-8.
- Some symbols or emoji show as boxes even in UTF-8: the chosen CapCut font may not include them. Try another font.

### Captions are out of sync

- **All captions are late or early by the same amount.** The video clip probably does not start at the beginning of the timeline, or you trimmed the start of the clip. Either move the caption track, or shift the file with [Subtitle Sync](/subtitle-sync/) before importing.
- **Captions drift later and later.** The subtitles were made for a different cut or speed of the video. See the [frame rates guide](/guides/frame-rates-and-subtitle-sync/).
- **Sync breaks after one point.** You cut or inserted footage after the subtitles were made. Split the subtitle file at that point, or adjust the affected captions in CapCut.

### Captions overlap or flicker

Overlapping cues can show as two captions at once or as rapid flicker. Fix overlaps before importing; see [avoiding overlapping captions](/guides/avoid-overlapping-captions/).

## Limitations

CapCut is a third-party product and Subtitle Studio is not affiliated with it. The availability of caption import, the accepted formats, the maximum file size and the exact menus are decided by CapCut and can change at any time. Imported captions take on CapCut's styling, so positions and styles in the original file are not kept. If you need styled subtitles burned into the video exactly as designed, an ASS-capable workflow may serve you better; see [SRT vs WebVTT vs ASS](/guides/srt-vs-webvtt-vs-ass/).
