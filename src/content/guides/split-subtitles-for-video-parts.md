---
title: How do I split a subtitle file to match video parts?
description: Cut one subtitle file into parts by time, cue number or count, reset each part to start at zero and match the exact cut points of your video clips.
summary: Split subtitles at the same moments the video was cut, restart each part's clock at zero and handle the cues that cross a cut.
published: 2026-12-22
updated: 2026-12-22
category: editing
tools: split-subtitles, subtitle-sync, subtitle-editor
related: merge-subtitle-files, fix-subtitles-too-early-or-late, import-subtitles-into-capcut, add-subtitles-to-youtube
---

To split subtitles for video parts, cut the subtitle file at **exactly the same times** as the video, then **reset each part's timestamps** so it starts at `00:00:00`. A cue at 30:02.4 in the full file becomes 00:02.4 in part 2 if part 2 begins at 30:00. Use the real cut points of your video files, not the times you intended. Video cutters often move cuts slightly.

## When you need this

- You cut a long recording into chapters, lessons or social clips, and each clip needs its own subtitles.
- A platform limits video length, so the upload is split into parts.
- You want to translate or review a long file in sections and keep them separate.
- An old release came as CD1/CD2 and your subtitles are one file (or the reverse, covered in [Merge subtitle files](/guides/merge-subtitle-files/)).

## Three ways to choose split points

| Method | Use when | Example |
|---|---|---|
| **By time** | You know where the video was cut | Split at `00:30:00.000` |
| **By cue number** | You want a clean break at a specific line | Part 2 starts at cue 214 |
| **By equal duration or count** | You are splitting for review or translation, not for a specific video | Four parts, or every 10 minutes |

For video parts, **by time** is almost always right, because the video defines the cut. Cue-based and count-based splitting are useful for workloads, such as giving four translators a quarter of the file each, where the parts are merged back later and the timing must *not* be reset.

## Worked example: a pottery course in two parts

The full recording is cut at 30:00 into two videos. The subtitles around the cut:

```srt
2
00:29:50,000 --> 00:29:53,500
Let the bowl dry overnight.

3
00:29:54,200 --> 00:29:57,800
In part two, we trim and glaze it.

4
00:30:02,400 --> 00:30:05,000
Welcome back. The bowl is now leather-hard.

5
00:30:06,000 --> 00:30:09,100
Trim the foot with a loop tool.
```

Splitting at `00:30:00.000` with timestamps reset gives a part 2 file that starts fresh:

```srt
1
00:00:02,400 --> 00:00:05,000
Welcome back. The bowl is now leather-hard.

2
00:00:06,000 --> 00:00:09,100
Trim the foot with a loop tool.
```

The new time is `old time − split point`: `30:02.400 − 30:00.000 = 00:02.400`. Cues are renumbered from 1. Part 1 keeps cues 1–3 unchanged.

::sample[guide-split-full.srt]

::sample[guide-split-part2.srt]

## Step by step

1. **Find the actual start time of each video part.** Open the full video and note where each part begins, or, more reliably, check each part's duration. Part 2 starts at part 1's duration, part 3 at part 1 + part 2, and so on.
2. Open [Split Subtitles](/split-subtitles/) and load the full subtitle file. It stays in your browser.
3. Choose **by time** and enter the start times of parts 2, 3…
4. Turn on **reset timestamps** so each part begins at zero. Leave it off only when you want the parts to keep their original timing (for example, for translation work that will be merged back).
5. Check the cues listed near each split point (see the next section).
6. Download the parts and test each with its own video clip, especially the first and last few lines.

::tool[split-subtitles]

## Matching the cut points of your video

This is where most splits go wrong. The subtitle split is exact to the millisecond. The video cut may not be.

- **Cutting without re-encoding** ("stream copy", "lossless cut", "fast trim") can only cut at keyframes. The cut may land a second or more away from the time you typed. If you asked for 30:00 and the part 2 video actually starts at 29:58.9, use 29:58.9 as the split point. Otherwise every cue in part 2 will be 1.1 s late.
- **Re-encoding exports** usually cut where you asked, but transitions, fades or an added intro card change the timing of everything after them.
- **Measure, do not assume.** Play the start of part 2 and find its first spoken line. If the subtitle is off by a constant amount, shift that part with [Subtitle Sync](/subtitle-sync/), using `offset = correct time − current time`.

## Cues that cross a cut

Place cuts in silence whenever you can. In the example, 30:00 falls in a 4.6-second gap between cue 3 and cue 4, so nothing is cut in half. If a cue starts before the split point and ends after it, a splitter has to put it somewhere. Check what happened to it:

- If the cue's speech is finished before the cut, keep it in part 1 and trim its end to the split point.
- If the speech actually starts in part 2, move it to part 2 and set its start near zero.
- If one sentence really is cut in half by the video edit, it is often clearer to repeat a shortened version at the start of part 2.

A split point inside a cue usually means the video was cut mid-sentence. That can be worth fixing in the video edit itself.

## Splitting for social clips

For short clips taken from the middle of a long video, a time split with a **start and end** point is what you need: part 2 of a three-way split, with the parts before and after discarded. Then:

1. Reset the timestamps so the clip starts at zero.
2. Check reading speed with the [Quality Checker](/subtitle-quality-checker/). Clips are often watched without sound, so captions carry more weight.
3. Import into your editing app. See [Import subtitles into CapCut](/guides/import-subtitles-into-capcut/) for one example.

## Troubleshooting

- **Part 2 is late by the same amount throughout.** The video cut landed earlier than your split point (often a keyframe effect). Shift part 2 by the difference.
- **Part 2 starts with a negative or zero-length cue.** A cue crossed the split point. Fix its start in the [Subtitle Editor](/subtitle-editor/).
- **The last cue of part 1 hangs over a black screen.** Trim its end to the part's duration.
- **You need the parts as a single file again.** Merge them back sequentially with each part's video duration as the offset. See [Merge subtitle files](/guides/merge-subtitle-files/).

## Limitations

Splitting divides cues. It does not look at the video, so it cannot know where a scene changes or where a keyframe forced the cut. Always verify each part against its own clip before publishing.
