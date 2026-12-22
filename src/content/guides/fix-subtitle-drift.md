---
title: How do I fix subtitles that slowly drift out of sync?
description: Correct subtitles that drift further out of sync over time using two reference cues, with the linear math, a worked example and frame-rate causes.
summary: Use one early and one late reference cue to stretch and shift the timing, which fixes errors that grow over the length of the video.
published: 2026-12-22
updated: 2026-12-22
category: timing
tools: subtitle-drift-fixer, subtitle-frame-rate-converter, subtitle-sync
related: fix-subtitles-too-early-or-late, frame-rates-and-subtitle-sync, subtitle-reading-speed
---

Subtitles that start almost in sync and get worse over time need a **two-point linear correction**, not a fixed offset. You choose one cue near the start and one near the end, note where each should appear, and every cue is stretched and shifted so that both points line up. Everything in between then falls into place, as long as the drift is steady.

## How to recognise drift

Measure the error (correct time minus current time) at the start, middle and end of the video:

| Position | Measured error | Diagnosis |
|---|---|---|
| 2 min | −1.0 s | |
| 26 min | −2.5 s | Error grows steadily: drift |
| 51 min | −4.0 s | |

If all three numbers were roughly −1.0 s, a [fixed offset](/guides/fix-subtitles-too-early-or-late/) would do. If the error jumped from −1 s to −20 s at a single scene, the edit is different (an added or removed scene), and no linear correction will fix it. Drift means the error changes **in proportion to time**.

## The math behind the two-point fix

Each new timestamp is calculated as:

```text
new time = original time × scale + offset

scale  = (late target − early target) / (late original − early original)
offset = early target − early original × scale
```

The scale stretches or compresses the timeline. The offset slides it into place. Both the start and the end of every cue go through the same formula, so cue durations scale slightly too, by a fraction of a percent in typical cases.

### Worked example

A gardening video has subtitles that run fast. Two reference cues:

- Early: "First, clear the bed of old roots" is at `00:01:40.000` (100 s) in the file. The speaker says it at `00:01:41.000` (101 s).
- Late: "In six weeks, you can start picking" is at `00:51:40.000` (3100 s). It is spoken at `00:51:44.000` (3104 s).

```text
scale  = (3104 − 101) / (3100 − 100) = 3003 / 3000 = 1.001
offset = 101 − 100 × 1.001 = 0.9 s
```

Check a cue in the middle at `00:26:40.000` (1600 s): `1600 × 1.001 + 0.9 = 1602.5 s`, which is `00:26:42.500`. The error there was 2.5 s, matching the middle measurement in the table above.

Input excerpt:

```srt
3
00:26:40,000 --> 00:26:42,000
Space the seedlings a hand's width apart.

5
00:51:40,000 --> 00:51:42,000
In six weeks, you can start picking.
```

Output:

```srt
3
00:26:42,500 --> 00:26:44,502
Space the seedlings a hand's width apart.

5
00:51:44,000 --> 00:51:46,002
In six weeks, you can start picking.
```

The 2.000 s cues became 2.002 s long, which is the 0.1% stretch at work. A fixed offset of +1 s would have fixed the first cue and left the last one 3 s early.

::sample[guide-drift-input.srt]

::sample[guide-drift-fixed.srt]

## Step by step with the Drift Fixer

1. Open the video in any player that shows precise time (most desktop players show at least tenths of a second).
2. Near the start, find a line that begins sharply after a pause. Note the time the speech starts, then find that cue's start time in the subtitle file.
3. Do the same near the end of the video.
4. Open the [Drift Fixer](/subtitle-drift-fixer/), load the subtitle file and enter the two pairs: original time and correct time for the early cue, then for the late cue.
5. Preview cues from the middle of the file and compare a few against the video.
6. Download the corrected file and keep the original.

::tool[subtitle-drift-fixer]

## Choosing good reference cues

The quality of the result depends almost entirely on these two points.

- **Spread them as far apart as possible.** An error of 0.2 s in your measurement causes a much bigger scale error when the points are two minutes apart than when they are fifty minutes apart.
- **Pick lines that start after silence.** A line that follows a pause has an unambiguous start. Avoid lines in the middle of fast exchanges or under music.
- **Use the start of the speech, not the end.** Subtitles are timed to the beginning of speech. Ends are often extended for reading time.
- **Avoid the very first and last cues if they are credits or song lyrics.** These are often timed loosely.
- **Make sure both cues are in the same edit.** If there is a cut between them (a recap removed, an intro added), split the file at the cut and correct each part separately.

## Frame-rate differences: the most common cause

Subtitle times in SRT and WebVTT are clock times, so frame rate by itself does not affect them. Drift appears when **two releases of the same film play at different speeds**. The best-known case is the "PAL speed-up": film shot at 23.976 or 24 fps is often played at 25 fps for PAL-region broadcast and disc releases, so it runs about 4% faster.

If your subtitles were timed for the 25 fps version and your video is the 23.976 fps version, every subtitle arrives too early, and the error grows by about 2.5 seconds for every minute of video:

```text
25 / 23.976 ≈ 1.0427   → subtitles need to be stretched by about 4.27%
```

A cue at `00:10:00.000` in the 25 fps file belongs at about `00:10:25.625` in the 23.976 fps video. With an error this large, the problem is obvious within a few minutes, much faster than the gentle drift in the gardening example.

When you know both frame rates, use the [Frame Rate Converter](/subtitle-frame-rate-converter/) instead of measuring points. It applies the exact ratio (23.976 is really 24000/1001). Typical pairs:

| From → To | Factor | Effect |
|---|---|---|
| 25 → 23.976 | ≈ 1.0427 | Subtitles stretched (later) |
| 23.976 → 25 | ≈ 0.9590 | Subtitles compressed (earlier) |
| 25 → 24 | ≈ 1.0417 | Stretched |
| 24 → 23.976 | 1.001 | Very slow drift, about 3.6 s per hour |

::tool[subtitle-frame-rate-converter]

For a deeper explanation of why these numbers exist, see [Frame rates and subtitle sync](/guides/frame-rates-and-subtitle-sync/).

## Troubleshooting

- **The ends are right but the middle is off.** The drift is not linear. Usually the edits differ (a scene missing in one version) rather than the speed. Split at the point where the error changes and fix each part.
- **Everything got worse.** You probably swapped "original" and "target" for one of the points. The original time comes from the subtitle file, the target from the video.
- **The result is close but still off by a constant amount.** Your two measurements had the same bias, for example because you marked the end of speech. Apply a small extra [fixed offset](/subtitle-sync/) afterwards.
- **Old MicroDVD `.sub` files** store frame numbers instead of times. They must be interpreted with the correct frame rate *before* any of this applies. Convert them using the frame rate of the video they were made for.

## Limitations

A linear correction assumes the two versions differ only in speed and starting point. It cannot restore cues for scenes that are missing, remove cues for scenes that were cut, or fix individual cues that were badly timed to begin with. After correcting, run the file through the [Quality Checker](/subtitle-quality-checker/) if reading speed matters. Stretching shortens nothing, but compressing by 4% makes every cue slightly faster to read.
