---
title: How to Batch Convert Many Subtitle Files at Once
description: Convert a folder of subtitle files in one pass: name files with language codes, apply a shared offset, download a ZIP, and handle files that fail to convert.
summary: Convert dozens of subtitle files in one go with consistent names, an optional shared timing offset and a single ZIP download, all inside your browser.
published: 2026-12-22
updated: 2026-12-22
category: conversion
tools: batch-subtitle-converter
related: preserve-subtitle-formatting, srt-vs-webvtt-vs-ass, fix-vietnamese-subtitle-encoding, troubleshoot-unsupported-subtitle-formats
---

To convert many subtitle files at once, drop them all into the [Batch Subtitle Converter](/batch-subtitle-converter/), choose one output format, optionally set a timing offset for all of them, and download the results as a single ZIP file. Name the files with language codes such as `movie.en.srt` and `movie.vi.srt` first, and the converted files keep those names with the new extension.

## When batch conversion makes sense

- A series or course with one subtitle file per episode or lesson that all need to become WebVTT for a website.
- A film with subtitles in ten languages that all need to become SRT for a media server or TV.
- An archive of old files in mixed formats and encodings that you want to standardise on UTF-8 SRT.
- A set of files that are all off by the same amount because they were made for a release with a different intro.

If you only have one or two files, the single-file [Subtitle Converter](/subtitle-converter/) gives more per-file control.

## Name files before you convert

Consistent names save work later, because most players and media servers find subtitles by filename.

A widely used pattern is:

```
<video name>.<language code>.<extension>
```

For example:

```
bread-workshop.mp4
bread-workshop.en.srt
bread-workshop.vi.srt
bread-workshop.pt-BR.srt
```

- Use the **exact same base name** as the video file.
- Use a **language code**: two-letter ISO 639-1 codes such as `en`, `vi`, `es`, `ja`, or a regional tag such as `pt-BR` or `zh-Hans` when the variant matters.
- Many media servers also recognise extra tags such as `.forced` or `.sdh` before the extension (for example `bread-workshop.en.sdh.srt`). Support differs between applications, so check the documentation of the one you use.
- Avoid characters that some systems handle badly: slashes, colons, question marks and trailing spaces.

The batch converter keeps the base name and the language part and only replaces the extension, so `bread-workshop.vi.srt` becomes `bread-workshop.vi.vtt`. If two inputs would produce the same output name, for example `lesson1.srt` and `lesson1.ass` both becoming `lesson1.vtt`, the converter makes the names unique instead of overwriting one.

## Batch convert step by step

1. **Collect the files** in one folder and check the names.
2. **Open the [Batch Subtitle Converter](/batch-subtitle-converter/)** and drop all the files in, or select them with the file picker. Inputs can be mixed: SRT, WebVTT, ASS/SSA, SBV, TTML/DFXP and timed text.
3. **Choose the output format.** SRT for the widest compatibility, WebVTT for web players. See [SRT vs WebVTT vs ASS](/guides/srt-vs-webvtt-vs-ass/) if you are unsure.
4. **Set a shared offset if needed.** If every file is early or late by the same amount, enter it once and it is applied to all of them. Leave it at zero otherwise.
5. **Review the results list.** Each file shows whether it converted, the detected input format and encoding, and any warnings such as formatting that the target cannot keep.
6. **Download the ZIP** with all converted files, or download individual files.
7. **Spot-check** at least one file per language in the player you will actually use.

::tool[batch-subtitle-converter]

## Worked example

Two small files for a bread-making workshop, one English and one Vietnamese, both SRT:

::sample[guide-batch-workshop.en.srt]

::sample[guide-batch-workshop.vi.srt]

Suppose the workshop video gained a 2-second title card, so both files need to move 2 seconds later, and the website needs WebVTT. Convert both to WebVTT with a shared offset of +2000 ms. The ZIP contains `guide-batch-workshop.en.vtt` and `guide-batch-workshop.vi.vtt`. The Vietnamese one starts:

```
WEBVTT

1
00:00:03.000 --> 00:00:05.500
Chào mừng đến lớp làm bánh mì.

2
00:00:06.000 --> 00:00:08.500
Hôm nay ta trộn, gấp và tạo hình
một ổ bánh đơn giản.
```

Timing moved by exactly 2 seconds in both files, the comma separators became dots, the `WEBVTT` header was added, and the Vietnamese diacritics are intact because the output is UTF-8.

## When some files fail

A batch run does not stop because one file is broken. Failed files are listed with a reason and left out of the ZIP, and the rest are converted normally. Typical causes:

- **Not a subtitle file.** An HTML page, a ZIP or a video saved with a subtitle extension. Open it in a text editor to check.
- **Unsupported format.** Image-based subtitles (VobSub `.idx`/`.sub`, Blu-ray `.sup`) and frame-based MicroDVD files cannot be read. See [troubleshooting unsupported formats](/guides/troubleshoot-unsupported-subtitle-formats/).
- **Badly broken structure.** Run that file through [Subtitle Repair](/subtitle-repair/), then add it to a new batch.
- **Encoding problems.** If a converted file shows garbled letters, the original encoding was guessed wrongly. Fix that file with the [Subtitle Encoding Fixer](/subtitle-encoding-fixer/), then convert it again. The [Vietnamese encoding guide](/guides/fix-vietnamese-subtitle-encoding/) covers a common example.
- **Too large.** Individual files above 10 MB, or a batch above 50 MB in total, are refused. Real subtitle files are rarely anywhere near that; a file that large is usually not a text subtitle.

## Privacy and memory

Every file is read and converted inside your browser tab. Nothing is uploaded, which matters for unreleased films, client work and private recordings. The trade-off is that the work uses your device's memory. Hundreds of normal subtitle files are fine on most computers; on an older phone, split very large batches into a few smaller ones. Closing the tab discards everything that has not been downloaded.

## Limitations

- One output format and one offset apply to the whole batch. If files need different offsets or drift correction, fix those individually with [Subtitle Sync](/subtitle-sync/) or the [Subtitle Drift Fixer](/subtitle-drift-fixer/).
- Converting to a simpler format removes styling and positioning in every file; read [preserving subtitle formatting](/guides/preserve-subtitle-formatting/) before converting ASS files in bulk.
- Encoding detection is a best guess for files without a byte order mark. Check at least one file per language.
- The converter does not rename files to add language codes for you; do that before converting.
