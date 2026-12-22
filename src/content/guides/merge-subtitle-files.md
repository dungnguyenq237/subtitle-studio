---
title: How do I merge two subtitle files into one?
description: Join CD1 and CD2 subtitle parts into one file with the right offset, or combine a dialogue track with signs or SDH on one timeline, and resolve conflicts.
summary: Choose between joining parts one after another (with an offset equal to part 1's video length) and layering two tracks on the same timeline.
published: 2026-12-22
updated: 2026-12-22
category: editing
tools: merge-subtitles, subtitle-sync, bilingual-subtitles
related: split-subtitles-for-video-parts, avoid-overlapping-captions, create-bilingual-subtitles, fix-subtitles-too-early-or-late
---

There are two different kinds of merge, and picking the wrong one is the usual cause of a broken result. **Sequential merge** joins parts that play one after another, such as CD1 and CD2 of a film. Part 2's cues need an offset equal to the **video length of part 1**. **Timeline merge** layers two files that already share the same clock, such as dialogue plus a signs track, and keeps every cue at its original time.

## Which merge do you need?

| Situation | Mode | Offset for file 2 |
|---|---|---|
| Film released as CD1 + CD2, now one video file | Sequential | Duration of the part 1 video |
| Episode recorded in two halves, joined in an editor | Sequential | Duration of the first half as edited |
| Dialogue subtitles + a separate "signs and songs" file | Timeline | None |
| Dialogue + sound descriptions (SDH) made separately | Timeline | None |
| English + Vietnamese, to show both at once | Neither. Use [Bilingual Subtitles](/bilingual-subtitles/) | |

A quick test: open file 2 and look at its first timestamp. If it starts near `00:00:00` but belongs to the second half of the video, it is a **part** and needs a sequential merge. If its times already match moments in the full video, it is a **track** for a timeline merge.

## Sequential merge: the offset is the video length, not the last subtitle

The most common mistake is to use the end time of part 1's last subtitle as the offset. There are usually credits, music or silence after the last line, so the last subtitle ends well before the video does.

### Finding part 1's duration

1. Open the **part 1 video file** in a player and go to the very end, or check its properties. Use the exact length, including milliseconds if your tool shows them.
2. If the parts were joined in a video editor, use the length of the part 1 segment *as it appears in the final edit*. Trimming changes it.
3. If you only have the joined video, find the first line of part 2 in it and calculate `offset = time in joined video − time in part 2 file`.

### Worked example: a two-day travel film

Part 1's video is `00:48:12.360` long (2892.360 seconds). Its last subtitle ends at `00:48:06.400`, six seconds earlier. Part 2 starts at zero:

```srt
1
00:00:01,500 --> 00:00:04,800
Day two starts with fog over the valley.

2
00:00:05,600 --> 00:00:09,000
By nine, the terraces are bright green.
```

Add 2892.360 s to every part 2 cue and append them after part 1, renumbering from 4:

```srt
3
00:48:03,000 --> 00:48:06,400
Tomorrow, the rice terraces.

4
00:48:13,860 --> 00:48:17,160
Day two starts with fog over the valley.

5
00:48:17,960 --> 00:48:21,360
By nine, the terraces are bright green.
```

Had you used the last subtitle's end time (48:06.400) as the offset, every part 2 cue would be almost six seconds early, for the whole second half of the film.

::sample[guide-merge-part1.srt]

::sample[guide-merge-part2.srt]

::sample[guide-merge-merged.srt]

## Merge step by step

1. Open [Merge Subtitles](/merge-subtitles/) and add the files in playing order. Files are processed in your browser.
2. Choose **sequential** or **timeline**.
3. For sequential merges, enter part 1's video duration as the offset for file 2 (and for three parts, the combined duration of parts 1 and 2 for file 3).
4. Review the conflicts list. It shows cues that overlap after merging.
5. Download the merged file, then check the transition: play the joined video from about 30 seconds before the join point and confirm the first lines of part 2.

::tool[merge-subtitles]

If the result is off by a constant amount after the join, your duration was slightly wrong. Shift only the cues after the join with [Subtitle Sync](/subtitle-sync/) or the [Subtitle Editor](/subtitle-editor/). There is no need to redo the merge.

## Timeline merge: adding a signs or SDH track

Some releases keep translated on-screen text (signs, captions on documents, song lyrics) in a separate file from the dialogue. A timeline merge combines them without changing any times:

```srt
1
00:00:00,500 --> 00:00:03,000
[SIGN: Hà Nội 0 km]

2
00:00:02,000 --> 00:00:05,500
Day one: we leave Hanoi before sunrise.
```

Cues are sorted by start time and renumbered. In this example the sign and the dialogue are both on screen between 2.0 and 3.0 seconds, which is a **conflict**.

::sample[guide-merge-signs.srt]

## Dealing with conflicts

Overlaps are expected in a timeline merge, because a sign and a line of dialogue really can appear at the same time. What matters is how the destination player handles them:

- **SRT players differ.** Some stack overlapping cues, others show only one or flicker between them. Test in your target player.
- **WebVTT and ASS** handle simultaneous cues better because each cue can have its own position. You can put signs at the top and dialogue at the bottom. If overlaps are frequent, merge into ASS or WebVTT and position the signs track, or convert the merged result with [SRT to ASS](/srt-to-ass/).
- **Short overlaps from rounding** (a few dozen milliseconds) in a sequential merge are usually accidental. Trim the earlier cue's end.

Options for each conflict:

1. Keep both and position them apart (ASS/WebVTT).
2. Combine them into one cue: `[SIGN: Hà Nội 0 km]` on the top line, dialogue below.
3. Shorten one so they no longer overlap, if the sign does not need to stay up the whole time.

See [Avoid overlapping captions](/guides/avoid-overlapping-captions/) for the general rules.

## Troubleshooting

- **Part 2 is in a different format** (VTT and SRT). That is fine: both are parsed and the output uses the format you choose.
- **Part 2 has a different encoding**, so its accents are garbled and part 1's are not. Fix it first with the [Encoding Fixer](/subtitle-encoding-fixer/). Merging does not repair encoding.
- **Part 2 drifts even though the join is right.** The two parts may come from releases with different frame rates. Fix part 2 with the [Drift Fixer](/subtitle-drift-fixer/) before merging.
- **Styles disappeared.** Merging two ASS files with different style sets can lose styles that only exist in the second file, depending on the output format. Check the style list before publishing.

## Limitations

A merge combines cues. It does not know what the video looks like. It cannot detect that part 2 was trimmed differently, or that a recap was removed between parts. Always play across the join point before you publish. If you need to go the other way and cut one file into pieces, see [Split subtitles for video parts](/guides/split-subtitles-for-video-parts/).
