---
title: About Subtitle Studio: Free, Private Subtitle Tools
description: What Subtitle Studio is, the principles behind it — free core tools, local processing, no account, no watermark — who maintains it and how to report problems.
h1: About Subtitle Studio
lead: Subtitle Studio is a free set of subtitle tools that run entirely in your web browser. You can convert, sync, repair, check and edit subtitle files without creating an account and without uploading your files anywhere.
updated: 2026-12-22
kind: info
schema: AboutPage
---
## What it does

Subtitle Studio covers the everyday jobs between "I have a subtitle file" and "it plays correctly with my video":

::all-tools

Each tool explains what it changes, shows a preview before you download and warns you when a conversion cannot keep something — a style, a position or a comment. Alongside the tools there are step-by-step [guides](page:guides), a [format reference](page:formats), a [glossary](page:glossary) and free [sample files](page:examples).

## Principles

- **Free core tools.** Converting, syncing, repairing, checking and editing subtitles is free and has no daily limits. Single files can be up to 10 MB, and batches up to 50 MB in total.
- **Your files stay on your device.** Files are read and processed by code running in your browser. They are not uploaded to a server. The [privacy policy](page:privacy) explains exactly what is stored and where.
- **No account and no watermark.** You do not sign in, and nothing is added to your output.
- **Honest output.** Tools report what they changed and what was lost. Always review the result before publishing it — automated fixes can be wrong for your particular video.
- **Accessible by design.** The site aims to meet WCAG 2.2 AA; see the [accessibility statement](page:accessibility) for what is done and what is still missing.

## Who maintains it

Subtitle Studio is an independent open-source project. It is maintained on GitHub by [its maintainer]({{maintainer}}), and the source code is public in the [subtitle-studio repository]({{repo}}). It is not affiliated with any video platform, player or subtitle software vendor mentioned on this site; product names are used only to describe compatibility.

## How it is built

The site is a set of static pages generated at build time and served by a hosting provider. There is no application server and no database: every subtitle tool is JavaScript that runs on your device. Fonts and icons are served from the site itself, so pages do not contact font or icon services. After your first visit, the site's own code and pages can be cached by your browser so tools keep working offline.

## Advertising and funding

Subtitle Studio currently shows **no advertising** and runs **no analytics**. Advertising may be considered in the future to cover costs; if that happens, it will be disclosed in advance on the [advertising page](page:advertising) and in the [privacy policy](page:privacy), and it will never be placed inside the tools.

## Limitations

Subtitle Studio works on subtitle *files*. It does not transcribe speech, it does not detect timing from audio, and it does not burn subtitles into video. Very large files are better handled by desktop software. Interface translations into other languages are machine-generated drafts and may contain mistakes.

## Report a problem or suggest an idea

Bug reports and suggestions are welcome through [GitHub Issues]({{issues}}). The [contact page](page:contact) explains what to include so a problem can be reproduced. Past changes are listed in the [changelog](page:changelog).
