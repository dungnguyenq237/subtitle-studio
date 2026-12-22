---
title: How do I fix subtitles that appear too early or too late?
description: Measure the exact subtitle offset, pick the right sign, shift every cue in one step and recognise when a single offset cannot fix drift or a cut.
summary: Measure the delay against the dialogue, apply one offset to every cue and check the result at the start, middle and end.
published: 2026-12-22
updated: 2026-12-22
category: timing
tools: subtitle-sync, subtitle-drift-fixer, subtitle-editor
related: fix-subtitle-drift, frame-rates-and-subtitle-sync, use-subtitles-with-vlc, edit-srt-files-online
---

If every subtitle is off by the same amount, you need a **fixed offset**: work out `offset = correct time − current time` and shift all cues by that number of seconds. A negative offset moves subtitles earlier, a positive one moves them later. Before you shift anything, check that the error really is constant. If it grows during the video, an offset alone will not work.

## Check that the error is constant

Pick three moments that are easy to hear: a word that starts sharply near the beginning, one around the middle and one near the end. For each, compare when the word is spoken with when its subtitle appears.

| Pattern you see | What it means | Fix |
|---|---|---|
| About the same error at all three points | Constant offset | This guide |
| Small error at the start, large at the end | Progressive drift (often a frame-rate or speed difference) | [Fix subtitle drift](/guides/fix-subtitle-drift/) |
| Correct until a certain scene, then suddenly wrong | Different edit: an intro, recap or ad break was added or removed | Shift only the part after the jump, or find subtitles for the same edit |
| Some cues fine, others wrong at random | The subtitles belong to a different version or were badly timed | Re-time in an editor |

Most people skip this check, and it is the reason a shift "almost works" and then falls apart twenty minutes in.

## How to measure the offset

1. Play the video and pause just as a clearly spoken line begins. Note the video time, for example `00:00:10.0`.
2. Find the subtitle for that line in the file (or watch for the moment it appears) and note its start time, for example `00:00:12.5`.
3. Subtract: `offset = correct time − current time = 10.0 − 12.5 = −2.5 seconds`.
4. Repeat at a middle and late point. If the results agree to within a few tenths of a second, use their average.

The sign rule is simple once you have seen it written down:

- Subtitles appear **after** the speech (late): the offset is **negative**, so the cues move earlier.
- Subtitles appear **before** the speech (early): the offset is **positive**, so the cues move later.

Getting the sign wrong doubles the error instead of removing it. If you shift by +2.5 s and things look twice as bad, you used the wrong sign. Undo, and use −2.5 s.

## Worked example: a city tour that runs 2.5 seconds late

The sample file below belongs to a short walking-tour video. The guide's first words, "Welcome to the old harbour district", start at 2.0 seconds, but the subtitle appears at 4.5 seconds.

```srt
1
00:00:04,500 --> 00:00:07,000
Welcome to the old harbour district.

2
00:00:07,800 --> 00:00:10,900
These warehouses once stored tea and spices.

3
00:00:12,500 --> 00:00:15,000
Watch your step on the cobblestones.
```

Offset: `2.0 − 4.5 = −2.5 s`. Checking cue 3 against the video gives the same value (speech at 10.0 s, cue at 12.5 s), so the error is constant. After shifting every cue by −2.5 s:

```srt
1
00:00:02,000 --> 00:00:04,500
Welcome to the old harbour district.

2
00:00:05,300 --> 00:00:08,400
These warehouses once stored tea and spices.

3
00:00:10,000 --> 00:00:12,500
Watch your step on the cobblestones.
```

Both the start and the end times move, so every cue keeps its original duration (cue 1 is still 2.5 s long). The text and the numbering do not change.

::sample[guide-offset-late.srt]

::sample[guide-offset-fixed.srt]

## Apply the shift permanently

1. Open [Subtitle Sync](/subtitle-sync/) and load your file (SRT, WebVTT, ASS and other common formats). The file is processed in your browser and is not uploaded.
2. Enter the offset in seconds, including the minus sign if the subtitles were late: `-2.5`.
3. Preview the first few cues and confirm the new start times match the moments you measured.
4. Download the result under a new name, keep the original, and test the beginning, middle and end in your player.

::tool[subtitle-sync]

Offsets smaller than about a tenth of a second are hard to notice for most viewers. If your three measurements differ by more than half a second, that is a sign of drift rather than measurement noise.

## VLC's delay keys versus fixing the file

Media players can delay subtitles while you watch. In VLC on Windows and Linux, the default hotkeys are usually **G** and **H**, which move subtitles in 50 ms steps. macOS uses different shortcuts, and hotkeys can be changed in the preferences. Recent VLC versions also offer a track synchronization panel under the Tools menu, though menu names can differ between versions.

A player delay is useful for **measuring**: nudge until the words line up and read the value VLC shows on screen. That value is your offset. In VLC, a positive delay shows subtitles later, which matches the sign rule above. Labels have changed between versions, though, so confirm the direction by eye: if the subtitles were late and now match, your offset is negative.

The player delay is **temporary**. It applies only to that playback session in that player. Your TV, phone, a video editor or the next person you send the file to will still see the original timing. To fix it everywhere, write the offset into the file as described above. See [Use subtitles with VLC](/guides/use-subtitles-with-vlc/) for more player-side options.

## When an offset is not enough

**Drift.** If you measure −1 s at the start and −4 s near the end, the timing is being stretched, not shifted. A frame-rate mismatch between two releases (for example 25 fps versus 23.976 fps) causes exactly this. Use the two-point method in [Fix subtitle drift](/guides/fix-subtitle-drift/) or the [Drift Fixer](/subtitle-drift-fixer/).

**A sudden jump.** If the subtitles are right until a cut and then off by a fixed amount, apply the offset only from that cue onward. You can do this in the [Subtitle Editor](/subtitle-editor/) by selecting the later cues, or by splitting the file, shifting the second part and merging it back.

**Cues before zero.** Moving subtitles earlier can push the first cue before `00:00:00`. If a title card cue starts at 1.0 s and you apply −2.5 s, it has nowhere to go. Subtitle Sync flags these cues so you can choose what to do: trim the start to zero, remove the cue if it was not speech (a credit or a "Subtitles by" line), or check whether the offset is correct. Flipping the sign is not a fix, because it moves every other cue the wrong way.

**Different cuts.** Subtitles made for a theatrical cut will not match an extended edition, however you shift them. Look for subtitles that match your exact version, often identified by runtime.

## Troubleshooting checklist

- **The shift worked for the first scene only.** You have drift or a cut. Measure at the end of the video.
- **Nothing seemed to change.** The player may be loading a different subtitle file with the same name, or a track embedded in the video. Rename your output and load it manually.
- **The file now fails to load.** Check that the output kept its format. An SRT must still use commas in timestamps (`00:00:02,000`), and a WebVTT file must start with `WEBVTT`.
- **Captions overlap after shifting.** Shifting cannot create overlaps, because every cue moves by the same amount. Overlaps you see were already in the source. Fix them with [Subtitle Repair](/subtitle-repair/) or the editor.
