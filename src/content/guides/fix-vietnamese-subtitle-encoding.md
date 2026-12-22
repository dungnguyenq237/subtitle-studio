---
title: How do I fix garbled Vietnamese characters in subtitles?
description: Fix Vietnamese subtitles showing Tiáº¿ng Viá»‡t, ? or � instead of accents: identify UTF-8, Windows-1258 or VNI/TCVN3 text and save it as UTF-8.
summary: Recognise which encoding mix-up produced the garbled text, recover the Vietnamese letters and save the subtitle as UTF-8, with a BOM if your TV needs it.
published: 2026-12-22
updated: 2026-12-22
category: languages
tools: subtitle-encoding-fixer, subtitle-repair, batch-subtitle-converter
related: repair-corrupted-subtitle-files, create-bilingual-subtitles, troubleshoot-unsupported-subtitle-formats, use-subtitles-with-vlc
---

Garbled Vietnamese in subtitles is almost always an **encoding mismatch**: the file was saved in one character encoding and opened as another. Text like `Tiáº¿ng Viá»‡t` means UTF-8 was read as Windows-1252, and it can be recovered. Replacement marks (`Ti�ng`) usually mean a Windows-1258 file was read as UTF-8, which can also be recovered from the original file. Plain question marks (`Ti?ng Vi?t`) mean the letters were destroyed when the file was saved and cannot be recovered from that file. The fix is to decode the file correctly, then save it as **UTF-8**.

## Identify the problem from what you see

| What the text looks like | What happened | Recoverable? |
|---|---|---|
| `Tiáº¿ng Viá»‡t`, `ThÃªm hai thÃ¬a` | UTF-8 bytes read as Windows-1252 (classic mojibake) | Yes |
| `Th�m hai thi�a n���c` | A Windows-1258 (or other legacy) file read as UTF-8 | Yes, from the original file. Not from a copy re-saved in this state |
| `Thêm hai thiÌa nýõìc` | A Windows-1258 file read as Windows-1252 | Yes |
| `TiÕng ViÖt` | TCVN3 (ABC) text without its `.Vn` font | Only with a TCVN3 converter |
| `Tieáng Vieät` | VNI text without its VNI font | Only with a VNI converter |
| `Ti?ng Vi?t` | Saved in an encoding with no Vietnamese letters, so they were replaced by `?` | **No.** Find an earlier copy |
| Correct letters, but tone marks float beside them | Decomposed characters (base letter + separate tone mark) rendered by a weak font or player | Yes, by normalising to precomposed form |

The table works for other languages too. French, Spanish or Portuguese text read the wrong way produces the same `Ã©`-style patterns.

## The encodings involved

**UTF-8** is the modern standard and can represent every Vietnamese letter. Use it for every subtitle you publish. WebVTT files *must* be UTF-8 according to the [W3C WebVTT specification](https://www.w3.org/TR/webvtt1/).

**Windows-1258** is the Vietnamese Windows code page. It is a single-byte encoding that stores many Vietnamese letters as a base letter followed by a separate combining tone mark. Older Windows tools saved "ANSI" text in this encoding on Vietnamese systems.

**Windows-1252** is the Western European code page. It has no Vietnamese letters with tones. Software that falls back to it when it guesses the encoding is what produces `Ã`, `áº` and `á»` sequences.

**VNI and TCVN3 (ABC)** are older *font-based* encodings. The bytes are ordinary Western characters, and the text only looks Vietnamese when displayed in a matching font (fonts named `VNI-…` or `.Vn…`). Subtitle players use their own fonts, so this text always appears garbled. Converting it needs a dedicated Vietnamese converter, such as the conversion utility included with UniKey (menu names vary by version). Our Encoding Fixer does **not** convert VNI or TCVN3.

## Example: mojibake in a cooking video

This file was saved as UTF-8, opened by a tool that assumed Windows-1252, and saved again as UTF-8, so the damage is now baked into the file:

```srt
1
00:00:01,000 --> 00:00:03,500
HÃ´m nay chÃºng ta lÃ m bÃ¡nh xÃ¨o.

2
00:00:04,000 --> 00:00:06,800
ThÃªm hai thÃ¬a nÆ°á»›c máº¯m.
```

Reversing the wrong step (encode the text as Windows-1252 bytes, then decode those bytes as UTF-8) restores it:

```srt
1
00:00:01,000 --> 00:00:03,500
Hôm nay chúng ta làm bánh xèo.

2
00:00:04,000 --> 00:00:06,800
Thêm hai thìa nước mắm.
```

::sample[guide-encoding-mojibake.srt]

::sample[guide-encoding-fixed.srt]

A second sample contains the same lines saved as real Windows-1258 bytes. Open it in a plain text editor that assumes UTF-8 and you will see replacement characters.

::sample[guide-encoding-windows-1258.srt]

## Fix it step by step

1. Open the [Encoding Fixer](/subtitle-encoding-fixer/) and load the **original** file, not a copy you have already opened and re-saved. The file is read in your browser.
2. The tool tries likely decodings (UTF-8, Windows-1258, Windows-1252) and also detects UTF-8 text that was double-decoded into mojibake. Compare the previews and pick the one that reads as correct Vietnamese.
3. Check a few lines with many tone marks, for example ones containing `ư`, `ơ`, `ệ` or `ậ`.
4. Download as UTF-8. Add a BOM only if your player needs it (see below).
5. Test in the player you will actually use.

::tool[subtitle-encoding-fixer]

For a folder of files, the [Batch Converter](/batch-subtitle-converter/) can write UTF-8 output for all of them at once. Check one file from the batch by eye first.

## Saving as UTF-8 in common editors

If you prefer to fix encoding yourself, the key is to **open with the right encoding first, then save as UTF-8**. Saving the garbled view as UTF-8 only makes the garbling permanent. Menu names below reflect recent versions and may differ in yours.

**Windows Notepad.** Open the file. If the text looks right, choose *File → Save as*, set *Encoding* at the bottom of the dialog to *UTF-8* (or *UTF-8 with BOM*) and save. Notepad's encoding detection is limited, so if the text already looks wrong when opened, use another editor.

**Visual Studio Code.** Click the encoding name in the status bar (for example *UTF-8*), choose *Reopen with Encoding* and pick *Vietnamese (Windows 1258)* or whichever makes the text readable. Then click it again, choose *Save with Encoding* and pick *UTF-8* or *UTF-8 with BOM*.

**Notepad++.** Use *Encoding → Character sets → Vietnamese → Windows-1258* to reinterpret the file, then *Encoding → Convert to UTF-8* (or *UTF-8-BOM*) and save. Note the difference: the character set menu changes how bytes are *read*, while "Convert to" *rewrites* the file in the new encoding.

## Do you need a BOM?

A BOM (byte order mark) is three invisible bytes (`EF BB BF`) at the very start of a UTF-8 file that say "this is UTF-8".

- **Some smart TVs, set-top boxes and older Windows players** do not detect UTF-8 reliably. Without a BOM they assume a local legacy encoding and garble the accents. Saving *with* BOM often fixes this.
- **Web players and modern tools** handle UTF-8 with or without a BOM. The WebVTT specification allows one.
- A few older tools show the BOM as `ï»¿` at the start of the first line, or fail to recognise the first cue number. If that happens, save *without* BOM.

Rule of thumb: save without BOM for the web, and with BOM if a TV or legacy player shows garbled accents in a file you know is correct UTF-8.

## Troubleshooting

- **Some lines fixed, others still garbled.** The file mixes encodings, which often happens when two files were merged. Fix each source file separately, then [merge](/merge-subtitles/) them.
- **Only a few characters are wrong**, for example `ờ` or `Đ`. In Windows-1252, a handful of byte values are undefined, so some mojibake pairs are lost when a file goes through certain tools. These need manual correction. Search for leftover `á»` or `Ä` sequences.
- **The fixer finds nothing, but the TV still shows garbage.** The file is probably correct UTF-8 and the TV needs a BOM, or the TV's subtitle font lacks Vietnamese glyphs. Try a BOM first. A font problem can only be solved in the device settings.
- **Tone marks appear as separate symbols.** The text contains decomposed characters, which is common after Windows-1258 conversion. Many players render them, but some fonts do not. Converting the text to precomposed (NFC) form solves it. Check the result on the target device, because rendering depends on the player's font.

## Limitations

Encoding repair recovers characters that still exist in the bytes. It cannot reconstruct letters already replaced by `?`, guess VNI or TCVN3 text, or correct spelling mistakes. Once you have a clean UTF-8 file, keep it as the master and convert other formats from it. If the file has structural problems as well, continue with [Repair corrupted subtitle files](/guides/repair-corrupted-subtitle-files/).
