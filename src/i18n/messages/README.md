# Message catalogs

`<code>/<namespace>.json` — flat `key: string` maps. Placeholders use `{name}` and must be preserved exactly.

| Namespace | Languages | Purpose |
|---|---|---|
| `common.json` | all 38 interface languages | header, footer, navigation, shared controls, shared status/errors |
| `tools.json` | all 38 interface languages | tool names, summaries and category names (menus, cards) |
| `core.json` | page locales (en, vi, es, pt, ja) | subtitle-engine diagnostics by code (`diag.<code>`) |
| `home.json` | page locales | (optional) homepage strings when not in src/content/home |

Tool page prose and tool-specific UI live in `src/content/tools/<locale>/<slug>.json`.
English (`en`) is the source. Missing keys fall back to English at runtime; `npm run check:i18n`
reports gaps. Never translate subtitle data, file format names (SRT, WebVTT, ASS…), or `{placeholders}`.
These catalogs are AI-drafted and have not been reviewed by native editors (see I18N.md).
