---
title: How to Import SRT Captions into Adobe Premiere Pro
description: Bring SRT captions into Premiere Pro as an editable caption track, then fix one-hour timecode offsets, frame rounding, encoding errors and rejected files.
summary: Import an SRT file into Premiere Pro as captions and fix the timecode, frame rate and encoding problems that commonly follow.
published: 2026-12-22
updated: 2026-12-22
category: platforms
tools: subtitle-sync, subtitle-converter
related: frame-rates-and-subtitle-sync, import-subtitles-into-capcut, fix-subtitles-too-early-or-late, avoid-overlapping-captions
---

Premiere Pro can import SRT files as captions. Import the `.srt` like any other media file, then drag it onto your sequence, where it becomes a caption track you can restyle and edit. The most common surprise is timing: if your sequence starts at a timecode such as 01:00:00:00, captions can land exactly one hour away from the picture, which a one-hour shift in the subtitle file fixes.

Adobe changes the captions workflow between releases, and recent versions handle captions through the Text panel. The steps below describe the general approach; Adobe's [Premiere Pro user guide](https://helpx.adobe.com/premiere-pro/user-guide.html) has the current, version-specific instructions.

## Prepare the SRT file

1. **Check the format.** Premiere Pro accepts SRT and several broadcast caption formats. If your file is WebVTT, ASS, SBV or TTML and Premiere will not take it, convert it to SRT with the [Subtitle Converter](/subtitle-converter/).
2. **Save as UTF-8.** This keeps accented and non-Latin characters intact. Use the [Subtitle Encoding Fixer](/subtitle-encoding-fixer/) if you are unsure.
3. **Fix overlaps.** Caption tracks do not handle overlapping cues well. Trim them first; see [avoiding overlapping captions](/guides/avoid-overlapping-captions/).
4. **Know your sequence's start timecode.** Open the sequence settings or look at the timecode at the very start of the timeline. Many professional templates start at 01:00:00:00 rather than 00:00:00:00.

::tool[subtitle-converter]

## Import captions into a sequence

1. Choose **File → Import** and select your `.srt` file. It appears in the Project panel as a captions item.
2. Drag it onto the timeline of your sequence. Depending on the version, Premiere may ask which caption format or stream to create; for normal subtitles, a subtitle-style track is the usual choice.
3. Line the caption item up with the start of the sequence if it did not snap there.
4. Use the **Text** panel's captions view to read, edit and search caption text, and the **Essential Graphics** or caption style options to set font, size, background and position for the track.
5. Play through and check sync at the start, middle and end.

When you export, you can usually burn captions into the picture or create a separate sidecar caption file. The choice depends on where the video is going; platforms that accept caption files generally prefer sidecar captions because viewers can turn them off.

## The one-hour timecode offset

Subtitle files store time from zero. Editing sequences often do not: broadcast convention is to start programme timecode at 01:00:00:00. When the two meet, you can get captions placed an hour away from the picture, and how they are mapped can vary by version and workflow.

The fix is to make the file's timing match the sequence:

- **The SRT starts near 00:00:00 but your sequence starts at 01:00:00:00**, and captions land one hour too early (or Premiere places them before the sequence content): add one hour.
- **The SRT starts near 01:00:00 (because it was exported from a sequence with hour-one timecode) but your new sequence starts at zero**: subtract one hour.

Use [Subtitle Sync](/subtitle-sync/) with a shift of plus or minus exactly one hour (3,600,000 ms).

::tool[subtitle-sync]

### Worked example

A file exported from a camera-tips sequence that started at 01:00:00:00:

```
1
01:00:02,000 --> 01:00:04,600
Set the tripod at eye level.

2
01:00:05,000 --> 01:00:07,800
Lock focus on the subject,
not the background.
```

::sample[guide-premiere-01h.srt]

Imported into a sequence that starts at 00:00:00:00, these captions sit an hour after the end of a ten-second clip. Shifting by minus one hour gives:

```
1
00:00:02,000 --> 00:00:04,600
Set the tripod at eye level.

2
00:00:05,000 --> 00:00:07,800
Lock focus on the subject,
not the background.
```

::sample[guide-premiere-00h.srt]

Only the hour changes. Relative timing between cues is untouched, so if the captions were in sync in the original sequence, they will be in sync again.

## Frame rate and rounding

Premiere positions captions on the frame grid of the sequence. An SRT timestamp in milliseconds is therefore snapped to the nearest frame: at 25 fps each frame lasts 40 ms, at 29.97 fps about 33 ms. That rounding is too small to see, but it explains why a cue at `00:00:04,610` may show as frame 4:15 at 25 fps.

What rounding cannot explain is captions that slide further out of sync as the sequence plays. That means the subtitle file was timed for a version of the video running at a different speed, such as a 25 fps PAL copy versus a 23.976 fps master. Correct it with the [Subtitle Frame Rate Converter](/subtitle-frame-rate-converter/) before importing; the [frame rates guide](/guides/frame-rates-and-subtitle-sync/) explains how to recognise it.

Also check drop-frame versus non-drop-frame timecode when comparing numbers at 29.97 fps: the displayed timecode and real elapsed time diverge in non-drop-frame timecode, by about 3.6 seconds per hour.

## Troubleshooting

- **The file will not import or shows as unsupported.** Make sure the extension is `.srt` and the content is real SRT: numbered blocks, `-->` timing lines with comma milliseconds, blank lines between cues. Repair it with [Subtitle Repair](/subtitle-repair/).
- **Garbled characters.** Re-save as UTF-8 and import again; remove the old caption item first so you do not keep using the broken one.
- **Italic tags show as text or formatting is lost.** Premiere applies its own caption styling. Expect to restyle in Premiere rather than rely on tags from the file.
- **Some captions are missing or merged.** Overlapping or zero-length cues may be dropped or combined. Check the file with the [Subtitle Quality Checker](/subtitle-quality-checker/).
- **Captions are a few seconds off throughout.** You trimmed or added footage at the head after creating the subtitles. Shift the file by that amount, or move the caption track.

## Limitations

Premiere Pro is an Adobe product; Subtitle Studio is not affiliated with Adobe. Supported caption formats, the import dialog, Text panel features and caption export options differ between versions, so check Adobe's documentation for the version you use. Subtitle Studio prepares and corrects the file; positioning, styling and burn-in all happen inside Premiere.
