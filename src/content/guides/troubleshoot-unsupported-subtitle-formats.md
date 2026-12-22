---
title: Unsupported Subtitle Format? How to Identify and Fix It
description: Identify a subtitle file from its first lines, whatever its extension, then fix it: convert, repair, re-encode or, for image-based subtitles, use OCR first.
summary: Work out what a mystery subtitle file really is from its contents and choose the right fix, including when a file cannot be converted as text at all.
published: 2026-12-22
updated: 2026-12-22
category: repair
tools: subtitle-converter, subtitle-repair, subtitle-encoding-fixer
related: repair-corrupted-subtitle-files, srt-vs-webvtt-vs-ass, fix-vietnamese-subtitle-encoding, frame-rates-and-subtitle-sync
---

When a player or tool says a subtitle format is unsupported, the extension is often lying. Open the file in a plain text editor and look at the first few lines: they identify the real format in seconds. Then convert it to a supported format, repair its structure, fix its encoding, or, if it turns out to contain images instead of text, run it through OCR software before any text tool can help.

## Look inside the file

Open the file in a plain text editor such as Notepad, TextEdit in plain text mode, or any code editor. Do not use a word processor. You will see one of three things:

- **Readable text with timings.** It is a text subtitle format. Identify it below.
- **Readable text with garbled letters.** It is a text format with an encoding problem.
- **Mostly unreadable symbols, or the editor refuses to open it.** It is a binary file: an image-based subtitle, a video, an archive, or a corrupted download.

## Recognise the format by its content

| What you see near the top | Format | Supported here? |
|---|---|---|
| `WEBVTT` on the first line, timings like `00:00:01.000 --> 00:00:03.000` | WebVTT | Yes |
| A number, then `00:00:01,000 --> 00:00:03,000` | SRT (SubRip) | Yes |
| `[Script Info]`, `[V4+ Styles]`, lines starting with `Dialogue:` | ASS or SSA | Yes |
| `0:00:01.000,0:00:03.000` on its own line, no number | SBV (YouTube) | Yes |
| `<?xml` and `<tt xmlns=` with `<p begin="..." end="...">` | TTML or DFXP | Yes |
| Lines like `{24}{72}Text` or `{1}{1}25.000` | MicroDVD (frame-based `.sub`) | No |
| `.idx` text file with `timestamp:` lines plus a binary `.sub` | VobSub (DVD images) | No, needs OCR |
| Binary `.sup` file | PGS (Blu-ray images) | No, needs OCR |
| `<html>` or `<!DOCTYPE html>` | A web page, not subtitles | No |

Try it with the sample file, which contains six short snippets labelled A to F with the answers at the end:

::sample[guide-identify-snippets.txt]

```
---------- D ----------
0:00:01.000,0:00:03.000
The ferry leaves at noon.

---------- F ----------
{24}{72}The ferry leaves at noon.
```

Snippet D is SBV: start and end times on one line separated by a comma. Snippet F is MicroDVD: frame numbers in braces instead of times. At 24 fps those frames are 1 to 3 seconds, at 25 fps 0.96 to 2.88 seconds, which is exactly why frame-based files need the frame rate to be known.

## Diagnosis checklist

Work through these in order and stop at the first match.

1. **Can you read the text in a text editor?** If not, go to step 7.
2. **Does the content match a supported format in the table, but under the wrong extension?** For example a WebVTT file called `.srt`. Load it into the [Subtitle Converter](/subtitle-converter/), which detects the format from the content, and convert it to the format your player expects.
3. **Does it nearly match but break somewhere?** Missing blank lines, timestamps with the wrong separator, numbering gaps or a missing `WEBVTT` header. Run it through [Subtitle Repair](/subtitle-repair/), then convert if needed. The [repair guide](/guides/repair-corrupted-subtitle-files/) covers each error.
4. **Are the timings fine but the letters garbled**, with symbols such as `Ã©`, `Ä‘` or `�`? Fix the encoding with the [Subtitle Encoding Fixer](/subtitle-encoding-fixer/). For Vietnamese files, see the [Vietnamese encoding guide](/guides/fix-vietnamese-subtitle-encoding/).
5. **Is it MicroDVD (frame numbers in braces)?** Subtitle Studio does not read frame-based files. Open it in a desktop subtitle editor that supports MicroDVD, set the frame rate of the video it was made for (the first line sometimes declares it, as in `{1}{1}23.976`), and save as SRT. Then use our tools on the SRT. The [frame rates guide](/guides/frame-rates-and-subtitle-sync/) explains why the frame rate matters.
6. **Is it a format not listed here** (for example SAMI `.smi`, broadcast `.scc` or `.stl`, or LRC lyrics)? Check whether your destination accepts it directly. Otherwise use software that specialises in that format to export SRT or WebVTT first.
7. **Is it binary?** Check the extension and size. An `.idx` + `.sub` pair or a `.sup` file contains pictures of subtitles, not text. See the next section. A file of tens or hundreds of megabytes is a video, not a subtitle. An `.zip`, `.rar` or `.gz` file is an archive that needs extracting first.

::tool[subtitle-converter]

## Image-based subtitles need OCR

DVDs and Blu-ray discs usually store subtitles as images: VobSub (`.idx` with `.sub`) on DVDs and PGS (`.sup`) on Blu-ray. Each subtitle is a small bitmap with timing, drawn over the video by the player. There is no text inside to convert, translate or edit.

Subtitle Studio works only with text, so it cannot read VobSub or PGS files. To turn them into SRT you need OCR (optical character recognition) software, which reads the letters in each image. Some desktop subtitle editors include OCR for these formats. Expect to proofread the result: OCR commonly confuses `l`, `I` and `1`, misreads italics, and struggles with diacritics, so a Vietnamese or French OCR result needs careful checking. Once you have an SRT, our tools can shift, repair, convert and translate it.

A frequent mix-up: VobSub's `.sub` and MicroDVD's `.sub` share an extension but are completely different. MicroDVD is plain text you can read; VobSub's `.sub` is binary and always comes with an `.idx` file.

## Other reasons a file is "unsupported"

- **Empty or truncated file.** A download stopped early. Download it again.
- **Byte order mark or UTF-16.** Some tools only accept UTF-8. The encoding fixer converts UTF-16 files to UTF-8.
- **Embedded subtitles.** If subtitles are inside an MKV or MP4 file, there is no separate file to load. They must be extracted with video software first; text tracks come out as SRT or ASS, image tracks as VobSub or PGS.
- **Destination limits.** The file is valid but the destination only accepts certain formats. Convert to what the destination lists, usually SRT.

::tool[subtitle-repair]

## Limitations

Format detection reads the content, so a severely damaged file may not be recognised as anything. Heavily malformed files can need manual fixing in a text editor before repair can help. Subtitle Studio reads SRT, WebVTT, ASS/SSA, SBV, TTML/DFXP and plain timed text; it does not read frame-based, image-based or proprietary binary formats, and it does not perform OCR. When a destination platform publishes its accepted formats, follow that list.
