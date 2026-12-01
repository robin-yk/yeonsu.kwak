# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

`AGENTS.md` (imported above) is the **authoritative** agent entry point for this site: where each kind of content lives, the three silent failure modes, and the validated command set. Read it before editing anything. Everything below is longer-form operational detail that does not belong in the short entry point.

## Daily dev loop

```bash
bundle install                       # ruby gems
bundle exec jekyll serve             # dev server → http://localhost:4000/yeonsu.kwak/  (NOTE baseurl)
bundle exec jekyll build             # production-style build to _site/
npm ci && npm run lint:prettier      # formatting check; `npx prettier . --write` fixes
bundle exec al-folio upgrade apply --safe   # deterministic codemods
bundle exec al-folio upgrade overrides diff <path>   # then `overrides accept <path>` to acknowledge an override
```

## Optional toolchains

- **Responsive images.** `imagemagick.enabled: true` in `_config.yml` needs ImageMagick `convert` on `PATH`. Without it the build still succeeds; it just logs `convert: not found` and skips the WebP variants.
- **Scholar citation counts.** `bin/update_scholar_citations.py` (and `.github/workflows/update-citations.yml`) need `scholar_userid` set in `_data/socials.yml` and `scholarly` installed from `requirements.txt`. The ID is set, so the workflow runs weekly. Google Scholar rate-limits scrapers, so an occasional failed run is expected.
- **Manual deploy.** `bin/deploy` is the manual `gh-pages` build + purgecss + force-push path; `deploy.yml` normally handles it. `purgecss` is not a devDependency — `npm install -g purgecss`.

## Docker serving model

`docker compose up -d` bind-mounts the repo to `/srv/jekyll` and runs `bin/entry_point.sh`, which serves with `--force_polling --destination /tmp/_site`. Output deliberately goes to **container-local `/tmp/_site`, not the bind-mounted `_site`** — writing `_site` back across the host bind mount caused write deadlocks. The container also `inotifywait`s `_config.yml` and restarts Jekyll on change (config edits aren't hot-reloaded by `--watch`). Verify at `http://127.0.0.1:8080/yeonsu.kwak/`.

## CI

- `deploy.yml` — builds and force-pushes `_site` to `gh-pages` on every push to `main`. This is the one that matters.
- `prettier.yml` / `prettier-html.yml` — Prettier with `@shopify/prettier-plugin-liquid`, `printWidth: 150`.
- `axe.yml`, `broken-links-site.yml`, `broken-links.yml` — accessibility and link checking (these build with a blank baseurl on purpose).
- `update-tocs.yml` — regenerates `<!--ts-->…<!--te-->` blocks in changed root Markdown. Expect a follow-up auto-commit on `main` after heading changes. `gh-md-toc` renders a file through the GitHub markdown API before it looks for the markers, so the workflow skips a file that has no whole-line markers (no root file has them now) and passes the workflow token as `GH_TOC_TOKEN`. Without the token, the API's limit of 60 calls an hour per IP address can already be used up on a hosted runner.
- `upgrade-check.yml` — `bundle exec al-folio upgrade audit`.
- `update-citations.yml` — runs weekly now that `scholar_userid` is set, writing counts into `_data/citations.yml`.

Every workflow that runs `ruby/setup-ruby` pins `runs-on: ubuntu-24.04`, as `deploy.yml` does. `ubuntu-latest` is ubuntu-26.04, where setup-ruby has builds of only the latest patch release of each Ruby series, so an exact version such as `3.3.5` or `3.2.2` fails there with `Unavailable version`. `broken-links-site.yml` normally runs after a deploy from the default branch's copy; run it by hand (`workflow_dispatch`) to try a change to it on another branch, and do the same for `prettier.yml` and `upgrade-check.yml`, which otherwise run only on `main` and on pull requests.

The workflows that only made sense for the template project itself (`release.yml`, `deploy-image.yml`, `docker-slim.yml`, `deploy-docker-tag.yml`, `lighthouse-badger.yml`, `update-screenshots.yml`, `schedule-posts.txt`) have been deleted, along with the template's issue forms, PR template, Copilot instruction set and `docs/`. Recover any of them from history rather than from the upstream repository, since the versions here had already been edited for this site: `git log --diff-filter=D -- <path>`, then `git show <sha>^:<path>`.

## Gem version pins

`Gemfile` pins every `al-*` gem to an exact released version in `group :al_folio_plugins`, and `_config.yml` lists the same gems under `plugins:`. Read the current pins from the `Gemfile` rather than trusting any version quoted in prose — including here.

## Research cards

Each card on the Research page is its own page, `assets/research/<card>.html`, embedded as an iframe by `_pages/projects.md`; `assets/research/cards.css` sizes them after junhoyoon.com's project cards. A card's figure frame (viewBox, plots, caption, chapters, seek bar) stays as it is. Only the apparatus picture is replaced, by a three.js render made in `research-source/` and saved as WebP next to the card. The rules for those renders are in `research-source/README.md`: real 3D with Fresnel glass, environment lighting, contact shadows and emissive glow; labels, anything animated and any colour that encodes data stay in the SVG (data colours tint the render through masks); render at three times the size and judge the result on the card's background.

The card pages are in `.prettierignore`: each is written compact by hand with its CSS and JS inline, and Prettier would reflow the whole file. Check an edit to one in a browser instead; each card defines `window.__d(t)`, which stops the autoplay and draws the frame at time `t`.

## Content accuracy

Publications, dates, awards, patent numbers, and affiliations come from `_bibliography/papers.bib`, `_data/cv.yml`, or Yeonsu directly. Do not add or alter any of them from inference — ask instead.

`assets/pdf/YeonsuKwak_CV.pdf` is the compiled LaTeX CV, built from those same facts. It is a downstream artifact, not a source to cite — it used to be a hand-made Word file and the repository won every disagreement between the two. The source is `cv-source/YeonsuKwak_CV.tex` (excluded from the build); see `cv-source/README.md` for how to rebuild. Nothing rebuilds it automatically, so editing `cv.yml` or `papers.bib` leaves the downloadable PDF stale until someone recompiles and commits it.
