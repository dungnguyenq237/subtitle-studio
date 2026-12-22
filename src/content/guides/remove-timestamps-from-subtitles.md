---
title: How do I remove timestamps from subtitles or a transcript?
description: Strip cue numbers, timing lines and [00:01:02] stamps from SRT, VTT or transcript text while keeping speaker names and the numbers people actually say.
summary: Turn a subtitle file or a time-stamped transcript into clean, readable text without losing speakers, times of day or quantities in the dialogue.
published: 2026-12-22
updated: 2026-12-22
category: editing
tools: remove-timestamps, srt-to-txt, vtt-to-txt
related: extract-transcript-from-subtitles, subtitles-for-language-learning, convert-webvtt-to-srt
---

To remove timestamps, delete three kinds of lines or prefixes: cue numbers (`1`, `2`, `3`), timing lines (`00:00:03,000 --> 00:00:08,400`) and inline stamps at the start of transcript lines (`[00:00:03]`). Keep everything else. The hard part is doing this without also deleting numbers that belong to the dialogue, like "3 projects" or "closes at 10:30". The [Remove Timestamps](/remove-timestamps/) tool only strips timing that sits in a timing position, never numbers inside a sentence.

## Two different starting points

People usually arrive here with one of two files.

**A subtitle file** (SRT, VTT, SBV). The timing is structural: every cue has a number and a timing line. Removing them leaves the caption text, one cue per block.

**A time-stamped transcript** (`.txt` or a document export from a recording or meeting app). Each line starts with a stamp like `[00:01:02]`, `00:01:02`, `(01:02)` or `00:01 Speaker:`. Removing the stamp leaves the line.

The tool handles both. For subtitle files you also get a choice of layout. If you want to go straight to a single plain-text document with paragraphs, the [SRT to TXT](/srt-to-txt/) and [VTT to TXT](/vtt-to-txt/) converters offer the same cleanup plus paragraph merging.

## Example 1: a transcript with bracketed stamps

Input:

```text
[00:00:03] Linh: Good morning, and welcome back to the workshop.
[00:00:09] Linh: Today we have 3 projects and about 45 minutes.
[00:00:16] Sam: The hardware shop closes at 10:30, so let's be quick.
[00:00:24] Linh: Grab the 12 mm drill bit from shelf B.
```

Output:

```text
Linh: Good morning, and welcome back to the workshop.
Linh: Today we have 3 projects and about 45 minutes.
Sam: The hardware shop closes at 10:30, so let's be quick.
Linh: Grab the 12 mm drill bit from shelf B.
```

The bracketed stamps are gone. "3 projects", "45 minutes", "10:30" and "12 mm" stay, because they are inside the sentence, not at the start of the line in a timing pattern. Speaker labels stay too.

::sample[guide-timestamps-transcript.txt]

::sample[guide-timestamps-transcript-clean.txt]

## Example 2: an SRT file with speaker labels

Input:

```srt
3
00:00:16,000 --> 00:00:23,500
SAM: The hardware shop closes at 10:30,
so let's be quick.

4
00:00:24,000 --> 00:00:30,000
LINH: Grab the <i>12 mm</i> drill bit
from shelf B.
```

Output with formatting stripped and a blank line between cues:

```text
SAM: The hardware shop closes at 10:30,
so let's be quick.

LINH: Grab the 12 mm drill bit
from shelf B.
```

The cue numbers `3` and `4` disappear. So does each timing line, and the `<i>` tag if you choose to strip formatting. Line breaks inside a cue are kept by default. Join them if you want flowing sentences.

::sample[guide-timestamps-workshop.srt]

## Step by step

1. Open [Remove Timestamps](/remove-timestamps/) and paste text or drop a file. Everything runs in your browser.
2. Choose whether to keep blank lines between cues. Keep them for a script-like layout, and remove them for continuous text.
3. Choose whether to strip formatting tags such as `<i>` and `<b>`.
4. Read the result, paying attention to lines that started with a number in the original (see the limitations below).
5. Copy the text or download it as `.txt`.

::tool[remove-timestamps]

## Keeping speakers, or removing them

Speaker information shows up in several ways, and each behaves differently:

| In the source | After removing timestamps |
|---|---|
| `LINH: Good morning` (text prefix) | Kept. It is part of the text |
| `[00:00:03] Linh: Good morning` | Stamp removed, `Linh:` kept |
| `- Ready?` / `- Almost.` (dialogue dashes) | Kept |
| `<v Linh>Good morning` (WebVTT voice) | Depends on settings: dropped, or turned into `Linh:` |

If you want *no* speaker names, for example to paste the dialogue into a translation tool, use find-and-replace afterwards, or use the speaker option in [SRT to TXT](/srt-to-txt/). Removing names automatically is risky because "Note:" or "Step 2:" at the start of a line looks like a speaker label too.

## Rolling captions from auto-generated subtitles

Automatic captions on video platforms are often "rolling": each cue repeats the previous line and adds a new one. Removing timestamps from such a file gives you every phrase twice. That is a separate cleanup step (removing consecutive duplicates), covered in [Extract a transcript from subtitles](/guides/extract-transcript-from-subtitles/). If your output looks like this, you need that guide:

```text
so today we're going to
so today we're going to
plant tomato seedlings
plant tomato seedlings
```

## What is safe to remove, and what is ambiguous

Safe to remove automatically:

- SRT and WebVTT timing lines, including any WebVTT cue settings after them.
- Cue numbers on their own line directly above a timing line.
- The `WEBVTT` header, `NOTE` blocks and `STYLE` blocks.
- Stamps in brackets or parentheses at the very start of a line: `[00:01:02]`, `[01:02]`, `(00:01:02.500)`.

Needs a human check:

- **A line that starts with a bare time.** `10:30 works for me` could be a stamp followed by "works for me", or a person saying "Ten thirty works for me." Many transcript tools write stamps without brackets, so look at the surrounding lines. If every line starts with a time, it is a stamp. If only one does, it is probably speech.
- **A line that is only a number.** In a subtitle file, a lone `42` above a timing line is a cue number. A lone `42` in a transcript may be an answer someone gave.
- **Stamps in the middle of a line**, such as `…and then [00:02:10] we started`. Some editors insert these at paragraph breaks. Remove them by hand or with find-and-replace once you have confirmed the pattern.

## Troubleshooting

- **Nothing was removed.** The stamps may use a format the tool does not recognise, such as `1h02m03s`. Try find-and-replace with that exact pattern.
- **Some cue numbers remain.** The file probably has missing blank lines between cues, so the number is not recognised as a separate line. Run [Subtitle Repair](/subtitle-repair/) first.
- **Accents or non-Latin letters look garbled.** That is an encoding problem in the source file, not a timestamp problem. See [Fix Vietnamese subtitle encoding](/guides/fix-vietnamese-subtitle-encoding/). The same approach works for other languages.

## Limitations

Removing timestamps is one-way. The output cannot be turned back into subtitles unless you keep the original file. If you plan to translate the text and rebuild subtitles afterwards, use the [Translation Workflow](/subtitle-translator/) instead. It keeps each line linked to its timing.
