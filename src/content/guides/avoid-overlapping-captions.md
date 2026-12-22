---
title: How to Find and Fix Overlapping Subtitles
description: Learn why subtitle cues overlap after merges, shifts and auto-captioning, how players stack them, and how to trim, merge or keep them on purpose.
summary: Find cues that overlap or touch, then trim, merge or deliberately keep them so captions never pile up on screen.
published: 2026-12-22
updated: 2026-12-22
category: editing
tools: subtitle-quality-checker, subtitle-repair, subtitle-editor
related: subtitle-reading-speed, merge-subtitle-files, repair-corrupted-subtitle-files, create-accessible-captions
---

Two subtitle cues overlap when the second one starts before the first one ends. Most players then show both at once, stacked on top of each other, which looks like a glitch and makes both lines harder to read. Fix it by trimming the earlier cue so it ends a couple of frames before the next one starts, by merging the two cues, or by keeping the overlap only when two people really speak at the same time.

## What an overlap looks like

In an SRT file, an overlap is visible in the timing lines. Cue 1 below ends at 3.6 seconds, but cue 2 starts at 3.2 seconds, so for 400 ms both are on screen:

```
1
00:00:01,000 --> 00:00:03,600
Start by loosening the soil
around the seedling.

2
00:00:03,200 --> 00:00:05,800
Hold it by the leaves,
never by the stem.
```

A related, milder problem is cues that touch: one ends at exactly the moment the next starts. That is valid, but with no gap at all the change from one cue to the next can be hard to notice, especially when the two cues have the same number of lines and the text looks similar.

## Why overlaps happen

- **Merging files.** Joining two subtitle files on one timeline (for example a dialogue track and a signs track, or two halves of a video) puts cues from both sources next to each other. Nothing checks whether they collide. See [merging subtitle files](/guides/merge-subtitle-files/).
- **Partial shifts.** If you move only a range of cues later or earlier, the first or last shifted cue can slide into its neighbour.
- **Stretching for reading speed.** Extending a cue's end time to give viewers more reading time is a common fix for fast subtitles, and it often pushes the end past the next start.
- **Auto-generated captions.** Speech recognition systems often emit cues whose end time is the start of the next phrase, or a few milliseconds after it. Rolling captions are built from overlapping or zero-gap fragments on purpose.
- **Rounding.** Converting between formats with different precision (milliseconds in SRT, centiseconds in ASS, frames in editing software) can turn a 10 ms gap into a 0 ms gap or a tiny overlap.

## How players display overlapping cues

There is no single behaviour. Browsers rendering WebVTT generally show every active cue and move one of them so they do not cover each other, which is what you see as stacking: four lines on screen instead of two, often jumping up and down as cues appear and disappear. Many desktop players do something similar for SRT. Some players, TVs and older devices show only one of the active cues, so the other is effectively hidden for part of its duration. Video editors that import captions may refuse overlapping cues, put them on separate tracks, or trim them silently.

Because you cannot control which behaviour your viewers get, the safe rule is: no unintended overlaps.

## How big should the gap be?

A common convention in professional subtitling is a minimum gap of about two frames between consecutive cues, so the eye registers that the text has changed. At 24 or 25 fps two frames is roughly 80 ms; at 30 fps it is about 67 ms. Subtitle Studio's quality checker uses 83 ms (two frames at 24 fps) as its default minimum gap, and you can change it. Some style guides ask for more, and broadcasters or streaming platforms may publish their own figures; when you deliver to a specific client, their specification wins over any general rule.

## Fix overlaps step by step

1. **Find them.** Open your file in the [Subtitle Quality Checker](/subtitle-quality-checker/). It lists every overlap with the cue numbers and the overlap length, plus cues whose gap is below your minimum.
2. **Decide per case.** For each pair, ask whether the overlap is an accident or two simultaneous voices. Accidents are the vast majority.
3. **Trim the earlier cue** when the next cue's start is correctly synced to speech. Set the earlier cue's end to the next start minus your gap. This keeps every cue starting on time, which matters more to viewers than when a cue disappears.
4. **Delay the later cue** only when its start was too early anyway. Moving a start time away from the moment someone speaks makes the subtitle feel late.
5. **Merge the cues** when both are short and belong together. Two one-line cues that overlap can often become one two-line cue covering both time ranges.
6. **Run the repair tool for bulk cases.** The [Subtitle Repair](/subtitle-repair/) tool reports overlaps as an issue that needs your judgment; when you choose to fix them, it trims the earlier cue. Review the result, because trimming can make a cue too short to read.
7. **Check again.** Re-run the quality checker. Watch for new "too short" or reading-speed warnings created by trimming, and fix those in the [Subtitle Editor](/subtitle-editor/) against your video.

::tool[subtitle-quality-checker]

## Worked example

The sample below is a four-cue gardening tutorial with two overlaps (cues 1–2 and 3–4) and one pair of cues that touch with no gap (cues 2–3).

::sample[guide-overlap-before.srt]

Trimming each earlier cue to end 83 ms before the next start gives:

```
1
00:00:01,000 --> 00:00:03,117
Start by loosening the soil
around the seedling.

2
00:00:03,200 --> 00:00:05,717
Hold it by the leaves,
never by the stem.

3
00:00:05,800 --> 00:00:07,417
Lower it into the new pot.

4
00:00:07,500 --> 00:00:09,500
Fill in with compost
and press gently.
```

::sample[guide-overlap-after.srt]

Every start time is unchanged, so the subtitles still begin with the speech. Cue 3 is now 1.6 seconds long for 26 characters, which is still comfortable to read. If a trimmed cue ends up much shorter than about one second, merging or rewording is usually the better choice.

## When overlaps are intentional

Two people talking over each other is the main legitimate reason for simultaneous text. You have two options:

- **One cue, two speakers.** The most widely supported approach is a single cue with one line per speaker, each starting with a hyphen or dash. Every player shows it correctly because it is just one cue.

```
- Is the soil too wet?
- Not yet, it's fine.
```

- **Two cues with positioning.** In WebVTT you can give one cue a `line:` setting (for example `line:10%` to put it near the top) so the two never collide. ASS can place each line anywhere with styles or `\pos`. SRT has no standard positioning, so in SRT stick with the single-cue approach.

Signs and on-screen text translations are another case: a sign translation at the top and dialogue at the bottom can be on screen together. Use a format that supports positioning, or keep the sign text short and in its own cue, and accept that some players will stack it.

## Troubleshooting

- **Hundreds of tiny overlaps after converting auto-captions.** The file is probably a rolling caption track. Converting it as-is will keep the stacking. Consider rebuilding it: extract the text with the [transcript guide](/guides/extract-transcript-from-subtitles/) approach or resegment it in the editor.
- **Overlaps return after syncing.** You probably shifted only part of the file. Shift the whole file, or fix the boundary cue by hand.
- **The editor or platform rejects the file.** Some import tools refuse overlapping cues outright. Fix them first, then import.
- **Cues are in the wrong order.** If a later-numbered cue starts before an earlier one, the quality checker reports the file as unordered. Sort by start time first; overlaps are easier to judge once the order is right.

## Limitations

Automatic trimming only changes numbers; it cannot tell whether a cue was mistimed or whether two voices really overlap. It can also shorten a cue below a comfortable reading time. The two-frame gap is a convention, not a law, and the right value depends on your frame rate and your client's style guide. Always watch the result against the video before publishing. For more on display time per cue, read [subtitle reading speed](/guides/subtitle-reading-speed/).
