---
title: How do I repair a broken or corrupted subtitle file?
description: Find out why a subtitle file will not load or skips lines, which damage is safe to auto-fix, and which problems need a human decision before you fix them.
summary: Diagnose the common ways SRT and VTT files break, let the safe fixes run automatically and review overlaps, bad durations and encoding by hand.
published: 2026-12-22
updated: 2026-12-22
category: repair
tools: subtitle-repair, subtitle-quality-checker, subtitle-encoding-fixer
related: troubleshoot-unsupported-subtitle-formats, avoid-overlapping-captions, fix-vietnamese-subtitle-encoding, edit-srt-files-online
---

Most "corrupted" subtitle files are not really corrupted. They have small structural errors: a missing blank line, a dot where a comma belongs, a broken arrow, duplicated numbers. Players react by skipping cues or refusing the file. Fix the structural problems automatically. Then review the problems that involve judgment, such as overlaps, cues that end before they start, and garbled characters, against the video, before you accept any change. Always work on a copy.

## Symptoms and what usually causes them

| What you see | Likely cause |
|---|---|
| Player shows no subtitles at all | Wrong format, missing `WEBVTT` header, encoding the player cannot read, or a damaged first cue |
| Subtitles stop partway through | A malformed block that the player cannot get past |
| A cue shows its number and timing as text | The blank line before it is missing |
| One cue is skipped | Bad timestamp in that cue (`0:00:07`, a dot instead of a comma, or `->`) |
| Letters like `Ã©`, `á»‡` or `�` | Encoding mismatch (see [Fix Vietnamese subtitle encoding](/guides/fix-vietnamese-subtitle-encoding/)) |
| Two subtitles flicker or stack | Overlapping cues |
| A subtitle flashes for an instant | Zero or near-zero duration |

## Example: one file, seven problems

This cooking-video SRT has the most common types of damage in one place:

```srt
1
00:00:01,000 --> 00:00:03,500
Preheat the oven to 200 degrees.
2
00:00:04.000 --> 00:00:06,200
Line the tray with baking paper.

2
0:00:07,000 -> 00:00:09,000
Cut the squash into wedges.

4
00:00:09,500 --> 00:00:09,500


5
00:00:10,000 --> 00:00:13,000
Toss them with oil and salt.

6
00:00:12,400 --> 00:00:15,800
Roast for about 35 minutes.

7
00:00:18,000 --> 00:00:16,000
Turn them once halfway through.
```

1. **Missing blank line** after cue 1. A strict parser reads `2` and the timing line as more caption text.
2. **Dot instead of comma** in `00:00:04.000`. That is WebVTT style, and some SRT players reject it.
3. **Duplicate number**: two cues are numbered 2.
4. **Malformed timestamp and arrow**: `0:00:07,000` has a one-digit hour, and `->` is not `-->`.
5. **Empty cue** 4: no text and zero duration.
6. **Overlap**: cue 5 ends at 13.0 s, but cue 6 starts at 12.4 s.
7. **Negative duration**: cue 7 ends before it starts.

::sample[guide-repair-broken.srt]

## Safe fixes versus judgment calls

The guiding question is: *could the fix change what the viewer sees in a way the author did not intend?* If not, it is safe to automate.

| Problem | Safe to auto-fix? | Why |
|---|---|---|
| Missing or duplicate cue numbers | Yes | Players ignore the value. Renumbering 1…n changes nothing visible |
| Comma/dot in timestamps, `->` arrows, one-digit hours | Yes | The intended time is unambiguous |
| Missing blank lines between cues | Yes, usually | A timing line clearly starts a new cue |
| Extra spaces, trailing whitespace, stray blank lines inside text | Yes | No visible change |
| Empty cues | Yes | Nothing to show |
| Exact duplicate cues (same time, same text) | Yes | Shown twice on top of each other |
| Cues out of order | Usually | Sorting by start time is what players expect, but check that it was not a deliberate trick |
| **Overlaps** | **No** | May be two people speaking at once, or a sign plus dialogue |
| **End before start** | **No** | Swapping is a guess. The real error may be in either timestamp |
| **Very short or very long cues** | **No** | Extending a cue may cause an overlap. Shortening may cut text |
| **Garbled characters (mojibake)** | **Review** | Recoverable if the original bytes are intact, but the right encoding must be confirmed |

[Subtitle Repair](/subtitle-repair/) follows this split. It lists each issue, marks which ones are safe, applies the safe ones when you ask, and leaves the others for you to confirm one at a time.

## Repair step by step

1. Keep the original. Load a copy into [Subtitle Repair](/subtitle-repair/). Processing happens locally in your browser.
2. Read the issue list. The count of each kind tells you a lot: dozens of comma/dot issues mean the file was saved by a VTT-oriented tool, while one malformed block usually means a manual edit went wrong.
3. Apply the safe fixes.
4. For each remaining issue, open the video at that cue and decide (see below).
5. Download, then run the result through the [Quality Checker](/subtitle-quality-checker/) for reading speed, line length and gaps.
6. Compare the cue count, the first and last timestamps, and a few random cues with the original. The text should be identical apart from what you deliberately changed.

::tool[subtitle-repair]

## Deciding the judgment calls in the example

- **Overlap (cues 5 and 6).** In the video, "Toss them with oil and salt" finishes before "Roast for about 35 minutes" begins, so this is a timing slip, not simultaneous speech. Trim cue 5 to end slightly before cue 6 starts (12.32 s leaves a gap of about two frames).
- **Negative duration (cue 7).** Checking the video shows the line is spoken from 16.0 to 18.0 s, so swapping the two times is right in this case. In another file, the start could be correct and the end could be a typo for `00:00:19,000`. Only the video can tell you which.
- **Empty cue 4.** Delete it. If you suspect text was lost, compare with another copy of the file.

The result:

```srt
3
00:00:07,000 --> 00:00:09,000
Cut the squash into wedges.

4
00:00:10,000 --> 00:00:12,320
Toss them with oil and salt.

5
00:00:12,400 --> 00:00:15,800
Roast for about 35 minutes.

6
00:00:16,000 --> 00:00:18,000
Turn them once halfway through.
```

::sample[guide-repair-fixed.srt]

## Encoding damage

Encoding problems look like corruption but are a separate issue. Text that reads `Thá»‹t bÃ²` instead of `Thịt bò` was saved as UTF-8 and opened as Windows-1252, or converted twice. The original letters can usually be recovered with the [Encoding Fixer](/subtitle-encoding-fixer/).

Question marks in place of letters (`Th?t b?`) are different. They usually mean the file was saved in an encoding that could not hold those characters, and the letters were replaced at that moment. No tool can bring them back from that file. You need an earlier copy.

## Valid timestamp rules, for manual fixes

- SRT: `hh:mm:ss,mmm`, with two digits for hours, minutes and seconds and three for milliseconds. Minutes and seconds run from 00 to 59.
- WebVTT: the same with a dot, and the hours part is optional (`01:05.250`).
- `00:01:65,250` is invalid (65 seconds). It most likely means `00:02:05,250`.
- Each cue needs a positive duration: end strictly after start.

## When repair is not enough

- The file is actually another format with an `.srt` name, such as ASS or a frame-based MicroDVD `.sub`. See [Troubleshoot unsupported subtitle formats](/guides/troubleshoot-unsupported-subtitle-formats/).
- Large parts of the text are missing or replaced with binary data. That is real corruption, and you need another copy.
- Timing is consistently wrong rather than malformed. That is a sync problem. See [Fix subtitles that are too early or late](/guides/fix-subtitles-too-early-or-late/).
