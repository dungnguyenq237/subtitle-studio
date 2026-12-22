---
title: How to Create Accessible Captions (SDH and WCAG)
description: Write captions deaf and hard-of-hearing viewers can rely on: speaker labels, sound and music cues, readable timing, placement, and the WCAG 2.2 criteria.
summary: Turn a plain dialogue subtitle file into accessible captions with speaker labels, sound descriptions, readable timing and sensible placement.
published: 2026-12-22
updated: 2026-12-22
category: accessibility
tools: subtitle-quality-checker, subtitle-editor
related: subtitle-reading-speed, avoid-overlapping-captions, srt-vs-webvtt-vs-ass
---

Accessible captions give viewers who cannot hear the audio everything the audio carries: the dialogue, who is speaking, and the sounds and music that matter to the story. In practice that means adding speaker identification and bracketed sound descriptions to your subtitles, keeping each cue on screen long enough to read, and placing text so it never hides important visuals.

## Captions, subtitles and SDH

The words are used loosely, but the distinction is useful:

- **Subtitles** usually assume the viewer can hear and only need the spoken words, often translated into another language.
- **Captions** assume the viewer may not hear the audio. They include speech plus meaningful non-speech information such as `[door slams]` or `[phone buzzing]`.
- **SDH** (subtitles for the deaf and hard of hearing) is the common name for caption-style text delivered in a subtitle track, often in the same language as the audio.

A caption file is technically the same file type as a subtitle file. SRT, WebVTT, ASS and TTML can all carry captions; the difference is in what you write. See the [glossary](/glossary/) for related terms.

## What WCAG 2.2 requires

The W3C's Web Content Accessibility Guidelines include two success criteria about captions:

- **1.2.2 Captions (Prerecorded), Level A:** captions are provided for all prerecorded audio content in synchronized media, except when the media is itself a clearly labelled alternative for text.
- **1.2.4 Captions (Live), Level AA:** captions are provided for all live audio content in synchronized media.

The W3C's explanation of [Understanding SC 1.2.2 Captions (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) states that captions should convey not only dialogue but also who is speaking and notable sound effects. A file that only transcribes the words may not meet that intent. Conformance is about the whole page and player, not just the file, so treat the checklist below as a practical aid rather than a legal assessment.

## Build accessible captions step by step

1. **Start from an accurate transcript.** Fix misheard words, names and numbers first. Automatic captions are a draft, not a finished caption file.
2. **Identify speakers when it is not obvious.** Use a name label when the speaker is off-screen, when several people are in frame, or when the speaker changes mid-scene: `MAI:` or `[Mai]`. Pick one style and use it throughout. `(off-screen)` or `(on phone)` can be added when it helps.
3. **Describe meaningful sounds in square brackets.** Describe the sound, not your interpretation: `[glass shatters]`, `[dog barking in distance]`, `[laughter]`. Only include sounds that matter to understanding or mood; constant background noise does not need a caption every few seconds.
4. **Mark music.** Use a music note around lyrics, `♪ seeds in the ground ♪`, and a bracketed description for instrumental music that sets a mood: `[gentle acoustic music]`. If the song title matters, name it.
5. **Keep reading speed comfortable.** Long cues on screen for one second are not accessible, however accurate. Subtitle Studio's quality checker flags cues above 17 characters per second by default; the [reading speed guide](/guides/subtitle-reading-speed/) explains how to shorten or re-time them.
6. **Break lines at natural phrases.** Keep a maximum of two lines and break between clauses, not in the middle of a name or after an article: `Mai, the tap` / `is leaking again!` reads worse than `Mai,` / `the tap is leaking again!`. Aim for roughly 42 characters per line or fewer.
7. **Move captions away from on-screen text.** If a lower-third title, sign or chart sits at the bottom, raise the caption. In WebVTT, add a cue setting such as `line:10%` to place a cue near the top. ASS uses alignment and positioning; SRT has no standard positioning, so choose WebVTT, ASS or TTML when placement matters.
8. **Check timing against the audio.** Captions should start with the speech and not linger long after the scene changes. Fix overlaps as described in [avoiding overlapping captions](/guides/avoid-overlapping-captions/).
9. **Run the quality checker, then watch it.** The [Subtitle Quality Checker](/subtitle-quality-checker/) reports reading speed, line length, line count, short and long cues, overlaps and gaps. Then watch the video with captions on and the sound off: that is what your audience experiences.

::tool[subtitle-quality-checker]

## Worked example

Here is a plain subtitle version of a short community garden clip. It contains only the words:

```
WEBVTT

00:00:02.800 --> 00:00:05.600
Welcome back to the community garden.

00:00:08.400 --> 00:00:11.400
Mai, the tap is leaking again!

00:00:11.600 --> 00:00:14.000
Coming! Ignore the sign behind me, it's out of date.
```

A viewer without sound does not know there is music, that a wheelbarrow squeaks, that the second line is shouted by someone off-screen, or that a sign is at the bottom of the frame. The accessible version adds all of that:

```
WEBVTT

1
00:00:00.500 --> 00:00:02.500
[gentle acoustic music]

2
00:00:02.800 --> 00:00:05.600
MAI: Welcome back to
the community garden.

3
00:00:05.900 --> 00:00:08.200
[wheelbarrow squeaking]

4
00:00:08.400 --> 00:00:11.400
TOM (off-screen):
Mai, the tap is leaking again!

5
00:00:11.600 --> 00:00:14.000 line:10%
MAI: Coming! Ignore the sign
behind me, it's out of date.

6
00:00:14.400 --> 00:00:17.400
♪ Rain on the roof,
seeds in the ground ♪

7
00:00:17.600 --> 00:00:19.600
[water stops dripping]
```

Cue 5 uses `line:10%` so it appears near the top while the sign is visible at the bottom. Cue 7 captions a sound whose absence matters: the leak has been fixed.

::sample[guide-accessible-captions.vtt]

## Accessibility checklist

- Every spoken word that matters is captioned, with correct spelling of names.
- Speakers are identified whenever the speaker is not obvious from the picture.
- Meaningful sounds are described in brackets; music is marked with ♪ or described.
- No cue exceeds two lines; lines break at natural phrase boundaries.
- Reading speed is within your target (17 characters per second is a common default).
- Cues start with the speech and do not overlap unintentionally.
- Captions never cover on-screen text, faces' mouths in close-ups, or key visuals.
- The file is saved as UTF-8 so accents and symbols such as ♪ display correctly.
- The player lets viewers turn captions on and, ideally, adjust their size and colour.

## Common problems

- **Music notes show as boxes or question marks.** The file is not UTF-8, or the player's font lacks the symbol. Save as UTF-8; if the target player still fails, use `[music]` instead.
- **Positioning ignored.** `line:` settings only work in WebVTT-aware players. Converting to SRT discards them; check the converter's loss report before you deliver.
- **Brackets disappear on a platform.** Some platforms process caption text; review the published result with sound off.
- **Too much description.** Captioning every rustle buries the dialogue. Keep sounds that a hearing viewer would notice and that affect meaning.

## Limitations

Tools can measure reading speed, line length and timing, but they cannot judge whether a sound description is accurate or whether a speaker label is needed. Those decisions need a person who has watched the video. Different broadcasters and platforms publish their own caption style guides with stricter or different rules; follow those when you deliver to them. Captions also do not replace audio description for blind viewers, which WCAG addresses in separate success criteria.
