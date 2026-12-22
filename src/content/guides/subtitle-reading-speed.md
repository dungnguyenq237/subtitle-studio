---
title: What is subtitle reading speed (CPS) and how do I fix it?
description: Learn how characters per second is calculated, what guideline ranges mean, how CJK text differs, and three ways to fix cues that are too fast to read.
summary: Calculate characters per second for a cue, understand why limits vary, and fix fast cues by condensing, merging or extending into gaps.
published: 2026-12-22
updated: 2026-12-22
category: accessibility
tools: subtitle-quality-checker, subtitle-editor
related: create-accessible-captions, avoid-overlapping-captions, edit-srt-files-online, subtitles-for-language-learning
---

Subtitle reading speed is usually measured in **characters per second (CPS)**: the number of characters in a cue divided by how long it stays on screen. A two-second cue with 42 characters runs at 21 CPS. Many subtitle style guides for adult audiences set limits somewhere in the mid-to-high teens. The right number depends on the audience, the platform and the language. When a cue is too fast, condense the text, merge it with a neighbour or extend it into an empty gap.

## How CPS is calculated

```text
CPS = characters in the cue ÷ duration in seconds
```

- **Count** letters, digits, spaces and punctuation.
- **Do not count** the line break between two lines.
- **Do not count** formatting tags such as `<i>` or `{\an8}`. Viewers do not read them.
- **Duration** = end time − start time, in seconds.

Conventions differ in the details. Some tools leave out spaces, and some count a line break as one character. Numbers from different tools are therefore not always directly comparable. Check which convention a style guide uses before comparing.

### Worked example

```srt
1
00:00:01,000 --> 00:00:03,000
Fold the dough in half,
then press it flat.
```

- Line 1: `Fold the dough in half,` = 23 characters
- Line 2: `then press it flat.` = 19 characters
- Total: 42 characters (the line break is not counted)
- Duration: 3.000 − 1.000 = 2.0 seconds
- **CPS = 42 ÷ 2.0 = 21.0**

Leaving out spaces, the same cue has 35 characters, which gives 17.5 CPS. That shows why the counting convention matters.

### Words per minute (WPM)

WPM is the older measure, still used in some caption guidelines:

```text
WPM = words ÷ duration in seconds × 60
```

The example has 9 words in 2 seconds: `9 ÷ 2 × 60 = 270 WPM`. WPM is easy to understand but ignores word length, so "I see it" and "Unconstitutional proceedings" count about the same. That is why CPS is more common in subtitle tools.

## What limits are typical?

There is no single correct number. Common practice and published style guides suggest:

- **General adult audiences:** limits in roughly the mid-to-high teens of CPS are common, and some allow around 20 for fast-paced content.
- **Children's programming and beginner learners:** noticeably lower, because younger and less practised readers need more time.
- **Verbatim captions for deaf and hard-of-hearing viewers:** there is a tension between faithful wording and comfortable reading speed, and practices differ.

Broadcasters and streaming platforms publish their own subtitle style guides with specific CPS, line-length and duration limits. If you deliver to one, use its numbers. Accessibility standards such as WCAG require [captions for prerecorded media](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) but do not set a reading-speed figure.

The [Quality Checker](/subtitle-quality-checker/) uses adjustable defaults: **17 CPS**, 42 characters per line, two lines, a minimum duration of about 0.83 s and a maximum of 7 s. These are a starting point, not a standard. Change them to match your target.

## CJK and other scripts count differently

- **Chinese, Japanese and Korean:** each character carries more information than a Latin letter, so a limit like 17 CPS would allow far too much text. Style guides for these languages use substantially lower numbers and often count full-width characters and punctuation in their own way.
- **Languages without spaces between words** (Chinese, Japanese, Thai) make WPM hard to apply. Use CPS with a language-appropriate limit.
- **Vietnamese:** tone marks do not add characters. `nước` is four characters, whether stored precomposed or not, as long as your tool counts visible characters.
- **German, Finnish and other languages with long words** often need condensing more than English does at the same CPS.

If you subtitle in several languages, set a separate limit for each instead of one limit for all.

## Example: fixing a fast sequence

A baking video with four cues:

```srt
1
00:00:01,000 --> 00:00:03,000
Fold the dough in half,
then press it flat.

2
00:00:04,000 --> 00:00:05,200
Turn it a quarter turn
and fold it again.

3
00:00:05,300 --> 00:00:06,500
Repeat that about eight times.

4
00:00:08,000 --> 00:00:10,500
Cover the bowl and let it rest
for about an hour.
```

| Cue | Characters | Duration | CPS |
|---|---|---|---|
| 1 | 42 | 2.0 s | 21.0 |
| 2 | 40 | 1.2 s | 33.3 |
| 3 | 30 | 1.2 s | 25.0 |
| 4 | 48 | 2.5 s | 19.2 |

Each cue gets a different fix:

- **Cue 1: extend into the gap.** Nothing is on screen between 3.0 and 4.0 s, so end the cue at 3.5 s. 42 ÷ 2.5 = **16.8 CPS**, with no change to the text.
- **Cues 2 and 3: merge and condense.** Two short, rushed cues become one: "Turn, fold, repeat / about eight times." 36 characters over 4.0–6.5 s = **14.4 CPS**.
- **Cue 4: condense.** "about an hour" becomes "an hour" without changing the meaning: 42 ÷ 2.5 = **16.8 CPS**.

```srt
1
00:00:01,000 --> 00:00:03,500
Fold the dough in half,
then press it flat.

2
00:00:04,000 --> 00:00:06,500
Turn, fold, repeat
about eight times.

3
00:00:08,000 --> 00:00:10,500
Cover the bowl and let it rest
for an hour.
```

::sample[guide-reading-speed-fast.srt]

::sample[guide-reading-speed-fixed.srt]

## Find and fix fast cues step by step

1. Load the file into the [Quality Checker](/subtitle-quality-checker/). It runs in your browser.
2. Set the CPS limit and other thresholds for your audience or delivery spec.
3. Sort or filter the report by CPS to see the worst cues first.
4. Open the file in the [Subtitle Editor](/subtitle-editor/) and fix each cue. In order of preference:
   - **Extend into a gap** if there is silence after the cue. Keep a small gap (a couple of frames) before the next cue, and do not run far past the end of the speech.
   - **Start slightly earlier** if the speech starts before the cue does.
   - **Merge** two very short consecutive cues from the same speaker.
   - **Condense**: remove filler ("you know", "well"), repetition and words the picture already shows.
5. Run the checker again. Fixing one cue can create a new problem, such as an overlap or a very long line.

::tool[subtitle-quality-checker]

## Mistakes to avoid

- **Extending into the next cue.** This creates overlaps. See [Avoid overlapping captions](/guides/avoid-overlapping-captions/).
- **Holding text long after the speech ends.** Viewers notice when a subtitle stays up into a different shot or speaker.
- **Condensing away meaning.** In captions for deaf and hard-of-hearing viewers, names, numbers, warnings and jokes should survive. Condense filler, not facts. See [Create accessible captions](/guides/create-accessible-captions/).
- **Chasing a number.** A cue at 18 CPS during a calm scene may read fine. A cue at 15 CPS with a dense technical term may not. The checker shows where to look, and your judgment decides.

## Limitations

CPS measures length against time. It does not measure how hard the words are, how busy the picture is or how familiar the audience is with the topic. Use it to find problem cues, then read them in context with the video.
