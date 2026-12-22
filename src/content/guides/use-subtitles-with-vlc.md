---
title: How to Use Subtitle Files in VLC Media Player
description: Load SRT and other subtitle files in VLC, pick tracks, nudge sync with the delay hotkeys, fix garbled characters, then save the corrected timing to the file.
summary: Load external subtitles in VLC, fix timing and encoding while you watch, and make the fix permanent in the file itself.
published: 2026-12-22
updated: 2026-12-22
category: platforms
tools: subtitle-sync, subtitle-encoding-fixer
related: fix-subtitles-too-early-or-late, fix-vietnamese-subtitle-encoding, fix-subtitle-drift, frame-rates-and-subtitle-sync
---

The quickest way to use a subtitle file in VLC is to give it the same name as the video and put it in the same folder; VLC then loads it automatically. Otherwise, open the video and add the file from the Subtitle menu. If the timing is off, the subtitle delay hotkeys adjust it while you watch, but the change is not saved, so fix the file with a sync tool for the next time.

VLC is a free, open-source player from the VideoLAN project, available at [videolan.org](https://www.videolan.org/). Menus and shortcuts below describe current desktop versions on Windows and Linux; macOS and mobile apps arrange things differently, and labels can change between versions.

## Load a subtitle file

### Automatic loading

1. Put the subtitle file in the same folder as the video.
2. Give it the same base name: `hike-day2.mp4` and `hike-day2.srt`.
3. Open the video. VLC looks for matching subtitle files and loads one automatically.

You can add a language code before the extension, such as `hike-day2.en.srt` and `hike-day2.vi.srt`, to keep several languages side by side. VLC's automatic detection generally accepts names that start with the video's name, and lists every match as a separate track. The matching rules are adjustable in VLC's advanced subtitle preferences.

### Manual loading

1. Open the video.
2. From the menu bar choose **Subtitle → Add Subtitle File…**. (On some platforms the command is in another menu, such as File.)
3. Pick your `.srt`, `.vtt`, `.ass` or other subtitle file.

You can also drag a subtitle file onto the VLC window while the video is playing.

### Choose a subtitle track

If the video has built-in subtitles or several files were found, use **Subtitle → Sub Track** to switch between them or to turn subtitles off. The V key cycles through subtitle tracks by default on desktop.

## Fix timing while you watch

When subtitles are early or late by a constant amount:

1. Start playback at a line of dialogue.
2. Press **H** to delay the subtitles (they appear later) or **G** to make them appear earlier. By default on desktop, each press changes the delay by 50 ms, and VLC shows the current value on screen.
3. Keep pressing until speech and text match. A 1-second error takes 20 presses, so for larger errors it is faster to type the value into VLC's track synchronization window (under the Tools menu in recent versions).
4. Write down the final delay, for example "Subtitle delay: 1250 ms".

Hotkeys can differ on macOS and can be changed by the user; check **Tools → Preferences → Hotkeys** if G and H do nothing.

### Make the fix permanent

VLC's delay applies only to the current playback. Close the video and it is gone. To fix the file:

1. Open [Subtitle Sync](/subtitle-sync/) and load the same subtitle file.
2. Enter the delay you noted. A positive VLC delay (subtitles later) is a positive shift; a negative delay is a negative shift.
3. Download the corrected file and replace the old one, keeping the same name so VLC still loads it automatically.

::tool[subtitle-sync]

If the right delay at the start is different from the right delay at the end, the problem is drift, not a fixed offset. A constant delay cannot fix that; use the [drift guide](/guides/fix-subtitle-drift/) and [frame rates guide](/guides/frame-rates-and-subtitle-sync/) instead.

## Worked example

The sample below is a four-line hiking vlog subtitle. Suppose the video has a 1.25-second intro that the subtitle file does not account for, so every line appears 1.25 s too early.

::sample[guide-vlc-hike.srt]

```
1
00:00:02,000 --> 00:00:04,500
We start the trail
just after seven.
```

In VLC you press H until the display reads 1250 ms and the subtitles line up. Applying a +1250 ms shift in Subtitle Sync produces:

```
1
00:00:03,250 --> 00:00:05,750
We start the trail
just after seven.
```

Every cue moves by the same amount, and the file now plays correctly in VLC and any other player without adjusting anything.

## Fix garbled characters

If accented letters show as question marks, empty boxes or odd pairs of symbols, VLC is probably reading the file with the wrong character encoding. This often happens with older Vietnamese, Central European or Cyrillic files saved in a legacy Windows code page rather than UTF-8.

- **Temporary fix in VLC:** open **Tools → Preferences**, select **Subtitles / OSD**, and set **Default encoding** to the encoding the file actually uses, such as Windows-1258 for some older Vietnamese files. Save, then reopen the video. This setting applies to all subtitle files that VLC cannot identify as UTF-8, so it can break other files.
- **Permanent fix:** convert the file to UTF-8 with the [Subtitle Encoding Fixer](/subtitle-encoding-fixer/). VLC handles UTF-8 files reliably, and so does nearly every other player. The [Vietnamese encoding guide](/guides/fix-vietnamese-subtitle-encoding/) covers the most common cases in detail.

::tool[subtitle-encoding-fixer]

## Troubleshooting

- **The file does not load automatically.** Check that the names match exactly, including spaces and capitals, and that the subtitle file is in the same folder. Hidden file extensions on Windows can turn a name into `hike-day2.srt.txt`; enable "File name extensions" in File Explorer to check.
- **Add Subtitle File does nothing.** The file may be empty or not a subtitle at all, for example an HTML page saved with an `.srt` extension. Open it in a text editor; [Subtitle Repair](/subtitle-repair/) can fix structural problems.
- **ASS styling looks different elsewhere.** VLC renders many ASS styles and positions, but other players and platforms may not. That is a format limitation, not a VLC setting.
- **Subtitles are too small or hard to read.** Size, colour and outline for plain formats such as SRT are set in the Subtitles / OSD preferences.
- **Tags such as `<font>` or `{\an8}` show as text.** Some tags are interpreted and some are not. Remove them, or convert the file so formatting is stripped.

## Limitations

VLC's delay and encoding settings are playback conveniences. They do not change the file, they may not carry over to other devices, and the exact menus and default hotkeys vary by version and platform. For a file that works everywhere, fix timing and encoding in the file itself.
