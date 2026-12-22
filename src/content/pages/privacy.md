---
title: Privacy Policy | Subtitle Studio
description: How Subtitle Studio handles data: files are processed in your browser and never uploaded, what browser storage is used, hosting logs, and no analytics or ads.
h1: Privacy policy
lead: Subtitle Studio is built so that your subtitle files never leave your device. This policy explains exactly what is processed, what your browser stores, what our hosting provider sees and what would change if that ever changes.
updated: 2026-12-22
kind: legal
---
## Summary

| What | Where it is kept | Sent to Subtitle Studio? | How to remove it |
|---|---|---|---|
| Subtitle files, pasted text and results | In the memory of the open browser tab | No | Close or reload the tab |
| Files you download | Your device's downloads folder | No | Delete the files |
| Theme, language and tool options | Your browser's local storage | No | Clear this site's data in your browser |
| Recently used and favourite tools | Your browser's local storage (tool names only) | No | Clear this site's data |
| File passed on with **Continue with** | Your browser's session storage, this tab only | No | Read once, expires after 30 minutes or when the tab closes |
| Editor projects you choose to save | Your browser's IndexedDB storage | No | **Delete all saved projects** in the editor, or clear this site's data |
| Translation drafts you choose to save | Your browser's local storage | No | **Delete draft** in the translation workflow, or clear this site's data |
| Offline copy of the website | Your browser's cache (site code and pages only) | No | Clear this site's data |
| Standard request information (IP address, browser, page URL) | Hosting provider logs | Received by the hosting provider | Governed by the provider's policy |

There are **no accounts, no analytics, no advertising and no cookies** set by Subtitle Studio.

## Who this policy covers

This policy covers the Subtitle Studio website at subtitle-studio-wwny.onrender.com, an independent open-source project whose source code is public on [GitHub]({{repo}}). "We" means the project and its maintainer. Questions can be raised through the [contact page](page:contact).

## Your files are processed in your browser

When you choose, drop or paste a subtitle file, it is read by JavaScript running in your browser. Conversion, timing changes, repair, quality checks, editing and ZIP creation all happen on your device. **Your files, their text, their names and the results are not uploaded** to Subtitle Studio or to any other server, and they are not placed in page URLs.

Video files you open in the [subtitle editor](tool:subtitle-editor) for preview are played locally by your browser and are never uploaded.

Downloaded results are saved by your browser like any other download and stay on your device until you delete them.

## What your browser stores

Subtitle Studio uses standard browser storage, which stays on your device and is not sent to us. Nothing is written to it unless described below.

| Storage | Key or name | Contents | When it is written |
|---|---|---|---|
| Local storage | `site-theme` | Your theme choice: system, light or dark | When you change the theme |
| Local storage | `site-language` | Your interface language code | When you choose a language |
| Local storage | `ss-prefs` | Non-sensitive tool options, such as a preferred output format or quality thresholds — never subtitle text | When you change a remembered option |
| Local storage | `ss-recent` | Names of up to 8 recently used tools | When you open a tool |
| Local storage | `ss-favorites` | Names of tools you starred | When you star or unstar a tool |
| Session storage | `ss-handoff` | The current subtitle file's name and text | Only when you click a **Continue with** link to open the file in another tool; it is read and removed by the next tool, expires after 30 minutes and disappears when the tab is closed |
| IndexedDB | `subtitle-studio-editor` | Saved editor projects: subtitle text, timing, project settings and the name of the video file (never the video itself) | Only when you explicitly save a project, or turn on autosave, in the editor |
| Local storage | `ss-translator-draft` | Your in-progress translation (source text, timing and your translations) | Only when you click **Save draft in this browser** in the translation workflow; **Delete draft** removes it |
| Cache storage | Offline cache | The website's own pages, scripts, styles, fonts and icons | When you visit the site, so it can work offline; never your files and never advertising scripts |

**To delete saved editor projects**, use **Delete all saved projects** in the editor. **To remove everything**, clear this site's data in your browser settings (often listed as "Cookies and site data" or "Website data"). Private or incognito windows discard all of this when closed. If storage is disabled, the tools still work but nothing is remembered.

## Hosting and request logs

The website is hosted by [Render](https://render.com/), and a copy may also be served by [GitHub Pages](https://pages.github.com/). Like any website host, these providers receive the technical information your browser sends with every request — such as your IP address, browser user agent, the page requested and the time — and may keep it in logs for security and operations. We do not use these logs to identify visitors. Their handling is governed by the [Render privacy policy](https://render.com/privacy) and the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## No third-party requests

Fonts and icons are self-hosted, and the site does not load scripts, styles, fonts or images from other services. Interface translations are loaded from the site itself. Links to other websites — such as specifications, GitHub or the hosting providers above — take you to services with their own privacy policies.

## Optional browser translation

Where the translation workflow offers translation built into your browser (for example the Translator API available in some versions of Google Chrome), the text is translated by your browser on your device, and Subtitle Studio does not receive it. The first time you use it, the browser may download a language model from its vendor. That download and the feature itself are provided and governed by your browser vendor, not by Subtitle Studio. You can use the workflow without this feature by exporting the text and translating it however you prefer.

## Cookies

Subtitle Studio does not set cookies. The storage listed above is not used for tracking.

## Analytics

No analytics service is active. The site's code contains a disabled analytics interface with no provider connected. If measurement is ever enabled, this policy will be updated before it starts, and subtitle text, file names, video information and project contents will never be collected.

## Advertising

No advertising is shown and no advertising scripts are loaded. The site includes a Google AdSense publisher verification tag and an `ads.txt` file to prepare a possible future application; these do not load ads, set cookies or send data about you.

If advertising is enabled in the future, this policy will be updated **before** activation to name the provider, describe the cookies and identifiers it uses and explain your consent choices, including a Google-certified consent management platform where required. Subtitle text and file contents will never be passed to an advertising provider. See the [advertising disclosure](page:advertising).

## Children

Subtitle Studio is a general-audience tool and does not knowingly collect personal information from anyone, including children.

## Your choices and rights

Because Subtitle Studio does not collect or store your personal information on a server, there is no account or server-side copy for us to access, correct or delete. You control everything stored in your browser and can delete it at any time as described above. For information held in hosting logs, refer to the providers' policies linked above.

## Changes to this policy

When this policy changes, the effective date at the top of the page is updated and the change is recorded in the [changelog](page:changelog). Changes that introduce new data processing, such as analytics or advertising, will be published here before they take effect.

## Contact

Questions about this policy can be raised through [GitHub Issues]({{issues}}). Issues are public, so do not include personal details or private files.
