---
title: How do I create bilingual subtitles with two languages?
description: Combine two subtitle tracks into one file that shows both languages: match cues by time or number, set a tolerance, keep it readable and add colours.
summary: Pair each cue of one language with its partner in the other, then export a file that shows both lines at once without overwhelming the viewer.
published: 2026-12-22
updated: 2026-12-22
category: languages
tools: bilingual-subtitles, subtitle-translator, srt-to-ass
related: subtitles-for-language-learning, merge-subtitle-files, preserve-subtitle-formatting, subtitle-reading-speed
---

A bilingual subtitle file shows two languages at once, usually one line of each in every cue. To make one, start with two subtitle files for the same video, one per language. Pair each cue with its partner, **by time** if the files were timed separately or **by number** if one is a direct translation of the other. Then export a file in which each cue holds both texts. The [Bilingual Subtitles](/bilingual-subtitles/) tool does the pairing and shows you where the two tracks disagree.

## What you need

- **Two subtitle files for the same video version.** If one of them is out of sync, fix it first with [Subtitle Sync](/subtitle-sync/) or the [Drift Fixer](/subtitle-drift-fixer/). Pairing cannot fix timing.
- **A decision about which language is primary.** The primary track's timing is used for the combined cues, and it is usually the language of the audio.
- **The same encoding in both files**, ideally UTF-8. Vietnamese text from older sources is often in a legacy encoding. See [Fix Vietnamese subtitle encoding](/guides/fix-vietnamese-subtitle-encoding/).

If you only have one language, you first need a translation. The [Translation Workflow](/subtitle-translator/) exports the text with cue references, lets you translate it in the tool or service of your choice, and rebuilds a timed file from the result. Because every line keeps its cue reference, that file pairs perfectly **by number**.

## Matching by number or by time

| Method | Works when | Fails when |
|---|---|---|
| **By number** | The second file was translated from the first, cue for cue | One file splits or merges cues the other does not. Everything after the first difference is paired wrongly |
| **By time** | The files were timed independently (e.g. official subtitles in two languages) | Timings differ by more than your tolerance, or one track is out of sync |

**Tolerance** is the largest difference in start time that still counts as "the same cue". Start around 300–500 ms for files timed by different people. If too many cues stay unmatched, widen it. If unrelated cues get paired, narrow it.

## Worked example: a tea demo in English and Vietnamese

The English and Vietnamese files were timed separately. The Vietnamese subtitler split the third sentence into two cues:

```text
English                                   Vietnamese
3  00:00:07,200 --> 00:00:10,800          3  00:00:07,200 --> 00:00:08,900
   Fill it with water just off the boil      Rót nước gần sôi vào ấm
   and wait one minute.                   4  00:00:09,000 --> 00:00:10,800
                                             và đợi một phút.
4  00:00:11,500 --> 00:00:13,500          5  00:00:11,450 --> 00:00:13,500
   Now it's ready to serve.                  Giờ thì có thể mời khách rồi.
```

- **By number**, English 4 ("Now it's ready to serve") would be paired with Vietnamese 4 ("và đợi một phút"), which is wrong, and every pair after it would be shifted too.
- **By time** with a 300 ms tolerance, English 3 pairs with Vietnamese 3 (0 ms apart), English 4 pairs with Vietnamese 5 (50 ms apart), and Vietnamese 4 is reported as **unmatched**.

The cleanest fix for the unmatched half-sentence is to merge Vietnamese cues 3 and 4 into one cue in the [Subtitle Editor](/subtitle-editor/) before combining, then pair again. The result, with English first and the Vietnamese line coloured:

```srt
3
00:00:07,200 --> 00:00:10,800
Fill it with water just off the boil and wait one minute.
<font color="#ffd75e">Rót nước gần sôi vào ấm và đợi một phút.</font>

4
00:00:11,500 --> 00:00:13,500
Now it's ready to serve.
<font color="#ffd75e">Giờ thì có thể mời khách rồi.</font>
```

::sample[guide-bilingual-en.srt]

::sample[guide-bilingual-vi.srt]

::sample[guide-bilingual-output.srt]

## Step by step

1. Open [Bilingual Subtitles](/bilingual-subtitles/) and load the primary file (the audio language) and the secondary file. Both stay in your browser.
2. Choose **match by time** unless you know the second file is a cue-for-cue translation.
3. Set a tolerance, then review the alignment table. Look at unmatched rows and rows with a large time difference.
4. Fix mismatches at the source (merge or split cues in the editor) rather than accepting bad pairs.
5. Choose the order (primary on top or bottom) and, optionally, colours.
6. Export as **ASS** for the best styling control, or **SRT** for the widest compatibility.

::tool[bilingual-subtitles]

## Keeping it readable

Two languages double the amount of text on screen, so the usual readability limits matter more.

- **Aim for one line per language.** Two lines of each make four lines in total, which covers a lot of the picture and is hard to read in time. In the example, the English sentence was rejoined onto a single line, which works at 57 characters only because the cue is 3.6 seconds long. In general, shorten where you can.
- **Check reading speed for the combined cue.** Viewers rarely read both lines fully, but a cue that is too fast in either language is frustrating. Run both source files through the [Quality Checker](/subtitle-quality-checker/) first. See [Subtitle reading speed](/guides/subtitle-reading-speed/).
- **Keep the order consistent.** Always put the same language on top, so viewers know where to look.
- **Consider top and bottom placement** in ASS: one language at the top of the frame, the other at the bottom. This reads well on wide screens, but it can cover on-screen text at the top.

## Colours: ASS versus SRT

| | ASS | SRT |
|---|---|---|
| How colour is set | Separate styles per language (font, size, colour, outline, position) | `<font color="#rrggbb">` tags inside the text |
| Support | Players and editors that read ASS (common on desktop) | Many desktop players render font colours, but many web platforms and video editors ignore or strip them |
| Positioning | Full control (top/bottom, margins) | Bottom only, apart from unofficial tags |

If your destination is a web platform, assume SRT colours will disappear and make sure the order alone distinguishes the languages. If you control the player (desktop playback, burning subtitles into the video), ASS gives the most polished result. You can also export SRT first and convert it later with [SRT to ASS](/srt-to-ass/). See [Preserve subtitle formatting](/guides/preserve-subtitle-formatting/) for what survives each conversion.

## Troubleshooting

- **Pairs are correct at the start and wrong later.** You matched by number and the files diverge somewhere. Switch to matching by time.
- **Many cues are unmatched by time.** One track is offset or drifting. Measure the offset at the start and end, fix it, then pair again.
- **Vietnamese letters show as `Ã` or `�`.** Encoding problem in the secondary file. Fix it before combining.
- **The player shows the `<font>` tags as text.** That player does not support SRT tags. Export without colours, or use ASS.
- **Dual subtitles appear as two separate tracks.** Some players can display two tracks at once without a combined file. That is fine for personal viewing, but a combined file is more portable.

## Limitations

Pairing matches cues. It does not check that the translations are correct or complete. A combined file is also only as well timed as its primary track. For study-oriented setups, such as target-language-only subtitles and transcripts, see [Subtitles for language learning](/guides/subtitles-for-language-learning/).
