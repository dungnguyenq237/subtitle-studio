---
title: Frame Rates and Subtitle Sync: 23.976, 24, 25 and 29.97
description: Understand how frame rates break subtitle sync: NTSC 1000/1001 rates, the 4% PAL speed-up, frame-based files, and how to tell drift from a fixed offset.
summary: Why subtitles made for one frame rate drift on another, how to recognise it, and how to calculate and apply the right correction.
published: 2026-12-22
updated: 2026-12-22
category: timing
tools: subtitle-frame-rate-converter, subtitle-drift-fixer, subtitle-sync
related: fix-subtitle-drift, fix-subtitles-too-early-or-late, import-subtitles-into-premiere-pro
---

If subtitles start in sync but drift steadily further out over the length of a video, the subtitle file was probably timed for a different version of the video running at a different speed, usually 23.976 fps versus 25 fps. A fixed shift cannot fix that. You need to scale every timestamp by the ratio between the two frame rates, which is what a frame rate converter does.

## Frame rate basics

Video is a sequence of still frames. The frame rate (frames per second, fps) says how many are shown each second. Common rates are:

| Label | Exact value | Typical use |
|---|---|---|
| 23.976 | 24000/1001 | Film and most streaming releases in NTSC regions |
| 24 | 24 | Cinema, some digital releases |
| 25 | 25 | PAL television and many European and Asian broadcasts |
| 29.97 | 30000/1001 | NTSC television |
| 30 | 30 | Web and phone recordings |
| 50, 59.94, 60 | 50, 60000/1001, 60 | High frame rate recordings, sports, games |

The odd-looking NTSC rates come from colour television: rates were slowed by a factor of 1000/1001 for technical reasons, so "24" became 23.976... and "30" became 29.97.... They are exact fractions, not rounded decimals, which matters when you calculate over long durations.

## Time-based and frame-based subtitle formats

Most subtitle formats store **time**. SRT, WebVTT, ASS, SBV and most TTML files say "show this at 1 minute 5.250 seconds". A time-based subtitle stays correct on any copy of the video that runs at the same speed, whatever its frame rate.

Some older formats store **frames**. MicroDVD `.sub` files look like this:

```
{1000}{1060}The tide tables are pinned by the door.
```

That means "from frame 1000 to frame 1060". To turn it into time you must know the frame rate: frame 1000 is 41.708 seconds at 23.976 fps but exactly 40 seconds at 25 fps. Opening a frame-based file with the wrong frame rate assumption produces drift from the first line. Subtitle Studio reads time-based formats only; a frame-based file needs converting to SRT in a desktop subtitle editor first, with the correct frame rate selected.

## Why the wrong speed causes drift

The problem is not the frame rate on its own; it is a change in **playback speed**. The classic case is the PAL speed-up: a film shot at 24 fps (or 23.976) was traditionally broadcast and released on PAL video at 25 fps by playing every frame once, slightly faster. Nothing was dropped, so the whole programme runs about 4% faster and is about 4% shorter.

Subtitles timed against the 23.976 fps release are therefore too slow for the 25 fps release, by a factor of:

```
25 / 23.976 = 25 × 1001 / 24000 = 1.0427
```

Going the other way, from 25 fps to 23.976 fps, every timestamp must be multiplied by 1.0427; going from 23.976 to 25 it must be divided by 1.0427 (multiplied by 0.9590).

## Worked example: 90 minutes at the wrong speed

Take a sailing documentary subtitle file timed for a 23.976 fps release, played with a 25 fps copy of the same programme.

::sample[guide-fps-pal-input.srt]

| Subtitle time in file | Where the line is in the 25 fps video | Error |
|---|---|---|
| 00:00:10.000 | 00:00:09.590 | 0.4 s late |
| 00:10:00.000 | 00:09:35.425 | 24.6 s late |
| 00:45:00.000 | 00:43:09.411 | 1 min 50.6 s late |
| 01:30:00.000 | 01:26:18.821 | 3 min 41.2 s late |

The error is about 4.1% of the elapsed time: barely noticeable in the first minute, hopeless by the end. A smaller mismatch behaves the same way more gently. Between 23.976 and 24 fps the factor is 1.001, which adds up to about 5.4 seconds over 90 minutes: subtitles that feel "a bit late" by the last scenes.

Converting the file from 23.976 to 25 fps scales every timestamp by 24000/25025:

```
1
00:00:09,590 --> 00:00:11,988
The tide tables are pinned by the door.

4
01:26:18,821 --> 01:26:21,698
Home again, with salt in our hair.
```

::sample[guide-fps-pal-output.srt]

## Fixed offset or frame rate mismatch?

Check two lines, one near the start and one near the end. Note how far off each one is.

1. **Same error at both points** (for example 2 seconds late at minute 1 and at minute 80): a fixed offset. Use [Subtitle Sync](/subtitle-sync/) to shift everything. See [fixing subtitles that are too early or late](/guides/fix-subtitles-too-early-or-late/).
2. **Error grows in proportion to time:** a speed mismatch. Divide where the line *should* be by where it *is* in the file. A result of about 0.959 or 1.043 means 23.976/24 versus 25; about 0.999 or 1.001 means 23.976 versus 24 or 29.97 versus 30.
3. **Grows, but the ratio is not a standard one:** often an offset plus a speed change, or a different edit. Use two reference points in the [Subtitle Drift Fixer](/subtitle-drift-fixer/), which calculates the scale and offset together.
4. **Jumps suddenly at one point and then stays constant:** the video has a cut, an extra scene or a different intro. No global correction will fix it; split the file at that point and shift each part separately.

## Fix it step by step

1. Find the frame rate of your video. Most players show it in a media information or codec window; video editors show it in clip properties.
2. Work out which rate the subtitles were made for, using the ratio test above or the release notes that came with the file.
3. Open the [Subtitle Frame Rate Converter](/subtitle-frame-rate-converter/), choose the original rate and the target rate, and convert.
4. Check a line near the start, middle and end. If everything is now consistently a little early or late, apply a small fixed shift as well.

::tool[subtitle-frame-rate-converter]

## Limitations and pitfalls

- **Only use frame rate conversion when the speed changed.** A 23.976 fps file re-encoded to 29.97 fps with pulldown plays at the same speed; its time-based subtitles need no conversion at all. Converting them would create drift.
- **Same frame rate, different edits.** Two releases at the same rate can still differ by a missing logo, recap or scene. That shows up as a jump, not a steady drift.
- **Rounding.** Converted times are rounded to whole milliseconds, and ASS rounds to centiseconds. This is far below what a viewer can notice.
- **Audio pitch.** Some PAL releases were pitch-corrected and some were not; that does not affect subtitles, only the speed does.

If the drift does not match any standard ratio, the [drift guide](/guides/fix-subtitle-drift/) walks through the two-point method in detail.
