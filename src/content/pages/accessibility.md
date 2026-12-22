---
title: Accessibility Statement | Subtitle Studio
description: Subtitle Studio aims for WCAG 2.2 level AA. Read what accessibility features are built in, the known limitations and how to report barriers you encounter.
h1: Accessibility statement
lead: Subtitle Studio makes tools for captions and subtitles — accessibility is part of the purpose. This statement describes what the site does today, where it falls short and how to tell us about barriers.
updated: 2026-12-22
kind: info
---
## Our target

The site aims to conform to the [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/) at **level AA**. This is a goal, not a formal claim of conformance: the site has not been independently audited.

## What is built in

- **Keyboard access.** Every tool can be used with a keyboard. File drop areas have a regular **Choose file** button, menus close with <kbd>Escape</kbd>, and focus returns to the control that opened them.
- **Skip link.** The first item on every page skips straight to the main content.
- **Visible focus.** Focused controls have a clear focus indicator in both light and dark themes.
- **Labels and structure.** Form controls have visible labels, pages use one main heading and a logical heading order, and navigation regions are named.
- **Status announcements.** Progress, results and errors are announced through live regions, so screen reader users hear when a conversion finishes or fails.
- **Reduced motion.** Animations are minimised when your system asks for reduced motion.
- **Themes and contrast.** Light, dark and system themes are available, with text colours chosen for sufficient contrast.
- **Zoom and reflow.** Pages are designed to work at 200% zoom and on narrow screens without horizontal scrolling of the main content.
- **Right-to-left interface.** When an interface language written right to left is selected, such as Arabic, Persian or Urdu, the shared interface switches direction. Timestamps and code stay left to right.
- **Table alternative to the timeline.** In the [subtitle editor](tool:subtitle-editor), every cue can also be edited in a table, so the visual timeline is never the only way to change timing.
- **No time limits.** Nothing on the site expires while you work, apart from the 30-minute limit for passing a file between tools, which you can repeat at any time.

The tools also help you make accessible subtitles: the [Quality Checker](tool:subtitle-quality-checker) flags reading speed, line length and overlap problems, and the guide to [creating accessible captions](guide:create-accessible-captions) explains the conventions.

## Known limitations

- **Timeline dragging needs a pointer.** Dragging cue edges on the editor's timeline requires a mouse, pen or touch. Keyboard shortcuts and the cue table provide the same timing changes without dragging.
- **Interface translations are machine-generated drafts.** Menus and controls in languages other than English were produced with AI assistance and have not been reviewed by native speakers. Wording may be unclear; English pages are the reference.
- **Not yet tested with assistive technology users.** Automated accessibility checks are run during development, but automated checks do not catch every problem, and the site has not yet been evaluated with screen reader users. Problems that only show up in real use are likely.
- **Content of your own files.** Subtitle text you open is displayed as you wrote it. Tools cannot make the content of a file accessible on their own.
- **Linked external sites** — specifications, platforms and GitHub — have their own accessibility levels.

## Browser and assistive technology support

The site is built with standard HTML and is designed to work in current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile, with the screen readers and zoom features built into those platforms.

## Report a barrier

If something on Subtitle Studio is hard or impossible to use, please tell us through [GitHub Issues]({{issues}}). Describe the page, what you were trying to do, the browser and any assistive technology you use. Accessibility problems are treated as bugs. Issues are public, so do not include personal details. See the [contact page](page:contact) for more guidance.
