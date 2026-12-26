# Changelog (tannevaled fork)

Releases follow [semantic versioning](https://semver.org). Each states the upstream base it is built on.

## v0.27.1

- **Hugo 0.173 builds again.** Hugo 0.173 refuses `.FileInfo.Meta` in templates, so every build with `params.editURL.enable` failed. The "Edit this page" path now comes from the source file name, as in imfing/hextra#1094, and from `hugo.Deps`. For the project's own `content/` directory, and for modules and themes in the module cache, `_vendor/` or `themes/` (path below the module root), links do not change. Links that were wrong change: a directory or a single file mounted from elsewhere in the project links to its source (also inside a module), a `contentDir` that only begins with `content` (`content-en`) is no longer truncated, and a page mounted from outside the project links to its logical content path. Tested by `tests/edit-url.spec.ts` and `tests/edit-url-module.spec.ts`.
  - **Limit: some module links do change and can be wrong.** Hugo tells templates nothing about the root of a module replaced by a local directory (`module.replacements`, a `replace` in `go.mod`, a workspace), or of a theme in a `themesDir` outside the project: their pages link to the logical content path, `.File.Path`. A theme in a `themesDir` other than `themes/` inside the project links to its path below the project. Set `editURL` in the front matter of such a page to give its link.
  - The check on `params.editURL.base` ending in `/content/<lang>` now judges only the project's own files, so content from a module or a mount never fails a build.
  - A module nested in another (`example.com/mod/sub` and `example.com/mod`) links below its own root whatever the import order, and a module replaced by another version links below the root of whichever of the two Hugo mounts.
  - The Persian, Japanese and Chinese configuration guides now describe how module and theme pages are linked, as the English one does.

- **Hugo 0.146.0, the minimum in `theme.toml`, builds again and is now tested in CI.** A notebook with attachments failed there (`urls.PathEscape` does not exist in 0.146.0), and the example site did not build (`relref "blog/v0.13"` needs the `.md` extension on that version). Tested by `tests/jupyter.spec.ts`.

## v0.27.0

- **No "Edit this page" link on a page with nothing to edit.** A page with no source file (a section without `_index.md`) linked to the bare `editURL.base`, a directory. The link is now rendered only when the page has a source file or sets `editURL` in its front matter.

- **BREAKING (below v1 so MINOR): a broken github.com `params.editURL.base` now fails the build.** Two shapes are refused, because neither can give a working "Edit this page" link: a base with no repository name (`github.com/<org>/edit/<branch>/...`), and a base ending in `/content/<lang>` when page paths already start with `<lang>/` (rendered `content/en/en/...`). The error names the value to set, normally `https://github.com/<org>/<repo>/edit/<branch>/content`. Other hosts and layouts are not judged. Tested by `tests/edit-url-gate.spec.ts`.

- **Test-only follow-ups to the foot tests.** `build()` in `tests/toc-inline-build.spec.ts` now removes its temporary site on every failing path and keeps the hugo error in the thrown message, and links the theme with a junction on Windows (a directory symlink needs Developer Mode there). `tests/edit-link-widths.spec.ts` also asserts that the sidebar table of contents is hidden below 1536 px and visible from it on the docs section page. The home page (`hextra-home` layout, no foot) and a generic list page are not served by the browser suite; they stay asserted by class on a built site.

- **Clarifies v0.25.4: the foot below 1536 px is on every page that has the sidebar table of contents, not only docs pages.** The home page (`layouts/home.html`), generic list pages (`layouts/list.html`), single pages, blog posts and docs pages and sections all call `components/toc-inline-foot.html`, so a home or list page with an edit link, tags or related pages now shows them at the foot below 1536 px (the example site's own home uses the `hextra-home` layout, which has none). Tests: `tests/edit-link-widths.spec.ts` also covers a docs section page at the same eight widths; `tests/toc-inline-build.spec.ts` asserts the foot on a built home and a generic list page.

## v0.26.0

- **BREAKING (visual, below v1 so MINOR): running text spans the full content column by default.** v0.25.0 made the frame, navbar, footer and column fluid but still capped paragraphs, lists, quotes and headings at `80ch`. An unset `params.page.proseWidth` is now `none`, the same pattern as `page.width` and `contentWidth`. **To keep the readable measure, set `params.page.proseWidth: 80ch`** (or any CSS length). Sites that set `params.page.width` already had no cap and are unchanged.

## v0.25.4

- **"Edit this page", tags and related pages are back below 1536 px in the responsive default.** Since v0.25.0 the sidebar table of contents, which carries them, appears from `2xl` (1536 px) only, so between 768 and 1535 px (and on phones) a normal page showed none of them. They now sit at the foot of the article below 1536 px and hide from 1536 px, where the sidebar takes over (`layouts/_partials/components/toc-inline-foot.html`, class `hx:2xl:hidden`). Unchanged: `toc: inline` pages (foot at every width), `toc: false` pages (no foot), and sites that set `params.page.width` (sidebar from `xl`, no foot). Tested by `tests/edit-link-widths.spec.ts`: exactly one visible edit link at 390, 768, 1024, 1280, 1400, 1535, 1536 and 1920 px (6 of the 8 widths fail on v0.25.3); `tests/toc-inline-build.spec.ts` covers the configurations.

## v0.25.3

- **The version banner and the search loading message are in French on a French site.** `i18n/fr.yaml` lacked `searchLoading`, `versionOutdated`, `versionDevelopment` and `versionBannerLink`, so Hugo fell back to English. A gate (`cmd/i18ncheck`, workflow `i18n`) now fails when `fr.yaml` lacks a key of `en.yaml`; other languages are only reported. The search dialog script now writes these three strings with `jsonify` instead of inside single quotes: a translation with an apostrophe (French "l'index") broke the minified script and the site build.

- No change for sites. The `toc: inline` fixture of the example site no longer carries a tag (it published `/tags/fixture/`); the tags and related pages at the foot of an inline page are tested by `tests/toc-inline-build.spec.ts`, which also asserts the related pages. Two unused variables are removed from `layouts/_partials/toc.html`.

## v0.25.2

- **`toc: inline` front matter**: the page keeps its "On this page" block at every width from 768 px and renders no sidebar table of contents, so the right-hand 256 px column is gone and the article takes the width (a 1920 px viewport gives the content 256 px more). The default is unchanged. Tested by `tests/toc-inline-always.spec.ts` at 1280, 1536, 1920 and 2560 px.
- **`toc: inline` keeps the page footer items**: "Edit this page", tags and related pages move to the foot of the article (`layouts/_partials/components/toc-inline-foot.html`, sharing `components/toc-foot.html` with the sidebar). "Scroll to top" exists only in the sidebar, so it is absent on these pages.
- **`toc: false` removes the empty sidebar column, in the responsive default only** (it left an empty 256 px `<nav>`). With `params.page.width` set (`normal`, `wide`, `full`) the layout is unchanged: the empty column stays, so paragraph width and centring are as before. The archives, glossary, taxonomy and term layouts, which pass `toc: false` internally, are unchanged. Tested by `tests/toc-inline-build.spec.ts` (builds both configurations).

## v0.25.1

- **"On this page" block sits after the page title**, not above it (docs, blog, list and single layouts; the home page already did). It carries `not-prose`, as it now sits inside `.content`: without it the typography styles gave it disc bullets, an indent and blue underlined links. Tested by `tests/toc-inline.spec.ts`.
- **A row of badges no longer lifts the 80ch cap.** The v0.25.0 rule exempted any paragraph containing an image. Now a paragraph is exempt only when an image is the only image of its paragraph or list item (alone or inside a link, using `:only-of-type` because an external link carries an `<svg>` icon beside its image; a tight list item `<li><img>` counts), or it holds a table, `pre`, figure, code block, `picture`, `video` or `iframe`; a paragraph with several images (a badge row, text with badges) keeps the cap. Limit: CSS cannot see text, so a paragraph of text with exactly one image is still treated as a standalone image. (Hugo's `IsBlock` was tried and is false for every image unless `wrapStandAloneImageWithinParagraph` is disabled, so it cannot be the rule.)
- **Fixes the v0.25.0 line above**: the column narrows from 1279 px at 1535 px to 1024 px at 1536 px (it said "1184 to 1024").

## v0.25.0

- **BREAKING (visual), responsive default only: the sidebar table of contents appears from 1536 px (`2xl`), not 1280 px (`xl`).** Between 1280 and 1535 px it took 256 px from the content column, which is where wide tables were squeezed most. The headings stay reachable at every width: from 768 px up to 1535 px a collapsible "On this page" block (`<details>`, `layouts/_partials/components/toc-inline.html`) sits above the article; below 768 px they are in the mobile menu, as before. Measured on a page with a table: column 1024 px (table 928) at 1280 px, against 768 px (table 672) before. The column narrows from 1279 px at 1535 px to 1024 px at 1536 px, when the TOC moves to the sidebar. With `params.page.width` set (`normal`, `wide`), nothing changes: sidebar TOC from `xl`, no collapsible block.

- **BREAKING (below v1, so MINOR): responsive full width is the default.** A site that sets no `params.page.width` now gets a fluid layout: page frame, navbar, footer and text column are all 100% of the viewport, the sidebar and table of contents keeping their own widths and collapsing at the theme's existing breakpoints. Before, the frame was capped at 80rem and the text column at a hard-coded 72rem, so a wide table stayed squeezed on a large screen (`page.width: full` widened the frame but not the column). **To keep the old narrow layout, set `params.page.width: normal` (or `wide`) explicitly**; with it set, navbar, footer and column default to their previous caps. `params.page.contentWidth` (`normal` 72rem, `wide` 90rem, `full`) sets the column cap on its own, and a page's front matter `contentWidth` overrides it for that page (`width` already did for the frame).

- **Running text keeps a readable measure** in the wide column: paragraphs, lists, quotes and headings are capped at `params.page.proseWidth` (default `80ch` when the layout is fluid, none when `page.width` is set); tables, code blocks, images and figures use the whole column, and so does a paragraph, list or quote that contains one, at any depth (a table or image in a list item is not capped).
- **Opt-in sticky first table column**: class `hextra-sticky-first-col` on a table or any element around it.
- **CI**: the Playwright jobs run on `ubuntu-24.04`; `ubuntu-latest` is now 26.04, where Playwright cannot install chromium (every browser job failed before running a test, independently of the code).

## v0.24.1

- **version banner: no link to itself.** When the only published build is the development one (it holds both the alias `latest` and `properties.development`, as `pagespublish` writes before any release), its notice no longer offers "Go to the latest version", which was the same page. Tested by a new case of `tests/version-banner.spec.ts` that fails on v0.24.0.

- **mermaid: rendered diagrams have an accessible name.** Mermaid builds its `<svg>` in the browser with no name, so axe failed `svg-img-alt` (serious) on every page with a diagram, and the `Accessibility Tests` job with it. The render hook now writes the name (the source's `accTitle:` line, else the localised default) as `data-label`, and the mermaid script sets `role="img"` and `aria-label` on each rendered `<svg>`. Tested by `tests/mermaid-a11y.spec.ts` (fails on main) and by `tests/accessibility.spec.ts`.

## v0.24.0

- **version banner component.** `components/version-banner.html` (called from `custom/content-begin.html`) replaces the per-site copies of the "outdated version" banner. Decided in the browser from `<docs root>/versions.json`: the version with the alias `latest` shows nothing, the development version shows a "development version" notice (the copies showed "outdated" there), any other version shows "outdated" with a link to the docs root; no `versions.json`, no banner. Tested by `tests/version-banner.spec.ts` (including a `latest` alias that moves after the page was built, with no rebuild; a mutated comparison fails both tests).

- **search: no characters lost when typing as the dialog opens.** Opening the dialog selected the field's content on the next frame so that typing replaces the previous query; a fast typist's first characters were already in the field, got selected, and were replaced by the next keystroke (`toolkit` became `oolkit`, so a documentation site answered "no results" for a word it has). The content is now selected only if nothing was typed since the dialog opened.
- **search: loading state.** A query typed before the index has loaded is run when it is ready (it already was), and the status line says "Loading the search index…" meanwhile (`searchLoading`, `window.hextraSearch.ready`) instead of showing nothing. Tested by `tests/search-typing.spec.ts` (with the search data delayed 1.5 s; fails on the previous code).

## v0.23.0

- **CJK search by pairs of characters.** A run of Chinese, Japanese or Korean characters is indexed (and queried) as overlapping pairs instead of one token per character, so a query no longer matches every page that contains its characters in any order. Measured on the go-widgets documentation (ja, ko, zh-cn) in Chrome, before / after, result links: `アクセシビリティ` 110 / 61, the page about it ranked first instead of an unrelated one; its reversed characters 108 / 4; `성근접` (`접근성` reversed) 58 / 0; `碍障无` (`无障碍` reversed) 52 / 0; `툴킷이름없음` 106 / 47. Latin queries return the same results (`accessibility` 14, `toolkit` 58, `painter` 26). A single character still finds the pages it begins a pair in. `params.search.flexsearch.cjk: char` restores one token per character. Tested by `tests/search-cjk.spec.ts` (the pair test fails on the previous code).

## v0.22.0

- `params.languageSwitch.flags`, to draw no flag (#33).

## v0.21.0

Upstream base: imfing/hextra `main` at e58687e (unchanged).

- **page history generator in Go.** `cmd/pagehistory` (its own module, cobra) replaces `scripts/page-history.sh`. The JSON is byte-identical (golden test against the legacy script on a fixture repository with renames and several authors, and on this repository). It runs git with an explicit argument vector, literal pathspecs, parallel and bounded (`--max-files`, per-run timeout), refuses shallow clones and file names with control characters, `..`, or a leading `-`. Fuzz tests cover the parsing of git output, JSON escaping and path validation.
- Use: `go run github.com/tannevaled/hextra/cmd/pagehistory@v0.21.0 > data/pagehistory.json`. The Go module is tagged `cmd/pagehistory/v0.21.0` as Go requires for a nested module.
- `scripts/page-history.sh` is deprecated: it prints a note and runs the Go program (needs a Go toolchain). It will be removed in the next MINOR release.

- **version selector parity.** `components/version-select.html` gains what the sites' local copies (`fs-version-select`) had: versions with `properties.hidden` are not listed, aliases are shown after the title (`1.1 (latest)`), the development version may be recognised by name (`params.versions.development`), and an option falls back page, same page in the default language, home in the current language, version home, so it never ends on a 404. Sites drop their `layouts/_partials/custom/version-select.html` and use `partial: components/version-select.html`. Tested by `tests/version-select.spec.ts` (fails on the previous component).

## v0.20.0

- Language switch as a combo like the theme toggle, with configurable placement (#30).
- No stray `ZgotmplZ` attribute on the search dialog (#28).

## v0.19.0

- Any flag of the world by its code for `params.flag` (#29).
