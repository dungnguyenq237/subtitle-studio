---
title: How to Extract a Clean Transcript from Subtitles
description: Turn SRT or WebVTT captions into a readable transcript: strip timing, join cues into paragraphs, remove rolling caption repeats and keep speaker names.
summary: Convert a subtitle file into clean, readable text for show notes, articles or an accessibility transcript, including messy auto-generated captions.
published: 2026-12-22
updated: 2026-12-22
category: conversion
tools: srt-to-txt, vtt-to-txt, remove-timestamps
related: remove-timestamps-from-subtitles, create-accessible-captions, subtitles-for-language-learning
---

A subtitle file already contains a transcript; it is just broken into small timed pieces. To get a clean transcript, remove the numbers and timestamps, join the pieces into sentences and paragraphs, and, for auto-generated captions, remove the repeated lines that rolling captions create. Keep speaker labels if more than one person talks.

## What makes subtitle text hard to read as a transcript

Subtitles are written for the screen, not the page. Every cue is a separate block, sentences are split across cues at arbitrary points, and line breaks sit in the middle of phrases. Pasting an SRT file into a document gives you something like this:

```
1
00:00:01,000 --> 00:00:03,400
LINH: How long have you
been repairing bicycles?

2
00:00:03,600 --> 00:00:06,200
OMAR: About twelve years.
I started with my own.
```

Auto-generated captions are worse. Many platforms export them as rolling captions, where each line appears twice or three times as text scrolls upward, and older exports may include word-level timing tags such as `<00:00:01.520><c>` inside the text. A plain "remove timestamps" pass keeps all the repetition.

## Steps to a clean transcript

1. **Choose the right tool for your file.** Use [SRT to TXT](/srt-to-txt/) for SubRip files and [VTT to TXT](/vtt-to-txt/) for WebVTT, including YouTube and Zoom-style exports. If you only want to strip numbers and timings and keep the existing line layout, [Remove Timestamps](/remove-timestamps/) is the simpler option.
2. **Turn on paragraph merging.** This joins cues into flowing sentences and starts a new paragraph at natural breaks, instead of one cue per line.
3. **Remove rolling duplicates** if the file is auto-generated. This drops lines that exactly repeat the line before them.
4. **Keep speakers** when the file labels them (`NAME:` prefixes, or WebVTT voice tags such as `<v Omar>`). For a single narrator, turn it off.
5. **Strip formatting** so `<i>` tags and styling do not end up in your document.
6. **Copy or download the text**, then do a quick human edit: punctuation, paragraph breaks at topic changes, and any misrecognised words.

::tool[vtt-to-txt]

## Example: a two-person interview

The interview sample has five cues and two speakers.

::sample[guide-transcript-interview.srt]

With paragraph merging and speakers kept, the output reads like a script:

```
LINH: How long have you been repairing bicycles?

OMAR: About twelve years. I started with my own. Most problems are just a loose brake cable.

LINH: So people could fix those at home?

OMAR: With one spanner and five minutes, yes.
```

Cues 2 and 3 have the same speaker, so they merge into one paragraph. The line breaks inside cues are gone.

## Example: rolling auto-captions

This product demo export shows the typical rolling pattern: each phrase appears once on the bottom line, again on the top line, and in a 10 ms "bridge" cue between them.

```
00:00:00.000 --> 00:00:02.000
today we're unboxing the

00:00:02.000 --> 00:00:02.010
today we're unboxing the

00:00:02.010 --> 00:00:04.000
today we're unboxing the
solar lantern kit
```

::sample[guide-transcript-autocaptions.vtt]

With rolling duplicates removed and paragraphs merged, each phrase appears once:

```
today we're unboxing the solar lantern kit first the panel folds out and clips onto the handle it charges in about six hours
```

::sample[guide-transcript-clean.txt]

The words are right, but automatic captions often have no punctuation or capitals, so they merge into one long sentence. Paragraph detection relies on sentence endings, which is why the result is a single block. Add punctuation by hand or in your writing tool: "Today we're unboxing the solar lantern kit. First, the panel folds out and clips onto the handle. It charges in about six hours."

## What to use a transcript for

- **Show notes and video descriptions.** Pull key points and quotes from the transcript instead of rewatching.
- **Blog posts and articles.** A transcript is a first draft. Edit it into written language: spoken repetition, false starts and filler words read badly on the page.
- **Accessibility.** A text transcript next to a video helps people who cannot watch or hear it and those who prefer reading. For audio-only content such as podcasts, a transcript is the main text alternative. If you start from captions, keep the speaker labels and sound descriptions; see [creating accessible captions](/guides/create-accessible-captions/).
- **Translation and study.** Plain text is easier to translate, search and annotate. For language practice, see [subtitles for language learning](/guides/subtitles-for-language-learning/).
- **Search inside your own videos.** A folder of transcripts is searchable with any text search tool.

## Troubleshooting

- **Every line still appears two or three times.** The repeated lines are not exact duplicates, perhaps because of different spacing or partial words. Clean the file with [Subtitle Repair](/subtitle-repair/) first, or remove the extra lines manually; the duplicate filter deliberately only removes exact repeats so it never deletes real speech.
- **Strange tags like `<c>` or `<00:00:05.120>` in the output.** Those are WebVTT inline timing tags. Use VTT to TXT with formatting stripped rather than a plain timestamp remover.
- **Speaker names vanish.** Turn on "keep speakers". If speakers were never labelled in the file, the tool cannot infer them; you need to add them while listening.
- **Garbled accents, for example `Ä‘` instead of `đ`.** The subtitle file has an encoding problem. Fix it with the [Subtitle Encoding Fixer](/subtitle-encoding-fixer/) before extracting text.
- **Paragraphs break in odd places.** Paragraph merging uses punctuation and speaker changes. Files with no punctuation produce one long paragraph; files with a full stop on every cue produce many short ones.

## Limitations

A transcript is only as accurate as the captions it came from. Auto-generated captions misspell names, mishear technical terms and drop words when people talk over each other. Extracting text cannot fix those errors; it only makes them easier to spot. Sound descriptions and on-screen positioning are kept as plain text or dropped, and all timing information is removed. If you need timing later, keep the original subtitle file alongside the transcript. All processing happens in your browser, so private interviews are never uploaded.
