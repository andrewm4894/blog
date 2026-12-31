# andrewm4894 Blog

A personal blog focused on Data Science and Machine Learning, built with Jekyll and hosted on GitHub Pages.

## Overview

This blog was migrated from WordPress and is now powered by Jekyll, using the Minimal theme. It's hosted on GitHub Pages at [andrewm4894.com](https://andrewm4894.com).

## Technical Stack

- **Framework**: Jekyll
- **Theme**: Minimal (pages-themes/minimal)
- **Hosting**: GitHub Pages
- **Plugins**:
  - jekyll-feed
  - jekyll-seo-tag
  - jekyll-remote-theme

## Publishing

GitHub Pages serves the `gh-pages` branch. Workflows build the site and publish to it with `scripts/publish.sh`:

- **Live site**: pushing to `main` replaces everything except `/preview/`.
- **Previews**: pushing any other branch publishes `https://andrewm4894.com/preview/{branch-name}/`. Pull requests also get `/preview/pr-{number}/`. All previews are listed at `https://andrewm4894.com/preview/`.
- **Cleanup**: previews of deleted branches and closed pull requests are removed weekly.

Analytics only load on the live site, and previews ask search engines not to index them.

## Development

### Quick start with Docker

`make dev` serves the site at http://localhost:4000 and reloads the page when you save. It needs Docker, not a local Ruby. The first run installs the gems and takes a few minutes.

### Prerequisites (without Docker)

- Ruby
- Bundler
- Make (for using the Makefile)

### Setup

1. Install dependencies:
   ```bash
   bundle install
   ```

2. Run locally:
   ```bash
   make serve
   ```

### Project Structure

- `_posts/`: Blog posts in Markdown format
- `_layouts/`: Custom layout templates
- `assets/`: Static assets (images, CSS, etc.)
- `_config.yml`: Jekyll configuration

## License

All content is © andrewm4894. All rights reserved.
