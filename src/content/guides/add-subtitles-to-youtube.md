---
title: How to Add Subtitles to a YouTube Video (SRT, SBV, VTT)
description: Upload your own SRT, SBV or WebVTT subtitles in YouTube Studio, choose with or without timing, and fix the common reasons a caption upload fails.
summary: Prepare a subtitle file that YouTube accepts, upload it in YouTube Studio, and fix the usual upload and timing problems.
published: 2026-12-22
updated: 2026-12-22
category: platforms
tools: srt-to-sbv, srt-to-vtt, subtitle-quality-checker
related: srt-vs-webvtt-vs-ass, fix-subtitles-too-early-or-late, create-accessible-captions, extract-transcript-from-subtitles
---

To add your own subtitles to a YouTube video, open the video in YouTube Studio, go to its subtitles section, add a language, and upload a caption file "with timing". YouTube accepts several formats, including SRT, SBV and WebVTT, so in most cases the file you already have will work once it is clean and saved as UTF-8.

## Before you upload: prepare the file

A few minutes of checking avoids rejected uploads and subtitles that look wrong after publishing.

1. **Pick a supported format.** SRT is the safest choice. SBV is YouTube's own simple format. WebVTT also works. Google keeps the full list on its [supported subtitle and closed caption files](https://support.google.com/youtube/answer/2734698) page; check it if you have anything else.
2. **Save as UTF-8.** Accented letters, Vietnamese diacritics and symbols such as ♪ can turn into garbage if the file uses an older encoding. The [Subtitle Encoding Fixer](/subtitle-encoding-fixer/) re-saves a file as UTF-8.
3. **Check structure and readability.** Run the file through the [Subtitle Quality Checker](/subtitle-quality-checker/). Overlapping cues, empty cues and broken timestamps are the most common reasons for odd results. Fix overlaps as described in [avoiding overlapping captions](/guides/avoid-overlapping-captions/).
4. **Match the video's timing.** If you edited the video after writing subtitles (for example trimmed an intro), shift the file first with [Subtitle Sync](/subtitle-sync/). YouTube's own timing editor works, but fixing a whole file is faster before upload.
5. **Convert if needed.** If you have ASS or TTML and want to be safe, convert to SRT. If a tool or teammate expects SBV, use [SRT to SBV](/srt-to-sbv/).

::tool[subtitle-quality-checker]

## Upload subtitles in YouTube Studio

YouTube's interface changes from time to time, so labels may differ slightly from the ones below. Google's help article [Add your own subtitles and captions](https://support.google.com/youtube/answer/2734796) has the current steps.

1. Sign in to YouTube Studio on a computer.
2. Open **Subtitles** from the left-hand menu and select your video.
3. Choose **Add language** and pick the language of your subtitle file. Selecting the right language matters: viewers choose subtitles by language, and the label is what they see.
4. Next to that language, choose to add subtitles, then pick **Upload file**.
5. Choose **With timing** for a normal SRT, SBV or VTT file that already has timestamps.
6. Select your file, review the preview, and publish or save.

Repeat for each language. If YouTube shows an error, the message usually points to a line number; open the file in a text editor or the [Subtitle Editor](/subtitle-editor/) and look at that cue.

## With timing or without timing?

- **With timing** uses your timestamps exactly. Choose it whenever your file has timing lines.
- **Without timing** expects a plain transcript and asks YouTube to match the words to the audio automatically. It can be convenient when you have a script but no subtitle file. Results depend on clear audio and a transcript that matches what is actually said, and the automatic line breaks may not be where you would put them. Check the result before publishing.

If you have a subtitle file but want to try the automatic route, extract the text first; [extracting a transcript](/guides/extract-transcript-from-subtitles/) explains how.

## Example: the same captions as SRT and SBV

A short product demo for a beeswax food wrap, as SRT:

```
1
00:00:00,800 --> 00:00:03,400
This is a beeswax food wrap,
about the size of a plate.

2
00:00:03,700 --> 00:00:06,600
Warm it in your hands
for a few seconds.
```

::sample[guide-youtube-upload.srt]

And as SBV, YouTube's own simple caption format. There are no numbers, start and end share one line, and the hours digit is single:

```
0:00:00.800,0:00:03.400
This is a beeswax food wrap,
about the size of a plate.

0:00:03.700,0:00:06.600
Warm it in your hands
for a few seconds.
```

::sample[guide-youtube-upload.sbv]

Both files upload "with timing" and give the same result on screen. Use whichever your workflow already produces.

::tool[srt-to-sbv]

## Troubleshooting

- **Upload rejected or "invalid file".** Common causes are a missing blank line between cues, a timestamp with a wrong separator (`00:00:03.400` in an SRT where `00:00:03,400` is expected), or a WebVTT file without the `WEBVTT` header. The [Subtitle Repair](/subtitle-repair/) tool finds and fixes these.
- **Strange characters after upload.** The file was not UTF-8. Re-save it as UTF-8 and upload again.
- **Subtitles are consistently early or late.** Shift the whole file by the difference; see [fixing subtitles that are too early or late](/guides/fix-subtitles-too-early-or-late/).
- **Styling or position disappeared.** YouTube supports a limited set of styling and positioning features, and they vary by format. Plain, well-broken text is the reliable choice. Do not rely on ASS styling surviving.
- **Formatting tags shown as text.** Remove unsupported tags or convert the file with formatting stripped.
- **Lines run together.** If you want two lines in a cue, put a real line break in the file. Very long single lines may be wrapped automatically by the player.
- **Wrong language label.** Delete the track and upload again under the correct language.

## Limitations

This guide covers uploading your own files. YouTube's automatic captions, translation features, community contributions and the exact behaviour of the editor are controlled by YouTube and change over time; Google's help pages are the authoritative reference. Uploading accurate captions improves accessibility for your viewers, but it is not a promise of any change in search or recommendation performance. For deaf and hard-of-hearing viewers, consider adding sound descriptions and speaker labels; see [creating accessible captions](/guides/create-accessible-captions/).
