---
title: How do I edit an SRT file online without breaking it?
description: Edit SRT text and timing safely: how a cue is built, which edits break players, and how to re-time cues against your own video in the browser editor.
summary: Learn the four parts of an SRT cue, then fix text, line breaks and timing against a local video without uploading anything.
published: 2026-12-22
updated: 2026-12-22
category: editing
tools: subtitle-editor, subtitle-quality-checker, subtitle-repair
related: repair-corrupted-subtitle-files, subtitle-reading-speed, avoid-overlapping-captions, fix-subtitles-too-early-or-late
---

You can edit an SRT file in any text editor, but one misplaced blank line or comma can make a player skip cues without any warning. For anything beyond fixing a typo, use a subtitle editor that understands the structure. Open the file and your video side by side, change text in a cue's text box and set timing from the video playhead. The [Subtitle Editor](/subtitle-editor/) does this in your browser. The video and subtitle file stay on your device.

## Anatomy of an SRT cue

```srt
3
00:00:05,000 --> 00:00:09,800
Tap the base once to turn it on.
Hold it to dim.

```

Every cue has four parts, in this order:

1. **Sequence number**, starting at 1. Most players ignore the value but expect the line to be there.
2. **Timing line**: start `-->` end, written `hh:mm:ss,mmm` with a **comma** before the milliseconds, and spaces around the arrow.
3. **Text**: one or more lines. Most style guides recommend no more than two.
4. **A blank line** that ends the cue.

That blank line is the most fragile part of the format. Delete it and the next cue's number and timing are read as caption text. Add one in the middle of a cue's text and the rest of the cue becomes a broken block. For the formal details, see the [SRT format page](/formats/srt/).

## Edits that are safe in a plain text editor

- Fixing spelling or punctuation within a line.
- Changing a digit in a timestamp, as long as you keep the `00:00:00,000` shape.
- Replacing a word throughout the file with find-and-replace, provided the word cannot appear in timing lines.

Edits that often break files in a plain text editor:

- Splitting or merging cues (you must renumber and re-time).
- Inserting a new cue in the middle (renumbering again).
- Saving from an editor that changes the encoding, for example from UTF-8 to a legacy code page. Accents and non-Latin text then turn into garbage.
- Using a word processor. It may insert smart quotes, change `-->` into an arrow symbol or save formatting codes.

## Practice file: four problems to fix

This product-demo file has typical problems. Try finding them before reading the list.

```srt
1
00:00:00,800 --> 00:00:03,200
Inside the box: the lamp, a USB-C cable and a clamp.

2
00:00:03,600 --> 00:00:05,100
The clamp fits desks up to five centimetres thick.

3
00:00:05,000 --> 00:00:09,800
Tap the base once to turn it on, hold it to dim, and double-tap to switch between warm and cool light.

4
00:00:10,400 --> 00:00:12,000
The arm folds flat for travell.
```

1. Cue 1 is a single 52-character line. Break it after "lamp," for two balanced lines.
2. Cue 2 ends at 5.100 s, but cue 3 starts at 5.000 s, so they overlap by 100 ms. Set cue 2's end to 5.000 s or earlier.
3. Cue 3 is too long to read in 4.8 seconds (about 21 characters per second). Split it into two cues, "Tap the base once to turn it on, / hold it to dim," and "and double-tap to switch / between warm and cool light," and time each to the speech.
4. Cue 4 has a typo: "travell" should be "travel".

::sample[guide-edit-practice.srt]

## Edit with your video, step by step

1. Open the [Subtitle Editor](/subtitle-editor/) and load your SRT (VTT, ASS and other formats also open).
2. Load the matching video from your computer. It plays locally in the browser and is not uploaded. Browsers play common formats such as MP4 (H.264) and WebM. Some MKV or HEVC files may not play, depending on your browser and system.
3. Click a cue in the list to jump the video there. The current cue is shown over the video so you can judge timing by eye and ear.
4. **Fix text** in the cue's text field. Press Enter for a line break inside the cue. You never type the blank line or the number yourself.
5. **Fix timing** by playing up to the moment speech starts and setting the cue's start to the playhead, then doing the same for the end. This is faster and more accurate than typing milliseconds.
6. **Split, merge, insert or delete** cues with the editor's commands. Numbering is rebuilt automatically when you export.
7. Export as SRT (or another format) and test it in your player.

::tool[subtitle-editor]

## Keyboard shortcuts worth learning

The editor lists its shortcuts in its help panel. The ones that save the most time cover:

- **Play / pause** without leaving the keyboard.
- **Set start to playhead** and **set end to playhead** for the selected cue.
- **Jump to the previous / next cue.**
- **Undo / redo**, so you can experiment freely.

A practical rhythm for re-timing: play, press "set start" when the speaker begins, press "set end" when they stop, move to the next cue, repeat. Once you are used to it, a few minutes of dialogue goes quickly.

## Timing rules of thumb

These are common practices, not hard rules. Platforms and broadcasters publish their own style guides with specific limits.

- Start the cue when the speech starts. Viewers notice late subtitles more than early ones.
- Leave a small gap between consecutive cues (a couple of frames) so the change is visible.
- Keep cues on screen long enough to read. See [Subtitle reading speed](/guides/subtitle-reading-speed/).
- Avoid overlaps unless two people really speak at once. See [Avoid overlapping captions](/guides/avoid-overlapping-captions/).

After editing, run the file through the [Quality Checker](/subtitle-quality-checker/) to catch anything you missed: long lines, fast cues, overlaps and tiny gaps.

## Saving your work

The editor can keep projects in your browser's local storage (IndexedDB), so you can close the tab and continue later on the same device and browser. A few cautions:

- Local projects live **only in that browser profile**. Clearing site data, using a private window or switching browsers means they are gone.
- Projects are not synced between devices and are not stored on any server.
- **Export a copy** of your subtitle file regularly. That file is your real backup.
- Large video files are not stored in the project. You reload the video when you reopen it.

## Troubleshooting

- **The editor says some blocks could not be read.** The source has structural damage, such as missing blank lines or malformed timestamps. Run [Subtitle Repair](/subtitle-repair/) first, then edit. See [Repair corrupted subtitle files](/guides/repair-corrupted-subtitle-files/).
- **The video will not play.** The browser cannot decode that codec. Convert a preview copy to MP4 (H.264) with a desktop tool. The subtitle timing stays valid for the original.
- **All cues are off by the same amount.** Do not re-time them one by one. Shift them all at once with [Subtitle Sync](/subtitle-sync/), as described in [Fix subtitles that are too early or late](/guides/fix-subtitles-too-early-or-late/).
- **Characters look garbled after loading.** The file is not UTF-8. Fix the encoding first with the [Encoding Fixer](/subtitle-encoding-fixer/).
