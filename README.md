<div align="center">
  <h1 align="center">Hextra</h1>
  <sup align="center"><a href="README.md">English</a> | <a href="README.zh-cn.md">简体中文</a> ｜ <a href="README.fa.md">فارسی</a></sup>
  <p align="center">Modern, responsive, batteries-included Hugo theme for creating beautiful static websites.</p>

Demo → [imfing.github.io/hextra](https://imfing.github.io/hextra/)
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/5097752/263550533-c18343ca-3848-4230-b5c0-ee989d7916da.png">
  <img alt="Hextra" src="https://user-images.githubusercontent.com/5097752/263550528-663599f9-17a1-4686-b5c4-3da233b5034d.png">
</picture>

<div align="right">
<a href="https://github.com/imfing/hextra/actions/workflows/pages.yml"><img alt="GitHub Actions Status" src="https://github.com/imfing/hextra/actions/workflows/pages.yml/badge.svg"></a> <a href="https://app.netlify.com/sites/hugo-hextra/deploys"><img alt="Netlify Status" src="https://api.netlify.com/api/v1/badges/61d6e55a-2447-487e-b59f-c9537e5df175/deploy-status"></a>
</div>

## Features

- **Beautiful Design** - Inspired by Nextra, Hextra utilizes Tailwind CSS to offer a modern design that makes your site look outstanding.
- **Responsive Layout and Dark Mode** - It looks great on all devices, from mobile to desktop. Dark mode is also supported to accommodate various lighting conditions.
- **Fast and Lightweight** - Powered by Hugo, a lightning-fast static-site generator housed in a single binary file, Hextra keeps its footprint minimal. No JavaScript or Node.js are needed to use it.
- **Full-text Search** - Built-in offline full-text search powered by FlexSearch, no extra configuration required.
- **Battery-included** - Markdown, syntax highlighting, LaTeX math formulae, diagrams and Shortcodes elements to enhance your content. Table of contents, breadcrumbs, pagination, sidebar navigation and more are all automatically generated.
- **Multi-language and SEO Ready** - Multi-language sites made easy with Hugo's multilingual mode. Out-of-the-box support is included for SEO tags, Open Graph, and Twitter Cards.
- **Accessibility Support** - Interactive components use semantic markup, keyboard-friendly behavior, and automated accessibility checks to keep the UI usable across common assistive workflows.

## Quick Start

### Use the template

Using the [Hextra Starter Template](https://github.com/imfing/hextra-starter-template) is the simplest method to bootstrap a new website with Hextra theme. Get started by clicking the "Use this template" button on the template repository page.

The template repository also includes a [GitHub Actions workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-with-a-custom-github-actions-workflow) for deploying your website to GitHub Pages.

<img alt="Hextra Starter Template" src="https://user-images.githubusercontent.com/5097752/263551418-c403b9a9-a76c-47a6-8466-513d772ef0b7.jpg" width=600/>

### Usage

Refer to the [documentation](https://imfing.github.io/hextra/docs) for more information.

### Responsive full width by default (tannevaled fork, v0.25.0 and v0.26.0, BREAKING)

A site that sets no `params.page.width` now gets a fluid layout: page, navbar, footer and content column follow the viewport, wide elements (tables, code, figures) use the whole column, and running text spans the column too (to cap it for readability, set `params.page.proseWidth`, for instance `80ch`; media and the blocks that contain them are never capped). The sidebar table of contents appears from 1536 px, with a collapsible "On this page" above the article from 768 px up to that width; below it, "Edit this page", tags and related pages sit at the foot of the article. To keep the previous narrow layout, set `params.page.width: normal` (or `wide`) explicitly. `params.page.contentWidth` and the front matter `contentWidth` / `width` override the column and frame per site or page. Add the class `hextra-sticky-first-col` to a table (or any element around it) to keep its first column visible while it scrolls sideways. See the [configuration guide](docs/content/docs/guide/configuration.md) and the [changelog](CHANGELOG.md).

### Page history (tannevaled fork)

`params.page.history: true` shows when, and by whom, each page was created. The creation data comes from git, through a small Go program (`cmd/pagehistory`, its own module, tested byte for byte against the shell script it replaces):

```shell
go run github.com/tannevaled/hextra/cmd/pagehistory@v0.21.0 > data/pagehistory.json
```

It needs the full git history. `scripts/page-history.sh` still works as a deprecated shim and will be removed in the next MINOR release. See the [changelog](CHANGELOG.md).

### Version selector (tannevaled fork)

`components/version-select.html` is the navbar version dropdown for docs published one build per version (mike-format `versions.json`). It handles hidden versions, aliases and multilingual fallbacks, so sites need no local copy:

```yaml
menu:
  main:
    - name: Version
      weight: 3
      params: { type: partial, partial: components/version-select.html }
```

## Contributing

Contributions are welcome.
Check out the [contributing guide](.github/CONTRIBUTING.md) to get started.

## License

[MIT License](./LICENSE)
